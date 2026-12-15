"""Exercise the real socket protocol and filesystem without a radio or systemd."""
import json
import os
from pathlib import Path
import socket
import stat
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import rename


def escaped(name):
    return b''.join(('\\x%02x' % b).encode() for b in name.encode())


class RenameTests(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        root = Path(scratch.name)
        self.config, self.runtime = root / 'config', root / 'runtime'
        self.config.mkdir(mode=0o755)
        self.runtime.mkdir()
        self.file = self.config / 'ssid'
        self.file.write_bytes(b'Original\n')
        self.file.chmod(0o644)
        self.ready = self.runtime / 'ready'
        self.ready.touch()
        self.link = b'Not connected.\n'
        self.restarts = []
        self.failure = None
        self.now = 100.0
        self.ap = b'Original'
        for field, value in [('CONFIG', self.config), ('RUNTIME', self.runtime),
                             ('monotonic', lambda: self.now), ('sleep', self.advance)]:
            override = patch.object(rename, field, value)
            override.start()
            self.addCleanup(override.stop)
        commands = patch.object(subprocess, 'check_output', side_effect=self.command)
        self.commands = commands.start()
        self.addCleanup(commands.stop)

    def advance(self, seconds):
        self.now += seconds

    def command(self, args, **options):
        self.assertGreater(options['timeout'], 0)
        self.assertLessEqual(options['timeout'], 10)
        self.assertEqual(options['stdin'], subprocess.DEVNULL)
        self.assertNotIn('shell', options)
        if args == ('iw', 'dev', 'wlan0', 'link'):
            return self.link
        if args == ('iw', 'dev', 'wlan0', 'info'):
            return b'Interface wlan0\n'
        if args == ('systemctl', '--no-ask-password', 'restart', 'nuwa-hotspot.service'):
            name = self.file.read_text(encoding='utf-8').strip()
            self.restarts.append(name)
            self.assertEqual(stat.S_IMODE(self.file.stat().st_mode), 0o644)
            if self.failure == 'both' or self.failure == 'restart' and name != 'Original':
                raise subprocess.CalledProcessError(1, args)
            if self.failure == 'timeout' and name != 'Original':
                self.advance(options['timeout'])
                raise subprocess.TimeoutExpired(args, options['timeout'])
            if self.failure == 'not-ready' and name != 'Original':
                self.ready.unlink()
            else:
                self.ready.touch()
            self.ap = escaped(name)
            return b''
        if args[0] == 'hostapd_cli':
            self.assertEqual(args[1], '-s')
            self.assertEqual(Path(args[2]).parent, self.config)
            self.assertEqual(args[3:], ('-p', str(self.runtime / 'control'), '-i', 'nuwa-ap', 'status'))
            if self.restarts and self.restarts[-1] != 'Original':
                if self.failure == 'wrong':
                    return b'state=ENABLED\nssid[0]=Original\n'
                if self.failure == 'disabled':
                    return b'state=DISABLED\nssid[0]=' + self.ap + b'\n'
                if self.failure == 'fallback':
                    return b'state=ENABLED\nbss[0]=nuwa-ap\n'
            return b'state=ENABLED\nbss[0]=nuwa-ap\nssid[0]=' + self.ap + b'\n'
        if args == ('iw', 'dev', 'nuwa-ap', 'info'):
            return b'Interface nuwa-ap\n\tssid ' + self.ap + b'\n\ttype AP\n'
        self.fail('Unexpected command: ' + repr(args))

    def exchange(self, payload, disconnected=False):
        client, server = socket.socketpair()
        with client, server:
            client.settimeout(1)
            client.sendall(payload)
            if disconnected:
                client.close()
            else:
                client.shutdown(socket.SHUT_WR)
            rename.serve(server.fileno(), server.fileno())
            if not disconnected:
                reply = client.recv(2048)
                self.assertEqual(reply.count(b'\n'), 1)
                return json.loads(reply)

    def request(self, name, **kwargs):
        payload = json.dumps({'name': name}, ensure_ascii=True).encode() + b'\n'
        return self.exchange(payload, **kwargs)

    def test_chinese_exact_limit_and_idempotent(self):
        name = '中' * 10 + ' A'
        self.assertEqual(len(name.encode()), 32)
        self.assertEqual(self.request('  ' + name + ' '), {'name': name})
        self.assertEqual(self.file.read_bytes(), name.encode() + b'\n')
        self.ap = name.encode()
        self.assertEqual(self.request(name), {'name': name})
        self.assertEqual(self.restarts, [name])
        self.assertEqual(list(self.config.iterdir()), [self.file])

    def test_invalid_inputs_never_restart(self):
        for name in [None, True, ' ', '中' * 11, 'a' * 33, '\na', 'a\r', 'a\tb', 'a\0b',
                     'a#b', 'a=b', 'a\\b', 'a"b', 'a\u200db', 'a\u2028b', '\ud800']:
            with self.subTest(name=repr(name)):
                self.assertIn('error', self.request(name))
        for raw in [b'{}\n', b'[]\n', b'\xff\n', b'{"name":"abc"}', b'{"name":"a","extra":1}\n',
                    b'{"name":"a"}\n{}\n', b' ' * 1024 + b'{"name":"A"}\n']:
            self.assertIn('error', self.exchange(raw))
        self.commands.assert_not_called()
        self.assertEqual(self.file.read_bytes(), b'Original\n')

    def test_station_conflict_and_unknown(self):
        for station in ['家里 WiFi'.encode(), escaped('家里 WiFi'), b'']:
            self.link = b'Connected to ... (on wlan0)\n\tSSID: ' + station + b'\n'
            if not station:
                self.link = b'Connected to ... (on wlan0)\n'
            self.assertIn('error', self.request('家里 WiFi'))
        self.assertEqual(self.restarts, [])
        self.assertEqual(self.file.read_bytes(), b'Original\n')

    def test_disconnect_and_fallback(self):
        self.failure = 'fallback'
        self.request('中文热点', disconnected=True)
        self.assertEqual(self.file.read_bytes(), '中文热点\n'.encode())
        self.assertEqual(self.restarts, ['中文热点'])

    def test_rejected_rename_restores_file_and_ap(self):
        for failure in ['wrong', 'disabled', 'restart', 'timeout', 'not-ready']:
            with self.subTest(failure=failure):
                self.failure = failure
                self.restarts.clear()
                start = self.now
                self.assertIn('已恢复原热点', self.request('新名称')['error'])
                self.assertLessEqual(self.now - start, 23)
                self.assertEqual(self.restarts, ['新名称', 'Original'])
                self.assertEqual(self.file.read_bytes(), b'Original\n')
                self.assertEqual(list(self.config.iterdir()), [self.file])

    def test_does_not_claim_recovery_when_restart_still_fails(self):
        self.failure = 'both'
        self.assertIn('暂未确认', self.request('New')['error'])
        self.assertEqual(self.file.read_bytes(), b'Original\n')
        self.assertEqual(self.restarts, ['New', 'Original'])

    def test_exclusive_and_no_symlinks(self):
        with rename.exclusive():
            self.assertIn('正在修改', self.request('New')['error'])
        original = self.config / 'original'
        os.replace(self.file, original)
        self.file.symlink_to(original)
        self.assertIn('error', self.request('New'))
        self.assertTrue(self.file.is_symlink())
        self.assertEqual(original.read_bytes(), b'Original\n')
        self.commands.assert_not_called()

    def test_staging_failure_does_not_replace_existing_file(self):
        with patch.object(rename.os, 'fsync', side_effect=[None, OSError('disk full')]):
            self.assertIn('error', self.request('New'))
        self.assertEqual(self.restarts, [])
        self.assertEqual(self.file.read_bytes(), b'Original\n')
        self.assertEqual(list(self.config.iterdir()), [self.file])


if __name__ == '__main__':
    unittest.main()
