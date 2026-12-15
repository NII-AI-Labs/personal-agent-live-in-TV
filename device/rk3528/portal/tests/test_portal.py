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
        self.api.__globals__.update(LISTENER=self.listener)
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
