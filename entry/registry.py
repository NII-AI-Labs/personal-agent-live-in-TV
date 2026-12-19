"""NII fixed entry. Run behind Caddy, which overwrites X-Real-IP.

Only signed, short-lived directory entries are stored. The server never
fetches a tunnel URL, redirects a browser, or handles workspace credentials.
"""
import base64
import hashlib
import ipaddress
import json
import os
import re
import sqlite3
import threading
import time
from collections import OrderedDict
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, utils


SKEW_MS = 120_000
LIFETIME_MS = 900_000
MAX_ENTRIES = 50_000
MAX_BODY = 1024
SUFFIXES = (".cpolar.cn", ".cpolar.top")
LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")


class Rejected(Exception):
    def __init__(self, status, code):
        self.status = status
        self.code = code


def now_ms():
    return time.time_ns() // 1_000_000


def encode(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def decode(value, size):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise ValueError()
    if len(value) != (size * 8 + 5) // 6:
        raise ValueError()
    raw = base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
    if encode(raw) != value:
        raise ValueError()
    return raw


def valid_origin(url):
    if not url.startswith("https://"):
        return False
    host = url[8:]
    return (
        len(host) <= 253
        and host.endswith(SUFFIXES)
        and all(LABEL.fullmatch(part) for part in host.split("."))
    )


def verify(data):
    if data.keys() != {"key", "ts", "url", "sig"}:
        raise ValueError()
    ts, url = data["ts"], data["url"]
    if type(ts) is not int or not isinstance(url, str) or (url and not valid_origin(url)):
        raise ValueError()
    if abs(now_ms() - ts) > SKEW_MS:
        raise Rejected(409, "clock")
    key = decode(data["key"], 65)
    if key[0] != 4:
        raise ValueError()
    identity = encode(hashlib.sha256(key).digest()[:16])
    public = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), key)
    sig = decode(data["sig"], 64)
    der = utils.encode_dss_signature(int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big"))
    message = f"nii-go-v1\n{identity}\n{ts}\n{url}".encode("utf-8")
    public.verify(der, message, ec.ECDSA(hashes.SHA256()))
    return identity


class Registry:
    def __init__(self, directory):
        directory = Path(directory)
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.path = directory / "registry.sqlite"
        with closing(self.connect()) as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS directory (
                    id TEXT PRIMARY KEY, key TEXT NOT NULL, ts INTEGER NOT NULL,
                    url TEXT NOT NULL, expires INTEGER NOT NULL, purge INTEGER NOT NULL
                ) WITHOUT ROWID;
                CREATE INDEX IF NOT EXISTS expire_directory ON directory(purge);
            """)
        self.prune()

    def connect(self):
        db = sqlite3.connect(self.path, timeout=2)
        db.execute("PRAGMA secure_delete = ON")
        return db

    def prune(self):
        with closing(self.connect()) as db, db:
            db.execute("DELETE FROM directory WHERE purge <= ?", (now_ms(),))

    def update(self, data):
        identity = verify(data)
        key, ts, url = data["key"], data["ts"], data["url"]
        with closing(self.connect()) as db, db:
            # Serialize the time comparison with the write across all workers.
            db.execute("BEGIN IMMEDIATE")
            now = now_ms()
            if abs(now - ts) > SKEW_MS:
                raise Rejected(409, "clock")
            prior = db.execute(
                "SELECT key,ts,url,expires FROM directory WHERE id=?", (identity,)
            ).fetchone()
            if prior and (prior[0] != key or prior[1] >= ts):
                if prior[:3] != (key, ts, url):
                    raise Rejected(409, "stale")
                # Idempotent delivery of a lost acknowledgement never renews a lease.
                return {"ok": True, "id": identity, "expires": prior[3]}
            if not prior and db.execute("SELECT count(*) FROM directory").fetchone()[0] >= MAX_ENTRIES:
                raise Rejected(503, "busy")
            expires = now + LIFETIME_MS if url else 0
            # Keep the offline timestamp until all earlier announcements are too old.
            purge = expires or (ts + SKEW_MS + 1)
            db.execute(
                "INSERT OR REPLACE INTO directory VALUES (?,?,?,?,?,?)",
                (identity, key, ts, url, expires, purge),
            )
        return {"ok": True, "id": identity, "expires": expires}

    def resolve(self, data):
        if data.keys() != {"id"}:
            raise ValueError()
        identity = data["id"]
        decode(identity, 16)
        with closing(self.connect()) as db:
            row = db.execute(
                "SELECT key,url,expires FROM directory WHERE id=? AND expires>?",
                (identity, now_ms()),
            ).fetchone()
        if not row:
            raise Rejected(404, "offline")
        return {"id": identity, "key": row[0], "url": row[1], "expires": row[2]}


class RateLimit:
    """Bound per-source token buckets. No IP addresses are written to disk."""

    def __init__(self):
        self.clients = OrderedDict()
        self.lock = threading.Lock()

    def check(self, source, path):
        client = (ipaddress.ip_address(source), path)
        capacity = 60 if path == "/go/api/update" else 180
        with self.lock:
            now = time.monotonic()
            spare, then = self.clients.pop(client, (capacity, now))
            free = min(capacity, spare + (now - then) * capacity / 60)
            self.clients[client] = (free - 1 if free >= 1 else free, now)
            if len(self.clients) > 8192:
                self.clients.popitem(last=False)
            if free < 1:
                raise Rejected(429, "limited")


def unique_fields(pairs):
    data = dict(pairs)
    if len(data) != len(pairs):
        raise ValueError()
    return data


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send_error(self, code, *args, **kwargs):
        self.reply(code, {"error": "invalid"})

    def reply(self, status, result):
        body = json.dumps(result, separators=(",", ":")).encode()
        self.close_connection = True
        self.send_response_only(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        if self.path == "/go/api/health":
            self.reply(200, {"ok": True})
        else:
            self.reply(404, {"error": "missing"})

    def do_POST(self):
        registry = self.server.registry
        routes = {"/go/api/update": registry.update, "/go/api/resolve": registry.resolve}
        try:
            if self.path not in routes:
                raise Rejected(404, "missing")
            self.server.limit.check(
                self.headers.get("X-Real-IP", self.client_address[0]), self.path
            )
            if self.headers.get_content_type() != "application/json":
                raise Rejected(415, "json")
            lengths = self.headers.get_all("Content-Length", [])
            if "Transfer-Encoding" in self.headers or len(lengths) != 1 or not lengths[0].isdigit():
                raise ValueError()
            length = int(lengths[0])
            if length > MAX_BODY:
                raise Rejected(413, "size")
            raw = self.rfile.read(length)
            if len(raw) != length:
                raise ValueError()
            data = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_fields)
            if not isinstance(data, dict):
                raise ValueError()
            result = routes[self.path](data)
        except Rejected as error:
            self.reply(error.status, {"error": error.code})
        except InvalidSignature:
            self.reply(401, {"error": "signature"})
        except (ValueError, RecursionError):
            self.reply(400, {"error": "invalid"})
        except sqlite3.Error:
            self.reply(503, {"error": "busy"})
        else:
            self.reply(200, result)


class Server(ThreadingHTTPServer):
    request_queue_size = 64

    def __init__(self, registry, port):
        self.registry = registry
        self.limit = RateLimit()
        self.slots = threading.BoundedSemaphore(32)
        self.next_prune = time.monotonic() + 60
        super().__init__(("127.0.0.1", port), Handler)

    def service_actions(self):
        if time.monotonic() >= self.next_prune:
            try:
                self.registry.prune()
            except sqlite3.Error:
                pass
            self.next_prune = time.monotonic() + 60

    def process_request(self, request, address):
        request.settimeout(5)
        self.slots.acquire()
        try:
            super().process_request(request, address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()

    def handle_error(self, request, address):
        # A broken connection must not print the client's request or address.
        pass


if __name__ == "__main__":
    os.umask(0o077)
    state = Path(os.environ["NII_STATE"])
    with Server(Registry(state), int(os.getenv("NII_PORT", "18463"))) as server:
        server.serve_forever()
