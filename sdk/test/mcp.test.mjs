import test from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { startReadOnlyMcp } from '../index.mjs'
import { temperature } from '../examples/temperature.mjs'

async function serve(t, ...tools) {
  const server = await startReadOnlyMcp(tools, { port: 0 })
  t.after(server.close)
  assert.equal(new URL(server.url).hostname, '127.0.0.1')
  return server.url
}

const headers = {
  'Content-Type': 'application/json',
  Accept: 'application/json, text/event-stream',
  'MCP-Protocol-Version': '2025-03-26',
}

async function rpc(url, method, params, id = 1) {
  const response = await fetch(url, {
    method: 'POST',
    headers: method === 'initialize' ? { 'Content-Type': 'application/json' } : headers,
    body: JSON.stringify({ jsonrpc: '2.0', method, params, id }),
  })
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal(data.jsonrpc, '2.0')
  assert.equal(data.id, id)
  return data
}

test('workbench sequence discovers only the schema and calls the example', async (t) => {
  const url = await serve(t, temperature)
  const hello = await rpc(url, 'initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'example', version: '1' },
  })
  assert.equal(hello.result.protocolVersion, '2025-03-26')
  const ack = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }),
  })
  assert.equal(ack.status, 202)
  assert.equal(await ack.text(), '')
  const list = await rpc(url, 'tools/list', {}, 2)
  assert.equal(list.result.tools.length, 1)
  const [tool] = list.result.tools
  assert.equal(tool.name, 'convert_temperature')
  assert.equal(tool.annotations.readOnlyHint, true)
  assert.equal(tool.inputSchema.additionalProperties, false)
  assert.deepEqual(tool.inputSchema.required, ['value', 'from'])
  assert.deepEqual(tool.inputSchema.properties.from.enum, ['C', 'F'])
  for (const [value, from, expected, unit] of [
    [25, 'C', 77, 'F'],
    [50, 'F', 10, 'C'],
  ]) {
    const { result } = await rpc(url, 'tools/call', { name: tool.name, arguments: { value, from } }, 3)
    assert.equal(result.isError, false)
    assert.deepEqual(JSON.parse(result.content[0].text), { value: expected, unit })
  }
})

test('reject malformed, unknown and extra arguments before executing a handler', async (t) => {
  let calls = 0
  const url = await serve(t, {
    ...temperature,
    run() {
      calls++
      return 'called'
    },
  })
  for (const args of [
    null,
    [],
    {},
    { value: '4', from: 'C' },
    { value: 4, from: 'K' },
    { value: 4, from: 'C', extra: true },
  ]) {
    const reply = await rpc(url, 'tools/call', { name: temperature.name, arguments: args })
    assert.equal(reply.error.code, -32602)
  }
  assert.equal((await rpc(url, 'tools/call', { name: 'missing' })).error.code, -32602)
  assert.equal((await rpc(url, 'resources/list', {})).error.code, -32601)
  const notification = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'tools/call',
      params: { name: temperature.name, arguments: { value: 25, from: 'C' } },
    }),
  })
  assert.equal(notification.status, 202)
  assert.equal(calls, 0)
})

test('do not forward handler errors or excessive output', async (t) => {
  const failing = {
    name: 'failed',
    description: 'Test error',
    run() {
      throw new Error('internal details')
    },
  }
  const long = { name: 'large', description: 'Test limit', run: () => '字'.repeat(161_000) }
  const url = await serve(t, failing, long)
  const { result } = await rpc(url, 'tools/call', { name: failing.name }, 'tool-error')
  assert.equal(result.isError, true)
  assert.doesNotMatch(JSON.stringify(result), /internal details/)
  assert.equal((await rpc(url, 'tools/call', { name: long.name })).error.code, -32603)
})

test('enforce loopback HTTP contract and bound requests', async (t) => {
  const url = await serve(t, temperature)
  const post = (body, moreHeaders = {}) =>
    fetch(url, { method: 'POST', body, headers: { ...headers, ...moreHeaders } })
  assert.equal((await fetch(url)).status, 405)
  assert.equal((await post('{}', { Origin: 'https://example.org' })).status, 403)
  assert.equal((await post('{}', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post('{}', { 'MCP-Protocol-Version': 'unsupported' })).status, 400)
  assert.equal((await post('x'.repeat(65537))).status, 413)
  assert.equal((await (await post('not-json')).json()).error.code, -32700)
  const status = await new Promise((resolve, reject) => {
    const req = request(url, { method: 'POST', headers: { ...headers, Host: 'example.org' } }, (res) => {
      res.resume()
      resolve(res.statusCode)
    })
    req.on('error', reject)
    req.end('{}')
  })
  assert.equal(status, 403)
})

test('invalid definitions and ports fail before opening the server', async () => {
  await assert.rejects(startReadOnlyMcp([temperature], { port: 'example' }), /TCP port/)
  await assert.rejects(startReadOnlyMcp([temperature, temperature]), /Duplicate/)
  await assert.rejects(
    startReadOnlyMcp([{ ...temperature, input: { nested: { type: 'object' } } }]),
    /Invalid field/,
  )
  await assert.rejects(
    startReadOnlyMcp([{ ...temperature, input: { value: { type: 'integer', enum: ['4'] } } }]),
    /Invalid enum/,
  )
})

test('cancel an asynchronous tool when the client disconnects', { timeout: 3000 }, async (t) => {
  const started = Promise.withResolvers()
  const stopped = Promise.withResolvers()
  const url = await serve(t, {
    name: 'slow',
    description: 'Test cancellation',
    async run(_, signal) {
      signal.addEventListener('abort', () => stopped.resolve(), { once: true })
      started.resolve()
      await stopped.promise
      return 'finished'
    },
  })
  const controller = new AbortController()
  const pending = fetch(url, {
    method: 'POST',
    headers,
    signal: controller.signal,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'slow' } }),
  })
  await started.promise
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await stopped.promise
})
