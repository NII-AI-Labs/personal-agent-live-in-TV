// Activated by systemd on a restricted local socket. No shell commands,
// paths, download URLs or keys are accepted from the workspace.
import { createServer } from 'node:net'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as sleep } from 'node:timers/promises'
import { chmod, link, mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { join, basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { receive, freeSpace } from './update.mjs'

const PREFIX = '/opt/rk-personal-agent'
const app = 'rk-personal-agent.service'
const run = promisify(execFile)
async function text(path) {
  return (await readFile(path, 'utf8')).trim()
}

async function restart() {
  await run('systemctl', ['restart', app], { timeout: 60000 })
  const config = await text('/etc/rk-personal-agent/runtime.env')
  const host = /^HOST=(.*)$/m.exec(config)?.[1] || '127.0.0.1'
  const port = /^PORT=(\d+)$/m.exec(config)?.[1] || '8787'
  const address = 'http://' + (host === '0.0.0.0' ? '127.0.0.1' : host) + ':' + port
  for (let i = 0; i < 35; i++) {
    try {
      await run('systemctl', ['is-active', '--quiet', app])
      const res = await fetch(address + '/health', { signal: AbortSignal.timeout(2000), redirect: 'error' })
      if (res.ok && (await res.json()).ok === true) return
    } catch {}
    await sleep(1000)
  }
  throw Error('新版本启动检查超时')
}

async function preflight(path) {
  await run(
    'systemd-run',
    [
      '--wait',
      '--pipe',
      '--collect',
      '-p',
      'DynamicUser=yes',
      '-p',
      'NoNewPrivileges=yes',
      '-p',
      'ProtectSystem=strict',
      '-p',
      'ProtectHome=yes',
      '-p',
      'PrivateTmp=yes',
      path + '/node',
      path + '/dist/server.mjs',
      '--check-execution',
    ],
    { timeout: 90000 },
  )
}

async function switchTo(prefix, path) {
  const tmp = join(prefix, '.new-current')
  await rm(tmp, { force: true })
  await symlink(path, tmp)
  await rename(tmp, join(prefix, 'current'))
}

async function record(prefix, version, state) {
  const file = join(prefix, 'last-update.json')
  await writeFile(file + '.tmp', JSON.stringify({ version, state, time: Date.now() }), { mode: 0o644 })
  await rename(file + '.tmp', file)
}

export async function install(socket, options = {}) {
  const { prefix = PREFIX, key, test = preflight, start = restart } = options
  const old = await realpath(join(prefix, 'current'))
  if (dirname(old) !== prefix || !/^release-[\w-]+$/.test(basename(old))) throw Error('无法识别安装目录')
  const current = await text(join(old, 'VERSION'))
  const staging = await mkdtemp(join(prefix, '.incoming-'))
  let release,
    keep = false
  try {
    const archive = join(staging, 'payload.tgz')
    const { info } = await receive(socket.iterator({ destroyOnReturn: false }), archive, current, {
      payloadOnly: true,
      key,
    })
    await freeSpace(prefix, Math.max(512 * 1024 * 1024, info.size * 6))
    release = await mkdtemp(join(prefix, 'release-'))
    await run('tar', ['--no-same-owner', '-xzf', archive, '-C', release], { timeout: 120000 })
    if ((await text(join(release, 'VERSION'))) !== info.version) throw Error('版本不匹配')
    await link(join(old, 'node'), join(release, 'node'))
    await chmod(release, 0o755)
    await test(release)
    socket.write('ready\n')
    let command = ''
    for await (const bytes of socket.iterator({ destroyOnReturn: false })) {
      command += bytes.toString('utf8')
      if (command.length >= 7) break
    }
    if (command !== 'commit\n') return
    if (old !== (await realpath(join(prefix, 'current')))) throw Error('当前版本已改变')
    await record(prefix, info.version, 'installing')
    await switchTo(prefix, release)
    keep = true
    // The workspace closes the socket only after its HTTP response has flushed.
    // A disconnected client must not strand a release after the atomic switch.
    if (!socket.destroyed) {
      await new Promise((resolve) => {
        const timer = setTimeout(() => socket.destroy(), 5000)
        socket.once('close', () => {
          clearTimeout(timer)
          resolve()
        })
        socket.write('switching\n')
      })
    }
    try {
      await start()
    } catch (error) {
      await switchTo(prefix, old)
      keep = false
      await record(prefix, info.version, 'rollback')
      await start()
      throw error
    }
    await record(prefix, info.version, 'installed')
    // Remove only the previous backup recorded by this helper. Never scan
    // directories for releases or touch the data, configuration or runtime.
    const backup = join(prefix, 'previous')
    const obsolete = await realpath(backup).catch(() => '')
    await rm(backup, { force: true })
    await symlink(old, backup)
    if (
      dirname(obsolete) === prefix &&
      /^release-[\w-]+$/.test(basename(obsolete)) &&
      obsolete !== old &&
      obsolete !== release
    )
      await rm(obsolete, { recursive: true, force: true })
  } finally {
    await rm(staging, { recursive: true, force: true })
    if (release && !keep) await rm(release, { recursive: true, force: true })
  }
}

if (
  process.argv[1] === fileURLToPath(import.meta.url) ||
  (process.argv[1] && (await realpath(process.argv[1])) === fileURLToPath(import.meta.url))
) {
  if (
    process.env.LISTEN_PID !== String(process.pid) ||
    process.env.LISTEN_FDS !== '1' ||
    process.arch !== 'arm64' ||
    process.platform !== 'linux'
  )
    throw Error('Expected systemd on ARM64 Linux')
  const server = createServer((socket) => {
    server.close()
    socket.on('error', () => {})
    socket.setTimeout(180000, () => socket.destroy())
    install(socket).catch((error) => {
      console.error(error)
      if (!socket.destroyed && !socket.writableEnded) socket.end('failed\n')
    })
  })
  server.listen({ fd: 3 })
}
