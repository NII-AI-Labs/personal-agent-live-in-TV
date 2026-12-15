"""Fetch verified wheels on the Linux ARM64 reference machine, never on a user's PC."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from hashlib import sha256
from http.client import IncompleteRead
import json
from pathlib import Path
import platform
import re
import sys
import time
from urllib.request import urlopen

from pip._vendor.packaging.tags import sys_tags
from pip._vendor.packaging.utils import parse_wheel_filename, canonicalize_name


def download(requirement):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+==[A-Za-z0-9_.+-]+", requirement):
        raise ValueError(requirement)
    name, version = requirement.split("==")
    with urlopen(f"https://pypi.org/pypi/{name}/{version}/json", timeout=30) as response:
        candidates = json.load(response)["urls"]
    matches = []
    for item in candidates:
        filename = item["filename"]
        if not filename.endswith(".whl") or filename != Path(filename).name:
            continue
        dist, ver, _, tags = parse_wheel_filename(filename)
        priority = min((ranks[t] for t in tags if t in ranks), default=None)
        if priority is not None and dist == canonicalize_name(name) and str(ver) == version:
            matches.append((priority, filename, item))
    if not matches:
        raise ValueError("No compatible wheel: " + requirement)
    _, filename, selected = min(matches)
    path = output / filename
    digest = selected["digests"]["sha256"]
    if path.exists() and sha256(path.read_bytes()).hexdigest() == digest:
        return filename
    if not selected["url"].startswith("https://files.pythonhosted.org/"):
        raise ValueError("Unexpected distribution host")
    tmp = path.with_suffix(".part")
    h = sha256()
    with urlopen(selected["url"], timeout=60) as response, tmp.open("wb") as dst:
        for chunk in iter(lambda: response.read(256 * 1024), b""):
            h.update(chunk)
            dst.write(chunk)
    if h.hexdigest() != digest or tmp.stat().st_size != selected["size"]:
        raise ValueError("Invalid wheel: " + filename)
    tmp.replace(path)
    return filename


def fetch(requirement):
    for attempt in range(3):
        try:
            return download(requirement)
        except (OSError, IncompleteRead, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


if __name__ == "__main__":
    if sys.version_info[:2] != (3, 13) or platform.machine() != "aarch64":
        raise SystemExit("Use the reference device Python 3.13 on ARM64")
    output = Path(sys.argv[1])
    output.mkdir(exist_ok=True)
    ranks = {tag: i for i, tag in enumerate(sys_tags())}
    requirements = Path(__file__).with_name("python-locked.txt").read_text().splitlines()
    failures = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        jobs = {pool.submit(fetch, req): req for req in requirements}
        for job in as_completed(jobs):
            try:
                print(job.result(), flush=True)
            except Exception as error:
                failures.append(jobs[job])
                print(jobs[job], str(error)[:130], file=sys.stderr, flush=True)
    if failures:
        raise SystemExit("Failed: " + " ".join(failures))
