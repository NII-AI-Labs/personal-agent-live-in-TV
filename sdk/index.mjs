import { once } from 'node:events'
import { createServer } from 'node:http'

const version = '2025-03-26'
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const identifier = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/
const isName = (value) => typeof value === 'string' && identifier.test(value)
const types = ['string', 'boolean', 'number', 'integer']
function isValue(value, type) {
  if (type === 'integer') return Number.isSafeInteger(value)
  if (type === 'number') return Number.isFinite(value)
  return typeof value === type
}

// One closed schema for both discovery and validation. Every field is required.
function define({ name, description, input = {}, run }) {
  if (
    !isName(name) ||
    typeof description !== 'string' ||
    !description.trim() ||
    typeof run !== 'function' ||
    !isObject(input)
  )
    throw new TypeError('Invalid read-only tool')
  const properties = Object.create(null)
  for (const [key, spec] of Object.entries(input)) {
    if (
      !isName(key) ||
      !isObject(spec) ||
      !types.includes(spec.type) ||
      Object.keys(spec).some((key) => !['type', 'enum', 'description'].includes(key)) ||
      (spec.description !== undefined && typeof spec.description !== 'string')
    ) {
      throw new TypeError('Invalid field in ' + name)
    }
    const choices = spec.enum
    if (
      choices !== undefined &&
      (!Array.isArray(choices) ||
        !choices.length ||
        !choices.every((value) => isValue(value, spec.type)) ||
        new Set(choices).size !== choices.length)
    ) {
      throw new TypeError('Invalid enum in ' + name)
    }
    properties[key] = structuredClone(spec)
  }
  const required = Object.keys(properties)
  const accepts = (args) =>
    isObject(args) &&
    Object.keys(args).length === required.length &&
    required.every((key) => {
      const spec = properties[key]
      return (
        Object.hasOwn(args, key) &&
        isValue(args[key], spec.type) &&
        (!spec.enum || spec.enum.includes(args[key]))
      )
    })
  return {
    info: {
      name,
      description,
      inputSchema: { type: 'object', properties, required, additionalProperties: false },
      annotations: { readOnlyHint: true },
    },
    accepts,
    run,
  }
}

function textResult(text, isError = false) {
  return { content: [{ type: 'text', text }], isError }
}

async function invoke(tool, args, response) {
  const controller = new AbortController()
  const stop = () => controller.abort()
  const timer = setTimeout(stop, 20_000)
  response.once('close', stop)
  try {
    const { signal } = controller
    const result = await Promise.race([
      once(signal, 'abort').then(() => {
        throw new Error('Aborted')
      }),
      tool.run(args, signal),
    ])
    const text = typeof result === 'string' ? result : JSON.stringify(result)
    if (typeof text !== 'string') throw new Error('Missing result')
    return textResult(text)
  } catch {
    // Never relay exception messages, paths or stack traces to a host.
    return textResult(controller.signal.aborted ? '工具调用已取消或超时' : '工具执行失败', true)
  } finally {
    clearTimeout(timer)
    response.off('close', stop)
  }
}

async function handle(request, response, tools) {
  const empty = (status) => response.writeHead(status).end()
  const send = (packet) => {
    let data = JSON.stringify({ jsonrpc: '2.0', ...packet })
    if (Buffer.byteLength(data) > 480_000) {
      data = JSON.stringify({
        jsonrpc: '2.0',
        id: packet.id,
        error: { code: -32603, message: 'Result too large' },
      })
    }
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    response.end(data)
  }
  const { headers } = request
  if (headers.host !== '127.0.0.1:' + request.socket.localPort || headers.origin !== undefined)
    return empty(403)
  if (request.url !== '/mcp') return empty(404)
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return empty(405)
  }
  if (headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') return empty(415)
  if (headers['mcp-protocol-version'] && headers['mcp-protocol-version'] !== version) return empty(400)

  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 65_536) return empty(413)
    chunks.push(chunk)
  }
  let message
  try {
    message = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return send({ id: null, error: { code: -32700, message: 'Parse error' } })
  }
  if (
    !isObject(message) ||
    message.jsonrpc !== '2.0' ||
    typeof message.method !== 'string' ||
    (Object.hasOwn(message, 'id') &&
      !(Number.isSafeInteger(message.id) || (typeof message.id === 'string' && message.id.length <= 128)))
  ) {
    return send({ id: null, error: { code: -32600, message: 'Invalid request' } })
  }
  const { id, method, params = {} } = message
  if (id === undefined) return empty(202) // A notification never invokes a tool.
  const invalid = () => send({ id, error: { code: -32602, message: 'Invalid parameters' } })
  if (!isObject(params)) return invalid()
  switch (method) {
    case 'initialize':
      return send({
        id,
        result: {
          protocolVersion: version,
          capabilities: { tools: {} },
          serverInfo: { name: 'personal-agent-readonly', version: '1.0.0' },
        },
      })
    case 'ping':
      return send({ id, result: {} })
    case 'tools/list':
      return send({ id, result: { tools: Array.from(tools.values(), (tool) => tool.info) } })
    case 'tools/call': {
      const tool = tools.get(params.name)
      const args = Object.hasOwn(params, 'arguments') ? params.arguments : {}
      if (!tool || !tool.accepts(args)) return invalid()
      return send({ id, result: await invoke(tool, args, response) })
    }
    default:
      return send({ id, error: { code: -32601, message: 'Method not found' } })
  }
}

/** Start a loopback-only MCP endpoint. Register trusted, side-effect-free handlers only. */
export async function startReadOnlyMcp(definitions, { port = 8791 } = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new TypeError('Invalid TCP port')
  if (!Array.isArray(definitions) || !definitions.length) throw new TypeError('Expected read-only tools')
  const tools = new Map()
  for (const definition of definitions) {
    const tool = define(definition)
    if (tools.has(tool.info.name)) throw new TypeError('Duplicate tool name')
    tools.set(tool.info.name, tool)
  }
  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (request, response) => {
    handle(request, response, tools).catch(() => response.destroy())
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  return {
    url: 'http://127.0.0.1:' + server.address().port + '/mcp',
    close: () =>
      new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  }
}
