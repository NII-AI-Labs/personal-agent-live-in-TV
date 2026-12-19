// This worker belongs to the lamp only. Never handle discovery, proofs, tunnel
// navigation, workbench data or requests belonging to the rest of the site.
const prefix = 'nii-lamp-shell-'
const cacheName = prefix + '10'
const startup = { '/go/': 'doc', '/go/entry.css': 'css', '/go/entry.js': 'js' }
const shell = [
  ...Object.keys(startup),
  '/go/app.webmanifest',
  '/go/mark.svg',
  '/go/horizon.svg',
  '/go/lamp.svg',
  '/go/lamp.png',
  '/go/lamp-512.png',
  '/go/lamp-maskable.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          shell.map((url) => new Request(url, { cache: 'reload', credentials: 'omit', redirect: 'error' })),
        ),
      ),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

// Only an explicit opt-in in the lamp can create this cache. Serialize the
// parallel CSS/JS writes and share the lock with the lamp's stop operation.
const launchCache = 'nii-go-launch-v1'
const launchKey = '/go/.launch'
let writes = Promise.resolve()
function traceLaunch(event, kind, result) {
  let session
  function mark(stage) {
    const at = Date.now()
    async function write() {
      if (stage !== 'start' && !session) return
      if (!(await caches.has(launchCache))) return
      const cache = await caches.open(launchCache)
      const marker = await cache.match(launchKey)
      if (!marker) return
      const { until, rows } = await marker.json()
      if (
        !Number.isSafeInteger(until) ||
        until <= Date.now() ||
        until > at + 86400000 ||
        !Array.isArray(rows)
      )
        return
      if (stage === 'start') session = until
      if (session !== until) return
      rows.push([at, kind + '-' + stage])
      await cache.put(launchKey, new Response(JSON.stringify({ until, rows: rows.slice(-60) })))
    }
    writes = writes
      .then(() => (navigator.locks ? navigator.locks.request(launchCache, write) : write()))
      .catch(() => {})
    return writes
  }
  mark('start')
  event.waitUntil(
    result.then(
      ({ response, cached }) => mark(cached ? 'cache' : response.ok ? 'network' : 'http'),
      () => mark('fail'),
    ),
  )
}

// A resumed phone can have a connection that neither fails nor delivers a
// complete response. Bound the two sequential waits (HTML and its dependent
// assets) on a real launch. Preserve the URL, CSP and headers of the winner.
async function startupResponse(request, path) {
  const controller = new AbortController()
  const network = fetch(request, { signal: controller.signal }).then(async (response) => {
    if (response.ok) await response.clone().arrayBuffer()
    return response
  })
  let timer
  const backup = new Promise((resolve) => {
    const launching =
      request.mode === 'navigate' || ['style', 'script', 'image'].includes(request.destination)
    timer = setTimeout(resolve, launching ? 350 : 1800)
  })
    .then(() => caches.match(path, { cacheName }))
    .then(
      (cached) => ({ cached }),
      () => ({}),
    )
  try {
    const { response, cached } = await Promise.race([network.then((response) => ({ response })), backup])
    if (response) return { response }
    if (!cached) return { response: await network }
    controller.abort()
    return { response: cached, cached: true }
  } finally {
    clearTimeout(timer)
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.search || !shell.includes(url.pathname)) return
  // Prefer the current deployment. A missing link or HTTP error must not
  // silently revive a retired version.
  const kind = startup[url.pathname]
  const network =
    kind || url.pathname === '/go/lamp.svg'
      ? startupResponse(request, url.pathname)
      : fetch(request).then((response) => ({ response }))
  const result = network.catch(async (error) => {
    const response = await caches.match(url.pathname, { cacheName })
    if (response) return { response, cached: true }
    throw error
  })
  event.respondWith(result.then(({ response }) => response))
  if (kind && (kind !== 'doc' || request.mode === 'navigate')) traceLaunch(event, kind, result)
})
