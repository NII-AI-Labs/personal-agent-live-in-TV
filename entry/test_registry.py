"""Run with python3 -B community/entry/test_registry.py."""
import hashlib
import json
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.client import HTTPConnection
from tempfile import TemporaryDirectory
from unittest.mock import patch

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, utils

if __package__:
    from . import registry as r
else:
    import registry as r


# Produced independently with Node crypto.sign('sha256', ..., {dsaEncoding:'ieee-p1363'}).
NODE_ID = "8sgDLD5PGUcWMg_xp73a6A"
NODE_ENTRY = {
    "key": "BPFFJE0mZPsiqmFhl4Q1eY4W3kE8fTzkyVgEy7zdyUU-mr-B3StP-HdtBUYV5xJTjn-ivVAByt500zL_lSmAxRQ",
    "ts": 1797410000123,
    "url": "https://box-test-1.cpolar.cn",
    "sig": "_j87OheOcDs8nFqCdbMHfpGNwuTcca0aH-BW9pT6AgA3OArhb8SrenI2UpKJ0sf06NabS6XZ9Eg42CMy73uxQQ",
}


class Device:
    def __init__(self):
        self.secret = ec.generate_private_key(ec.SECP256R1())
        raw = self.secret.public_key().public_bytes(
            serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
        )
        self.key = r.encode(raw)
        self.id = r.encode(hashlib.sha256(raw).digest()[:16])

    def sign(self, ts, url="https://box-a.cpolar.cn"):
        data = f"nii-go-v1\n{self.id}\n{ts}\n{url}".encode()
        der = self.secret.sign(data, ec.ECDSA(hashes.SHA256()))
        a, b = utils.decode_dss_signature(der)
        sig = r.encode(a.to_bytes(32, "big") + b.to_bytes(32, "big"))
        return dict(key=self.key, ts=ts, url=url, sig=sig)


