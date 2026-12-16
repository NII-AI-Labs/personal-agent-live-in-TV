// Shared by the unprivileged workspace and the systemd installation helper.
import { createHash, verify } from 'node:crypto'
import { open, rm, statfs } from 'node:fs/promises'
import { dirname } from 'node:path'

export const MIRROR = 'https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community'
const github = 'https://github.com/NII-AI-Labs/personal-agent-live-in-TV'
const raw = 'https://raw.githubusercontent.com/NII-AI-Labs/personal-agent-live-in-TV/main'
export const HEADER = 1024
export const MAX_SIZE = 192 * 1024 * 1024
export const FILE = 'aladdin-rk3528.pa-update'
export const TARGET = 'aladdin-community/rk3528-linux-arm64/app-v1'
export const SOCKET = '/run/rk-personal-agent-update.sock'
export const TRUSTED =
  '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA8fnPZ0D1D1bQwWFlzmcq9ApqDGZkvYvCDLo9Xv9eA8Q=\n-----END PUBLIC KEY-----\n'

export function versionTuple(version) {
  const m =
    typeof version === 'string' && /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-rc\.(\d{1,6}))?$/.exec(version)
  if (!m || m.slice(1).some((n) => n && /^0\d/.test(n))) throw Error('版本号无效')
  return [...m.slice(1, 4).map(Number), Number(m[4] ?? 1000000)]
}
export function newer(version, current) {
  const a = versionTuple(version),
    b = versionTuple(current)
  return (a.map((x, i) => x - b[i]).find(Boolean) || 0) > 0
}

export function verifyHeader(bytes, key = TRUSTED) {
  if (bytes.length !== HEADER) throw Error('更新包头不完整')
  let record
  try {
    record = JSON.parse(bytes.toString('utf8'))
  } catch {
    throw Error('请选择 .pa-update 应用更新包')
  }
  const { manifest: m, signature } = record ?? {}
  if (
    !m ||
    typeof signature !== 'string' ||
    !verify(null, Buffer.from(JSON.stringify(m)), key, Buffer.from(signature, 'base64'))
  )
    throw Error('更新签名无效')
  versionTuple(m.version)
  if (
    m.target !== TARGET ||
    m.file !== FILE ||
    !/^[0-9a-f]{64}$/.test(m.sha256) ||
    !Number.isSafeInteger(m.size) ||
    m.size < 1 ||
    m.size + HEADER > MAX_SIZE
  )
    throw Error('更新包不适用于此设备或运行环境')
  return m
}

export async function freeSpace(dir, required) {
  const { bavail, bsize } = await statfs(dir)
  if (bavail * bsize < required) throw Error('设备存储空间不足')
}

async function readHeader(stream) {
  const header = Buffer.alloc(HEADER)
  let pos = 0
  for await (const data of stream) {
    const chunk = Buffer.from(data)
    if (pos + chunk.length > HEADER) throw Error('版本清单过大')
    pos += chunk.copy(header, pos)
  }
  if (pos !== HEADER) throw Error('版本清单不完整')
  return header
}

// Streaming input is bounded by the signed length. For the privileged copy the
// stream continues with a commit handshake, so use a non-destructive iterator.
export async function receive(stream, path, current, options = {}) {
  const { expected, payloadOnly, key, progress, length } = options
  const header = Buffer.alloc(HEADER),
    hash = createHash('sha256')
  let pos = 0,
    written = 0,
    file,
    info
  try {
    for await (const data of stream) {
      let chunk = Buffer.isBuffer(data) ? data : Buffer.from(data)
      if (!info) {
        const n = chunk.copy(header, pos)
        pos += n
        if (pos < HEADER) continue
        info = verifyHeader(header, key)
        if (!newer(info.version, current)) throw Error('只能安装高于当前版本的更新包')
        if (expected && !header.equals(expected)) throw Error('更新包与所选版本不符')
        if (length != null && length !== HEADER + info.size) throw Error('更新包大小不符')
        await freeSpace(dirname(path), info.size + 64 * 1024 * 1024)
        file = await open(path, 'wx', 0o600)
        if (!payloadOnly) await file.writeFile(header)
        chunk = chunk.subarray(n)
      }
      if (written + chunk.length > info.size) throw Error('更新包包含多余内容')
      if (chunk.length) {
        hash.update(chunk)
        await file.writeFile(chunk)
        written += chunk.length
        progress?.(written, info.size)
      }
      if (payloadOnly && written === info.size) break
    }
    if (!info || written !== info.size) throw Error('更新包不完整，请重新下载')
    if (info.sha256 !== hash.digest('hex')) throw Error('SHA-256 校验失败，请重新下载')
    await file.sync()
    return { header, info }
  } catch (err) {
    if (file) await rm(path, { force: true })
    throw err
  } finally {
    await file?.close()
  }
}

async function fromSources(urls, action, transport) {
  const errors = []
  for (const [source, url] of urls) {
    const controller = new AbortController()
    let timer
    const reset = (ms = 30000) => {
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort(), ms)
    }
    const deadline = setTimeout(() => controller.abort(), 15 * 60 * 1000)
    try {
      reset(12000)
      const response = await transport(url, {
        signal: controller.signal,
        redirect: 'follow',
        cache: 'no-store',
      })
      if (response.status !== 200 || !response.body || !response.url.startsWith('https://'))
        throw Error('HTTP')
      async function* chunks() {
        for await (const chunk of response.body) {
          reset()
          yield chunk
        }
      }
      return { source, ...(await action(chunks(), response)) }
    } catch (err) {
      if (err.message === '设备存储空间不足' || err.code === 'ENOSPC') throw Error('设备存储空间不足')
      errors.push(source + (/(签名|更新包|清单|校验|版本)/.test(err.message) ? '校验失败' : '不可用'))
    } finally {
      clearTimeout(timer)
      clearTimeout(deadline)
      controller.abort()
    }
  }
  throw Error(errors.join('，') + '。可改用离线更新包。')
}

export function check(transport = fetch, key = TRUSTED) {
  return fromSources(
    [
      ['国内镜像', MIRROR + '/channels/preview.json'],
      ['GitHub', raw + '/channels/preview.json'],
    ],
    async (stream) => {
      const header = await readHeader(stream)
      return { header, info: verifyHeader(header, key) }
    },
    transport,
  )
}

export function download(header, path, current, progress, transport = fetch, key = TRUSTED) {
  const { version } = verifyHeader(header, key)
  const suffix = '/v' + version + '/' + FILE
  return fromSources(
    [
      ['国内镜像', MIRROR + suffix],
      ['GitHub', github + '/releases/download' + suffix],
    ],
    (stream) => receive(stream, path, current, { expected: header, progress, key }),
    transport,
  )
}
