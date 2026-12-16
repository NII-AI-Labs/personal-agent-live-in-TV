import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import {
  realpathSync,
  mkdtempSync,
  rmSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  symlinkSync,
  readlinkSync,
  existsSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createConnection, createServer } from 'node:net'
import { Readable } from 'node:stream'
const root = existsSync(new URL('../device/', import.meta.url)) ? '../device/rk3528/' : '../../device/rk3528/'
const { check, download, receive, verifyHeader, newer, TARGET, FILE, HEADER, TRUSTED } = await import(
  root + 'update.mjs'
)
const { install } = await import(root + 'update-service.mjs')
const { publicKey: key, privateKey } = generateKeyPairSync('ed25519')
const version = '0.3.0-rc.10'
const old = '0.3.0-rc.9'
function header(payload, override = {}) {
  const manifest = {
    target: TARGET,
    file: FILE,
    version,
    size: payload.length,
    sha256: createHash('sha256').update(payload).digest('hex'),
    ...override,
  }
  const signature = sign(null, Buffer.from(JSON.stringify(manifest)), privateKey).toString('base64')
  return Buffer.from(JSON.stringify({ manifest, signature }).padStart(HEADER - 1) + '\n')
}
function dir(t) {
  const d = mkdtempSync(join(tmpdir(), 'aladdin-test-'))
  t.after(() => rmSync(d, { recursive: true, force: true }))
  return d
}
const payload = Buffer.alloc(13000, 63),
  h = header(payload),
  bundle = Buffer.concat([h, payload])
test('release key, RC and stable version ordering, wrong targets and unsigned packages', () => {
  assert.equal(
    TRUSTED.trim(),
    readFileSync(new URL('../release-ed25519.pub', import.meta.url), 'utf8').trim(),
  )
  assert(newer(version, old))
  assert(newer('0.3.0', version))
  assert(!newer(old, old))
  assert(!newer(version, '0.3.0'))
  assert.throws(() => newer('0.3.0/../', old))
  assert.throws(() => verifyHeader(h))
  assert.throws(() => verifyHeader(header(payload, { target: 'other' }), key))
  assert.throws(() => verifyHeader(header(payload, { file: '../other' }), key))
  assert.throws(() => verifyHeader(header(payload, { size: 2 ** 31 }), key))
})
test('streamed offline import rejects modified, truncated, oversized and replayed updates', async (t) => {
  const file = join(dir(t), 'candidate')
  for (const b of [
    bundle.subarray(0, -1),
    Buffer.concat([bundle, Buffer.of(0)]),
    Buffer.concat([h, Buffer.alloc(payload.length)]),
  ]) {
    await assert.rejects(receive(Readable.from([b]), file, old, { key }))
    assert(!existsSync(file))
  }
  await assert.rejects(receive([bundle], file, version, { key }))
  const { info } = await receive(
    Readable.from([bundle.subarray(0, 12), bundle.subarray(12, 1511), bundle.subarray(1511)]),
    file,
    old,
    { key },
  )
  assert.equal(info.version, version)
  assert.deepEqual(readFileSync(file), bundle)
})
test('corrupt mirror falls back to matching GitHub release and fails closed on stale or changed headers', async (t) => {
  const file = join(dir(t), 'candidate')
  const requests = []
  async function fetch(url) {
    requests.push(url)
    const broken = url.includes('aliyuncs.com')
    const data = url.endsWith('preview.json') ? h : bundle
    return { status: 200, url, body: Readable.from([broken ? data.subarray(0, -4) : data]) }
  }
  const result = await check(fetch, key)
  assert.equal(result.source, 'GitHub')
  const res = await download(result.header, file, old, undefined, fetch, key)
  assert.equal(res.source, 'GitHub')
  assert.equal(requests.length, 4)
  assert.match(requests[0], /oss-cn-shanghai/)
  assert.match(requests[3], /releases\/download\/v0.3.0-rc.10\/aladdin-rk3528.pa-update$/)
  assert.deepEqual(readFileSync(file), bundle)
  await assert.rejects(
    download(header(payload, { version: '0.4.0' }), file + '2', old, undefined, fetch, key),
  )
  assert(!existsSync(file + '2'))
  await assert.rejects(
    check(async () => {
      throw Error('offline')
    }, key),
    /离线/,
  )
})
for (const scenario of ['success', 'rollback', 'cancel', 'corrupt'])
  test('local update service ' + scenario, async (t) => {
    const prefix = realpathSync(dir(t)),
      prev = join(prefix, 'release-previous'),
      path = join(prefix, 'current')
    mkdirSync(prev)
    symlinkSync(prev, path)
    writeFileSync(join(prev, 'VERSION'), old)
    writeFileSync(join(prev, 'node'), 'fake runtime')
    writeFileSync(join(prefix, 'VERSION'), version)
    const archive = execFileSync('tar', ['-czf', '-', '-C', prefix, 'VERSION'])
    const pack = Buffer.concat([header(archive), archive])
    if (scenario === 'corrupt') pack[HEADER + 1] ^= 1
    let attempts = 0,
      verified = false
    const server = createServer()
    server.listen(join(prefix, 'test.sock'))
    await once(server, 'listening')
    const accept = once(server, 'connection')
    const client = createConnection(join(prefix, 'test.sock'))
    const [socket] = await accept
    t.after(() => {
      client.destroy()
      socket.destroy()
      server.close()
    })
    const installing = install(socket, {
      prefix,
      key,
      test: async () => {
        verified = true
      },
      start: async () => {
        attempts++
        if (scenario === 'rollback' && attempts === 1) throw Error('startup')
      },
    })
    client.write(pack)
    if (scenario === 'corrupt') {
      await assert.rejects(installing, /SHA-256/)
      assert(!verified)
    } else {
      const [data] = await once(client, 'data')
      assert.equal(data.toString(), 'ready\n')
      assert.equal(readlinkSync(path), prev)
      assert(verified)
      if (scenario === 'cancel') client.end()
      else {
        client.write('commit\n')
        const [switching] = await once(client, 'data')
        assert.equal(switching.toString(), 'switching\n')
        assert.equal(attempts, 0)
        client.end()
      }
      if (scenario === 'rollback') await assert.rejects(installing, /startup/)
      else await installing
    }
    assert.equal(readFileSync(join(path, 'VERSION'), 'utf8'), scenario === 'success' ? version : old)
    assert.equal(attempts, scenario === 'rollback' ? 2 : scenario === 'success' ? 1 : 0)
  })
