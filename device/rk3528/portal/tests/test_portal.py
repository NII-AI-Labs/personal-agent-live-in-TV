"""Exercise the portal without reading host credentials or using any real network service."""
import asyncio
import json
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock, patch

from aiohttp import web


class Portal(IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        with patch.object(Path, 'read_text', side_effect=['factory', '012345']):
            portal = runpy.run_path(str(Path(__file__).parents[1] / 'web.py'))
        self.api = portal['api']
        self.local = portal['local']
        self.folder = TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.ssid = Path(self.folder.name) / 'ssid'
        self.ssid.write_text('我的盒子\n', encoding='utf-8')
        self.network = AsyncMock()
        self.socket = str(Path(self.folder.name) / 'helper.sock')
        self.api.__globals__.update(SSID_FILE=self.ssid, HOTSPOT_SOCKET=self.socket, call=self.network)
        self.listener = Path(self.folder.name) / 'listener.json'
        self.portal_socket = str(Path(self.folder.name) / 'portal.sock')
        self.api.__globals__.update(LISTENER=self.listener, PORTAL_SOCKET=self.portal_socket)
        self.static = portal['static']
        self.cookies = {}

    async def test_listener(self):
        await self.post('unlock', {'key': '012345'})
        for value in ('null', '{}', '{"host":"invalid","port":1234}', '{"host":"0.0.0.0","port":0}'):
            self.listener.write_text(value)
            self.assertIsNone((await self.post('status'))[1]['workspace'])
        addr = dict(host='0.0.0.0', port=9090)
        self.listener.write_text(json.dumps(addr))
        self.assertEqual((await self.post('status'))[1]['workspace'], addr)

    async def post(self, action, data=None, *, origin='https://factory.local', remote='192.168.4.20'):
        request = SimpleNamespace(
            match_info={'action': action}, cookies=self.cookies, json=AsyncMock(return_value=data or {}),
            secure=True, remote=remote, content_type='application/json', host='factory.local',
            headers={'Origin': origin, 'X-Nuwa-Box': '1'},
            transport=SimpleNamespace(get_extra_info=lambda _: ('192.168.4.1', 443)),
        )
        result = await self.local(request, self.api)
        self.cookies.update({k: v.value for k, v in result.cookies.items()})
        return result.status, json.loads(result.body)

    async def test_auth_status_scan_join(self):
        self.assertEqual((await self.post('info'))[1]['hotspotName'], '我的盒子')
        self.assertEqual((await self.post('hotspot', {'name': 'new'}))[0], 401)
        self.assertEqual((await self.post('unlock', {'key': '012345'}))[0], 200)
        with self.assertRaises(web.HTTPForbidden):
            await self.post('hotspot', {'name': 'new'}, origin='https://different.invalid')
        self.assertEqual((await self.post('hotspot', {'name': 'new'}, remote='192.168.4.21'))[0], 401)
        self.network.return_value = {'hotspot': True}
        _, status = await self.post('status')
        self.assertEqual((status['name'], status['host'], status['hotspotName'], status['viaHotspot']),
                         ('factory', 'factory.local', '我的盒子', True))
        self.network.return_value = {'networks': [{'ssid': '我的盒子'}, {'ssid': 'home'}]}
        self.assertEqual((await self.post('scan'))[1]['networks'], [{'ssid': 'home'}])
        self.network.reset_mock()
        self.assertEqual((await self.post('join', {'ssid': ' 我的盒子 '}))[0], 400)
        self.network.assert_not_called()
        self.network.return_value = {'ok': True}
        args = dict(ssid='home', password='test-fixture', hidden=False, security='psk', compat=True)
        self.assertEqual((await self.post('join', args))[0], 200)
        self.network.assert_awaited_once_with('network', 'join', **args)

    async def test_remote_addresses_require_admin_and_track_live_tunnel(self):
        entry = 'https://nii-ai-labs.com/go/#' + 'A' * 22
        tunnel = 'https://demo.cn-top.cpolar.top'
        record = dict(state='online', url=tunnel, token='secret', sessions=['private'],
                      entry=dict(state='online', url=entry, key='private', message='details'))
        requests = []
        received = asyncio.Event()

        async def serve(reader, writer):
            writer.write(json.dumps(record).encode() + b'\n')
            await writer.drain()
            requests.append(await reader.read())
            if len(requests) == 6:
                received.set()
            writer.close()
            await writer.wait_closed()

        async with await asyncio.start_unix_server(serve, path=self.portal_socket):
            self.assertNotIn('remote', (await self.post('info'))[1])
            self.assertEqual((await self.post('status'))[0], 401)
            await self.post('unlock', {'key': '012345'})
            self.assertNotIn('remote', (await self.post('info'))[1])
            self.assertEqual((await self.post('status', remote='192.168.4.21'))[0], 401)
            with self.assertRaises(web.HTTPForbidden):
                await self.post('status', origin='https://different.invalid')
            self.assertEqual(requests, [])
            self.assertEqual((await self.post('status'))[1]['remote'],
                             dict(state='online', url=tunnel, entry=dict(state='online', url=entry)))
            record['url'] = 'https://rotated.cpolar.cn'
            self.assertEqual((await self.post('status'))[1]['remote']['url'], record['url'])
            record['entry']['state'] = 'waiting'
            for state in ('disabled', 'connecting', 'error'):
                record['state'] = state
                self.assertEqual((await self.post('status'))[1]['remote'],
                                 dict(state=state, url='', entry=dict(state='waiting', url=entry)))
            record['entry']['state'] = 'disabled'
            self.assertEqual((await self.post('status'))[1]['remote']['entry']['url'], '')
            await self.post('lock')
            self.assertEqual((await self.post('status'))[0], 401)
            await asyncio.wait_for(received.wait(), 1)
            self.assertEqual(requests, [b''] * 6)

    async def test_remote_validates_each_url_independently(self):
        await self.post('unlock', {'key': '012345'})
        suffix = '/go/#' + 'a' * 21 + 'Q'
        tunnel = 'https://box.example.com'
        record = dict(state='online', url=tunnel, entry=dict(state='syncing', url=''))

        async def serve(reader, writer):
            writer.write(json.dumps(record).encode() + b'\n')
            writer.close()
            await writer.wait_closed()

        async with await asyncio.start_unix_server(serve, path=self.portal_socket):
            self.assertEqual((await self.post('status'))[1]['remote'], record)
            for site in ('https://home.example.com:8443', 'https://[2001:db8::1]', 'https://10.0.0.1'):
                record['entry']['url'] = site + suffix
                self.assertEqual((await self.post('status'))[1]['remote'], record)
            invalid_hosts = ('user@x.example', r'x.example\@other.example', 'bad-.example', 'x.example:70000')
            invalid_urls = ['https://' + host for host in invalid_hosts]
            invalid_urls.extend(['http://x.example', 'javascript:alert(1)', 'https://bad.example/other',
                                 'https://x.example?secret=1', 'https://x.example\n'])
            for bad in invalid_urls:
                record['url'] = bad
                record['entry']['url'] = bad + suffix
                result = (await self.post('status'))[1]['remote']
                self.assertEqual((result['url'], result['entry']['url']), ('', ''))
            record['url'] = tunnel
            for fragment in ('short', 'a' * 22, 'a' * 21 + 'A?key=foo', 'a' * 21 + 'A/'):
                record['entry']['url'] = 'https://home.example/go/#' + fragment
                result = (await self.post('status'))[1]['remote']
                self.assertEqual((result['url'], result['entry']['url']), (tunnel, ''))

    async def test_missing_bad_or_stalled_socket_still_allows_network_setup(self):
        await self.post('unlock', {'key': '012345'})
        self.network.return_value = {'hotspot': True}
        self.api.__globals__['PORTAL_TIMEOUT'] = 0.1

        async def serve(reader, writer):
            if payload:
                writer.write(payload)
            else:
                await reader.read()
            writer.close()
            await writer.wait_closed()

        async def check():
            status, data = await self.post('status')
            self.assertEqual(status, 200)
            self.assertEqual(data['network'], {'hotspot': True})
            self.assertIsNone(data['remote'])

        await check()
        async with await asyncio.start_unix_server(serve, path=self.portal_socket):
            for payload in (b'null\n', b'not json\n', b'{}\n', b'{"entry":[]}\n', b'\xff\n',
                            b'[' * 1000 + b'\n', b'x' * 1100 + b'\n', b''):
                await check()

    async def test_static_follows_signed_release_and_falls_back_by_asset(self):
        base = Path(self.folder.name)
        app, installed, public = base / 'current', base / 'installed', base / 'firmware'
        self.api.__globals__.update(APP_PORTAL=app, INSTALLED_PORTAL=installed, PUBLIC=public)
        app.mkdir()

        async def asset(name):
            with patch.object(web, 'FileResponse', side_effect=lambda path: path):
                return await self.static(SimpleNamespace(match_info={'asset': name} if name else {}))

        for name in ('index.html', 'box.js', 'access.css', 'lamp.png'):
            fallback = installed if name in ('access.css', 'lamp.png') else public
            self.assertEqual(await asset(name), fallback / name)
            (app / name).touch()
            self.assertEqual(await asset(name), app / name)
            if name == 'index.html':
                self.assertEqual(await asset(None), app / name)
            (app / name).unlink()
            self.assertEqual(await asset(name), fallback / name)
        for name in ('box.css', 'logo.png'):
            (app / name).touch()
            self.assertEqual(await asset(name), public / name)
        for name in ('web.py', '../admin-key'):
            with self.assertRaises(web.HTTPNotFound):
                await asset(name)

    async def test_rename_validates_and_relays_only_name(self):
        await self.post('unlock', {'key': '012345'})
        for name in (None, 12, ' ', '我的盒子', 'a\x00b', 'x\n', 'x\x7f', '名' * 11, 'a' * 33,
                     'x#', 'x=', 'x\\', 'x"', 'x\u200b', 'x\u2028', 'x\u2029'):
            self.assertEqual((await self.post('hotspot', {'name': name}))[0], 400)
        seen = []

        async def receive(reader, writer):
            line = await reader.readline()
            seen.append(json.loads(line))
            if len(seen) == 1:
                self.ssid.write_text(seen[-1]['name'], encoding='utf-8')
                writer.write(line)
            else:
                writer.write(b'{"error":"not available"}\n')
            await writer.drain()
            writer.close()
            await writer.wait_closed()

        name = '名' * 10 + 'AB'
        async with await asyncio.start_unix_server(receive, path=self.socket):
            result = await self.post('hotspot', {'name': '  ' + name + ' ', 'key': 'ignored'})
            self.assertEqual(result, (200, {'name': name}))
            self.assertEqual((await self.post('info'))[1]['hotspotName'], name)
            self.assertEqual((await self.post('join', {'ssid': name}))[0], 400)
            self.assertEqual(await self.post('hotspot', {'name': 'x'}), (400, {'error': 'not available'}))
        self.assertEqual(seen, [{'name': name}, {'name': 'x'}])
        self.network.assert_not_called()
