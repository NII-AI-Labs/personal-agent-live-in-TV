import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, createHash, sign } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

test('验签只接受可信密钥、指定文件名和未改动的内容', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'verify-package-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const script = join(root, 'verify-install.sh')
  copyFileSync(new URL('../verify-install.sh', import.meta.url), script)
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  writeFileSync(join(root, 'release-ed25519.pub'), publicKey.export({ type: 'spki', format: 'pem' }))
  const pkg = join(root, 'personal-agent.tgz')
  const check = (...args) => spawnSync('bash', [script, pkg, ...args]).status
  const file = Buffer.from('sample')
  const digest = createHash('sha256').update(file).digest('hex')
  const write = (name, key = privateKey) => {
    const data = Buffer.from(digest + '  ' + name + '\n')
    writeFileSync(pkg + '.sha256', data)
    writeFileSync(pkg + '.sig', sign(null, data, key))
  }
  writeFileSync(pkg, file)
  assert.notEqual(check(), 0)
  write('personal-agent.tgz')
  assert.equal(check(), 0)
  assert.notEqual(check('--install'), 0)
  writeFileSync(pkg, 'changed')
  assert.notEqual(check(), 0)
  writeFileSync(pkg, file)
  write('personal-agent-rk3528-full.tgz')
  assert.notEqual(check(), 0)
  write('personal-agent.tgz', generateKeyPairSync('ed25519').privateKey)
  assert.notEqual(check(), 0)
  write('personal-agent.tgz')
  writeFileSync(pkg + '.sha256', digest + '  personal-agent.tgz\nextra')
  assert.notEqual(check(), 0)
})
