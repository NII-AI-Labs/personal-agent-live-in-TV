"""Handle one hotspot rename on a systemd-accepted local socket."""
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import re
import select
import stat
import subprocess
import tempfile
from time import monotonic, sleep
import unicodedata

CONFIG = Path('/etc/rk-personal-agent/hotspot')
RUNTIME = Path('/run/nuwa-hotspot')
AP = 'nuwa-ap'
UNIT = 'nuwa-hotspot.service'
MAX_REQUEST = 1024
BUDGET = 22.5


class RequestError(Exception):
    pass


def normalize(name):
    if not isinstance(name, str):
        raise RequestError('请填写热点名称')
    # The existing AP writes the SSID verbatim on one hostapd.conf line.
    if any(c in '#=\\"' or unicodedata.category(c) in ('Cc', 'Cf', 'Cs', 'Zl', 'Zp')
           for c in name):
        raise RequestError('热点名称不能包含控制字符、换行或 # = \\ "')
    name = name.strip()
    if not 1 <= len(name.encode('utf-8')) <= 32:
        raise RequestError('热点名称应为 1 至 32 个 UTF-8 字节')
    return name


def request(fd):
    end = monotonic() + 2
    data = bytearray()
    while len(data) < MAX_REQUEST:
        remaining = end - monotonic()
        if remaining <= 0 or not select.select([fd], [], [], remaining)[0]:
            break
        chunk = os.read(fd, MAX_REQUEST - len(data))
        if not chunk:
            break
        data.extend(chunk)
        if b'\n' in chunk:
            if data.count(b'\n') != 1 or not data.endswith(b'\n'):
                break
            try:
                obj = json.loads(data.decode('utf-8'))
            except (ValueError, RecursionError):
                break
            if isinstance(obj, dict) and set(obj) == {'name'}:
                return normalize(obj['name'])
            break
    raise RequestError('热点请求格式不正确或读取超时')


def run(end, *args, limit=1.5):
    remaining = end - monotonic()
    if remaining <= 0:
        raise TimeoutError()
    return subprocess.check_output(
        args, timeout=min(remaining, limit), stdin=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, env={'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'LC_ALL': 'C'})


def ssid_bytes(value):
    # iw and hostapd_cli may return raw UTF-8 or ASCII with \xNN per octet.
    # Compare bytes, including spaces. Never decode a second layer of escapes.
    return re.sub(rb'\\x([0-9a-fA-F]{2})', lambda m: bytes([int(m[1], 16)]), value)


def check_station(name, end):
    try:
        link = run(end, 'iw', 'dev', 'wlan0', 'link')
        if link.strip() == b'Not connected.':
            return
        match = re.search(rb'(?m)^\s*SSID: ([^\r\n]*)', link)
        if not match:
            info = run(end, 'iw', 'dev', 'wlan0', 'info')
            match = re.search(rb'(?m)^\s*ssid ([^\r\n]*)', info)
    except (OSError, subprocess.SubprocessError):
        match = None
    if not match:
        raise RequestError('暂时无法确认当前 Wi-Fi 名称，请稍后重试')
    if ssid_bytes(match[1]) == name.encode('utf-8'):
        raise RequestError('热点名称不能与盒子当前连接的 Wi-Fi 同名')


def enabled(name, end, client):
    if not (RUNTIME / 'ready').is_file():
        return False
    try:
        status = run(end, 'hostapd_cli', '-s', client, '-p', str(RUNTIME / 'control'),
                     '-i', AP, 'status')
        fields = dict(line.split(b'=', 1) for line in status.splitlines() if b'=' in line)
        if fields.get(b'state') != b'ENABLED' or fields.get(b'bss[0]', AP.encode()) != AP.encode():
            return False
        value = fields.get(b'ssid[0]', fields.get(b'ssid'))
        if value is None:
            info = run(end, 'iw', 'dev', AP, 'info')
            match = re.search(rb'(?m)^\s*ssid ([^\r\n]*)', info)
            if not match:
                return False
            value = match[1]
        return ssid_bytes(value) == name.encode('utf-8')
    except (OSError, subprocess.SubprocessError):
        return False


def restart(name, end, client):
    run(end, 'systemctl', '--no-ask-password', 'restart', UNIT, limit=10)
    while monotonic() < end:
        if enabled(name, end, client):
            return
        sleep(max(0, min(0.35, end - monotonic())))
    raise TimeoutError()


def trusted(fd, kind):
    meta = os.fstat(fd)
    if not kind(meta.st_mode) or meta.st_uid != os.geteuid() or meta.st_mode & 0o022:
        raise RequestError('热点配置权限异常，未修改')


@contextmanager
def exclusive():
    # Lock the directory, not ssid: rename replaces the file's inode.
    fd = os.open(CONFIG, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        trusted(fd, stat.S_ISDIR)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise RequestError('正在修改热点名称，请稍后再试') from None
        yield fd
    finally:
        os.close(fd)


def stage(path, content):
    with path.open('xb') as out:
        out.write(content)
        out.flush()
        os.fchmod(out.fileno(), 0o644)
        os.fsync(out.fileno())


def rename(name, end):
    name = normalize(name)
    target = CONFIG / 'ssid'
    with exclusive() as directory:
        fd = os.open('ssid', os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory)
        with os.fdopen(fd, 'rb') as source:
            trusted(fd, stat.S_ISREG)
            old = source.read(34)
        if len(old) > 33:
            raise RequestError('原热点名称异常，未修改')
        before = normalize(old.decode('utf-8').removesuffix('\n'))
        apply_end = end - 9
        check_station(name, apply_end)
        # A private directory on this filesystem also gives hostapd_cli a
        # socket path visible to hostapd across systemd PrivateTmp namespaces.
        with tempfile.TemporaryDirectory(dir=CONFIG, prefix='.rename-') as work:
            if before == name and enabled(name, apply_end, work):
                return name
            previous = Path(work) / 'previous'
            candidate = Path(work) / 'next'
            # Reserve both files before publishing, even if the disk is nearly full.
            stage(previous, old)
            stage(candidate, (name + '\n').encode('utf-8'))
            os.replace(candidate, target)
            try:
                os.fsync(directory)
                restart(name, apply_end, work)
            except (OSError, subprocess.SubprocessError):
                try:
                    os.replace(previous, target)
                    os.fsync(directory)
                except OSError:
                    raise RequestError('无法回写原热点配置，请检查设备存储') from None
                try:
                    restart(before, end, work)
                except (OSError, subprocess.SubprocessError):
                    raise RequestError('已还原原名称，暂未确认热点恢复，请稍后检查') from None
                raise RequestError('热点修改失败，已恢复原热点') from None
    return name


def serve(reader=0, writer=1):
    end = monotonic() + BUDGET
    try:
        result = {'name': rename(request(reader), end)}
    except RequestError as exc:
        result = {'error': str(exc)}
    except (OSError, ValueError, subprocess.SubprocessError):
        result = {'error': '无法读取或保存热点配置，请检查设备状态'}
    # Commit or rollback before replying. Renaming can disconnect the phone.
    try:
        os.write(writer, (json.dumps(result, ensure_ascii=False) + '\n').encode('utf-8'))
    except OSError:
        pass


if __name__ == '__main__':
    serve()