class RegistryTest(unittest.TestCase):
    def setUp(self):
        self.time = NODE_ENTRY["ts"]
        clock = patch.object(r, "now_ms", side_effect=lambda: self.time)
        clock.start()
        self.addCleanup(clock.stop)
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = tmp.name
        self.registry = r.Registry(self.directory)
        self.device = Device()
        self.query = {"id": self.device.id}
        self.server = r.Server(self.registry, 0)
        self.addCleanup(self.server.server_close)
        worker = threading.Thread(target=self.server.serve_forever, args=(0.02,))
        worker.start()
        self.addCleanup(worker.join)
        self.addCleanup(self.server.shutdown)

    def api(self, name, data=None, expected=200, *, mime="application/json", source="127.0.0.1"):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        with closing(HTTPConnection(*self.server.server_address, timeout=5)) as client:
            client.request(
                "GET" if data is None else "POST",
                "/go/api/" + name,
                body=None if data is None else body,
                headers={"Content-Type": mime, "X-Real-IP": source},
            )
            res = client.getresponse()
            self.assertEqual(res.getheader("Cache-Control"), "no-store")
            value = json.loads(res.read())
            self.assertEqual(res.status, expected, value)
            if expected != 200:
                self.assertEqual(set(value), {"error"})
            return value

    def test_node_interop_and_persistence(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")
        self.assertEqual(self.api("health"), {"ok": True})
        self.api("resolve", {"id": NODE_ID}, 404)
        result = self.api("update", NODE_ENTRY)
        expires = self.time + 900_000
        self.assertEqual(result, {"id": NODE_ID, "expires": expires, "ok": True})
        self.server.registry = r.Registry(self.directory)
        expected = dict(id=NODE_ID, key=NODE_ENTRY["key"], url=NODE_ENTRY["url"], expires=expires)
        self.assertEqual(self.api("resolve", {"id": NODE_ID}), expected)
        self.time += 1000
        self.assertEqual(self.api("update", NODE_ENTRY), result)

    def test_new_address_replay_forgery_and_immediate_withdrawal(self):
        first = self.device.sign(self.time)
        self.api("update", first)
        self.api("update", {**first, "url": "https://other.cpolar.cn"}, 401)
        self.api("update", {**first, "key": Device().key}, 401)
        self.api("update", {**first, "ts": self.time + 1}, 401)
        self.api("update", self.device.sign(self.time, ""), 409)
        self.time += 1000
        newer = self.device.sign(self.time, "https://new.region.cpolar.cn")
        self.api("update", newer)
        self.api("update", first, 409)
        self.assertEqual(self.api("resolve", self.query)["url"], newer["url"])
        offline = self.device.sign(self.time + 1, "")
        self.assertEqual(self.api("update", offline)["expires"], 0)
        self.api("resolve", self.query, 404)
        self.server.registry = r.Registry(self.directory)
        self.api("update", newer, 409)
        self.api("resolve", self.query, 404)
        self.time += r.SKEW_MS + 2
        self.server.registry.prune()
        self.assertEqual(self.rows(), 0)
        self.api("update", newer, 409)

    def rows(self):
        with closing(self.registry.connect()) as db:
            return db.execute("SELECT count(*) FROM directory").fetchone()[0]

    def test_expiry_and_capacity(self):
        for offset in (120001, -120001):
            self.api("update", self.device.sign(self.time + offset), 409)
        with patch.object(r, "MAX_ENTRIES", 1):
            self.api("update", self.device.sign(self.time))
            self.api("update", Device().sign(self.time), 503)
            self.time += 300_000
            expires = self.api("update", self.device.sign(self.time))["expires"]
            self.time = expires - 1
            self.api("resolve", self.query)
            self.time += 1
            self.api("resolve", self.query, 404)
            self.registry.prune()
            self.assertEqual(self.rows(), 0)
            self.api("update", Device().sign(self.time))

    def test_canonical_fields_and_restricted_origins(self):
        for host in (
            "http://a.cpolar.cn", "https://cpolar.cn", "https://x.cpolaR.cn",
            "https://a.cpolar.cn.", "https://a.cpolar.cn:443", "https://a.cpolar.cn/",
            "https://a.cpolar.cn?q=1", "https://a.cpolar.cn#x", "https://" + "x@a.cpolar.cn",
            "https://x.cpolar.cn.example.org", "https://xcpolar.cn", "https://-a.cpolar.cn",
            "https://a..cpolar.cn", "https://a.cpolar.cn\n", "https://127.0.0.1",
            "https://a.example.com/?b=.cpolar.cn", "https://foo/bar.cpolar.cn",
        ):
            with self.subTest(host=host):
                self.api("update", self.device.sign(self.time, host), 400)
        self.api("update", {**NODE_ENTRY, "key": NODE_ENTRY["key"] + "="}, 400)
        self.api("update", {**NODE_ENTRY, "sig": r.encode(bytes(63))}, 400)
        self.api("update", {**NODE_ENTRY, "token": "not-a-field"}, 400)
        self.api("update", {**NODE_ENTRY, "ts": True}, 400)
        self.api("update", [], 400)
        self.api("resolve", b'{"id":"a","id":"b"}', 400)
        self.api("resolve", b"{", 400)
        self.api("resolve", b"x" * 1025, 413)
        self.api("resolve", self.query, 415, mime="text/plain")
        self.api("resolve?id=unused", expected=404)
        self.assertEqual(self.rows(), 0)

    def test_parallel_older_writes_never_win(self):
        def push(item):
            try:
                self.registry.update(item)
            except r.Rejected as err:
                self.assertEqual(err.status, 409)

        items = [self.device.sign(self.time + n, f"https://r{n}.cpolar.cn") for n in range(20)]
        with ThreadPoolExecutor(8) as pool:
            list(pool.map(push, items))
        self.assertEqual(self.api("resolve", self.query)["url"], items[-1]["url"])

    def test_independent_rate_limits(self):
        with patch.object(r.time, "monotonic", return_value=100):
            for _ in range(60):
                self.api("update", {}, 400)
            self.api("update", NODE_ENTRY, 429)
            self.api("update", NODE_ENTRY, source="2001:db8::1")
            self.api("resolve", {"id": NODE_ID})


if __name__ == "__main__":
    unittest.main()
