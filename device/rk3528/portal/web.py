"""Local management UI. Runs as nuwabox, separate from root and the terminal."""
import asyncio
from collections import deque
import hmac
import ipaddress
import json
from pathlib import Path
import re
import secrets
import ssl
import unicodedata
from time import monotonic as clock

from aiohttp import web

CONFIG = Path('/etc/nuwa-device')
PUBLIC = Path(__file__).parent / 'public'
INSTALLED_PORTAL = Path('/etc/rk-personal-agent/portal')
APP_PORTAL = Path('/opt/rk-personal-agent/current/portal')
NAME = (CONFIG / 'name').read_text().strip()
HOST = NAME.lower() + '.local'
SSID_FILE = Path('/etc/rk-personal-agent/hotspot/ssid')
HOTSPOT_SOCKET = '/run/rk-pa-hotspot.sock'
ADMIN = (CONFIG / 'admin-key').read_text().strip().encode()
COOKIE = '__Host-nuwa-box'
PRIVATE = [ipaddress.ip_network(s) for s in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8')]
sessions, failures = {}, {}


def clean_ssid(value):
    if not isinstance(value, str) or any(
            c in '#=\\"' or unicodedata.category(c) in ('Cc', 'Cf', 'Cs', 'Zl', 'Zp') for c in value):
        return None
    value = value.strip()
    return value if 1 <= len(value.encode('utf-8')) <= 32 else None


def hotspot_name():
    # The hostname is fixed. The helper owns the independently mutable SSID.
    try:
        return clean_ssid(SSID_FILE.read_text(encoding='utf-8').rstrip('\r\n'))
    except FileNotFoundError:
        return NAME
    except (OSError, UnicodeError):
        return None


async def rename_hotspot(name):
    reader, writer = await asyncio.open_unix_connection(HOTSPOT_SOCKET, limit=4096)
    try:
        writer.write(json.dumps({'name': name}, ensure_ascii=False).encode('utf-8') + b'\n')
        await writer.drain()
        result = json.loads(await reader.readline())
        if isinstance(result, dict):
            if isinstance(result.get('error'), str) and result['error']:
                return reply(error=result['error'])
            if result.get('name') == name:
                return reply(name=name)
        raise ValueError('Unexpected hotspot reply')
    finally:
        writer.close()
        await writer.wait_closed()


async def call(target, action, **data):
    reader, writer = await asyncio.open_unix_connection('/run/nuwa-' + target + '/control.sock', limit=65536)
    try:
        writer.write(json.dumps(dict(action=action, **data), ensure_ascii=False).encode() + b'\n')
        await writer.drain()
        return json.loads(await asyncio.wait_for(reader.readline(), 10))
    finally:
        writer.close()
        await writer.wait_closed()


LISTENER = Path('/run/rk-pa-workspace/listener.json')
PORTAL_SOCKET = '/run/rk-pa-workspace/portal.sock'
PORTAL_TIMEOUT = 1
LABEL = r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
TUNNEL_URL = re.compile(r'https://(?:' + LABEL + r'\.)+[a-z]{2,63}')
ENTRY_URL = re.compile(
    r'https://((?:' + LABEL + r'\.)*' + LABEL + r'|\[[a-f0-9:.]+\])'
    r'(?::([1-9][0-9]{0,4}))?/go/#[A-Za-z0-9_-]{21}[AQgw]')


def workspace_listener():
    try:
        data = json.loads(LISTENER.read_text(encoding='utf-8'))
        host, port = data['host'], data['port']
        if type(port) is int and 0 < port <= 65535 and isinstance(host, str):
            return dict(host=str(ipaddress.IPv4Address(host)), port=port)
    except (OSError, ValueError, TypeError, KeyError):
        pass
    return None


def valid_entry(url):
    # The registry may be self-hosted, including on a non-default HTTPS port.
    match = ENTRY_URL.fullmatch(url)
    if not match:
        return False
    host, port = match.groups()
    if len(host) > 253 or (port and int(port) > 65535):
        return False
    if host.startswith('['):
        try:
            ipaddress.IPv6Address(host[1:-1])
        except ValueError:
            return False
    return True


async def read_remote():
    reader, writer = await asyncio.open_unix_connection(PORTAL_SOCKET, limit=1024)
    try:
        line = await reader.readline()
    finally:
        writer.close()
        await writer.wait_closed()
    if not line.endswith(b'\n'):
        return None
    data = json.loads(line.decode('utf-8'))
    if not isinstance(data, dict) or not isinstance(data.get('entry'), dict):
        return None

    # Only these four fields cross into the management page. Never reuse a
    # direct URL after disconnect, but keep the fixed bookmark if enabled.
    state, url = data.get('state'), data.get('url')
    fixed, link = data['entry'].get('state'), data['entry'].get('url')
    if (state not in ('disabled', 'connecting', 'online', 'error')
            or fixed not in ('disabled', 'waiting', 'syncing', 'online', 'error')
            or not isinstance(url, str) or not isinstance(link, str)):
        return None
    if state != 'online':
        url = ''
    elif len(url) > 261 or not TUNNEL_URL.fullmatch(url):
        state, url = 'error', ''
    if fixed == 'disabled':
        link = ''
    elif link and not valid_entry(link):
        fixed, link = 'error', ''
    return dict(state=state, url=url, entry=dict(state=fixed, url=link))


async def remote_status():
    # A missing or stalled workspace must not block Wi-Fi setup.
    try:
        return await asyncio.wait_for(read_remote(), PORTAL_TIMEOUT)
    except (OSError, asyncio.TimeoutError, ValueError, RecursionError):
        return None


async def status(request):
    net, remote = await asyncio.gather(call('network', 'status'), remote_status())
    return dict(name=NAME, host=HOST, hotspotName=hotspot_name(), workspace=workspace_listener(),
                remote=remote,
                viaHotspot=request.transport.get_extra_info('sockname')[0] == '192.168.4.1',
                network=net if isinstance(net, dict) and 'error' not in net else None)


def reply(**kw):
    return web.json_response(kw, status=400 if 'error' in kw else 200)


async def api(request):
    op = request.match_info['action']
    if (request.content_type != 'application/json' or request.headers.get('X-Nuwa-Box') != '1'
            or request.headers.get('Origin') != 'https://' + request.host):
        raise web.HTTPForbidden()
    try:
        data = await request.json()
    except (ValueError, UnicodeError):
        raise web.HTTPBadRequest()
    if not isinstance(data, dict):
        raise web.HTTPBadRequest()
    now = clock()
    remote = request.remote
    for token, (_, deadline) in list(sessions.items()):
        if deadline < now:
            del sessions[token]
    token = request.cookies.get(COOKIE, '')
    authorized = sessions.get(token, (None,))[0] == remote
    if op == 'info':
        return reply(name=NAME, hotspotName=hotspot_name(), authorized=authorized,
                     sixDigitPin=len(ADMIN) == 6 and ADMIN.isdigit())
    if op == 'unlock':
        for addr, attempts in list(failures.items()):
            if not attempts or attempts[-1] < now - 60:
                del failures[addr]
        attempts = failures.setdefault(remote, deque(maxlen=6))
        if len(attempts) >= 6 and attempts[0] > now - 60:
            return web.json_response(dict(error='尝试过多，请稍等一分钟'), status=429)
        key = data.get('key')
        if not isinstance(key, str) or not hmac.compare_digest(ADMIN, key.strip().lower().encode()):
            attempts.append(now)
            return reply(error='管理码不正确，请查看随盒管理卡')
        attempts.clear()
        if len(sessions) >= 32:
            del sessions[next(iter(sessions))]
        token = secrets.token_urlsafe(32)
        sessions[token] = (remote, now + 1800)
        resp = reply(ok=True)
        resp.set_cookie(COOKIE, token, secure=True, httponly=True, samesite='Strict', max_age=1800)
        return resp
    if not authorized:
        return web.json_response(dict(error='管理已锁定，请重新输入管理码'), status=401)
    if op == 'lock':
        sessions.pop(token, None)
        resp = reply(ok=True)
        resp.set_cookie(COOKIE, '', secure=True, httponly=True, samesite='Strict', max_age=0)
        return resp
    if op == 'status':
        return reply(**await status(request))
    if op == 'hotspot':
        name = clean_ssid(data.get('name'))
        if not name:
            return reply(error='热点名称需为 1–32 个 UTF-8 字节，不能包含控制字符、换行或 # = \\ "')
        if name == hotspot_name():
            return reply(error='请填写不同的热点名称')
        return await asyncio.wait_for(rename_hotspot(name), 26)
    if op == 'join':
        ssid = data.get('ssid')
        current = hotspot_name()
        if not current:
            return reply(error='未能读取管理热点名称，请刷新后重试')
        if isinstance(ssid, str) and ssid.strip() == current:
            return reply(error='盒子不能连接自己的管理热点，请选择其他 Wi-Fi')
        return reply(**await call('network', op, **{k: data.get(k) for k in ('ssid', 'password', 'hidden', 'security', 'compat')}))
    if op == 'forget':
        return reply(**await call('network', op, id=data.get('id')))
    if op == 'scan':
        result = await call('network', op)
        current = hotspot_name()
        if isinstance(result.get('networks'), list):
            result['networks'] = [n for n in result['networks'] if n.get('ssid') != current]
        return reply(**result)
    raise web.HTTPNotFound()


@web.middleware
async def local(request, handler):
    if not request.remote or not any(ipaddress.ip_address(request.remote) in net for net in PRIVATE):
        raise web.HTTPForbidden()
    addr = request.transport.get_extra_info('sockname')[0]
    if request.host.lower() not in (HOST, addr):
        raise web.HTTPForbidden()
    if not request.secure:
        if request.method != 'GET':
            raise web.HTTPForbidden()
        raise web.HTTPFound('https://' + request.host + '/')
    try:
        resp = await handler(request)
    except (OSError, asyncio.TimeoutError, ValueError):
        return web.json_response(dict(error='服务连接失败，请稍后重试'), status=503)
    resp.headers.update({
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
    })
    return resp


async def static(request):
    asset = request.match_info.get('asset', 'index.html')
    if asset in ('index.html', 'box.js', 'access.css', 'lamp.png'):
        # Follow the signed app release across upgrades and rollbacks. Older
        # releases use the portal installed alongside the firmware service.
        path = APP_PORTAL / asset
        try:
            if path.is_file():
                return web.FileResponse(path)
        except OSError:
            pass
        if asset in ('access.css', 'lamp.png'):
            return web.FileResponse(INSTALLED_PORTAL / asset)
    elif asset not in ('box.css', 'logo.png'):
        raise web.HTTPNotFound()
    return web.FileResponse(PUBLIC / asset)


async def main():
    app = web.Application(middlewares=[local], client_max_size=4096)
    app.router.add_get('/', static)
    app.router.add_get(r'/{asset:index\.html|box\.js|box\.css|access\.css|lamp\.png|logo\.png}', static)
    app.router.add_post('/api/{action}', api)
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.minimum_version = ssl.TLSVersion.TLSv1_2
    tls.load_cert_chain(CONFIG / 'cert.pem', CONFIG / 'key.pem')
    runner = web.AppRunner(app, access_log=None, handle_signals=True)
    try:
        await runner.setup()
        await web.TCPSite(runner, '0.0.0.0', 443, ssl_context=tls).start()
        await web.TCPSite(runner, '0.0.0.0', 80).start()
        await asyncio.Event().wait()
    finally:
        await runner.cleanup()


if __name__ == '__main__':
    asyncio.run(main())
