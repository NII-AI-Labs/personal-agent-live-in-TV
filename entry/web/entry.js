// The fragment pins the device identity. Launch once for a visible entry and
// require a fresh action after cancellation, history traversal or workspace exit.
const panel = document.querySelector('section')
const heading = document.querySelector('#status')
const message = document.querySelector('#message')
const openButton = document.querySelector('#open')
const retry = document.querySelector('#retry')
const cancel = document.querySelector('#cancel')
const directButton = document.querySelector('#direct')
const guide = document.querySelector('#guide')
const dialog = document.querySelector('#instructions')
const copy = document.querySelector('#copy')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const offlineTitle = '当前设备未联网'
const install = document.querySelector('#install')
const notice = document.querySelector('#notice')
const installStatus = document.querySelector('#install-status')
const binding = document.querySelector('#binding')
const link = document.querySelector('#link')
const invalid = document.querySelector('#invalid')
const manage = document.querySelector('#manage')
const bind = document.querySelector('#bind')
const forget = document.querySelector('#forget')
const standalone = matchMedia('(display-mode: standalone)')
const entry = location.origin + '/go/'
const savedKey = 'nii.go.device.v1'
// The 16-byte unpadded public-key fingerprint has only four legal final characters.
const validId = (id) => /^[a-zA-Z0-9_-]{21}[AQgw]$/.test(id)
const rub = document.querySelector('#rub')
const scene = document.querySelector('.scene')
const gesture = document.querySelector('#gesture')
const cue = document.querySelector('#cue')
let stroke
let promptEvent
let installed = false
let run = 0

// Launch diagnostics are opt-in and local. Only timestamps and known phase
// codes are allowed, even when reading old or modified storage for display.
const launchKey = 'nii.go.launch.v1'
const launchCache = 'nii-go-launch-v1'
const launchRecord = '/go/.launch'
const launchLabels = {
  enabled: '已开启诊断',
  boot: '入口脚本启动',
  reload: '入口脚本启动 · 重新加载',
  history: '入口脚本启动 · 历史恢复',
  discarded: '浏览器报告旧页面被丢弃',
  installed: '独立窗口',
  browser: '普通浏览器窗口',
  controlled: '离线服务已接管',
  uncontrolled: '离线服务未接管',
  home: '显示擦灯页',
  hidden: '切到后台',
  visible: '回到前台',
  frozen: '网页冻结',
  thawed: '网页解冻',
  restored: '从页面缓存恢复',
  left: '离开入口页面',
  frame: '入口收到绘制回调',
  wake: '长时间挂起后唤醒',
  refresh: '神灯主动重载入口',
  connect: '开始连接盒子',
  embed: '开始加载内嵌工作台',
  ready: '工作台已就绪',
  legacy: '工作台已就绪 · 不支持探测',
  test: '开始检测工作台',
  alive: '工作台已响应',
  lost: '工作台已失联',
  failed: '工作台报告显示失败',
  external: '转到外部工作台',
  error: '入口显示连接错误',
}
for (const [kind, label] of Object.entries({ doc: '入口页面', css: '样式', js: '脚本' })) {
  for (const [phase, value] of Object.entries({
    start: '收到请求',
    network: '网络返回',
    cache: '读取缓存',
    http: '服务异常',
    fail: '请求失败',
  }))
    launchLabels[kind + '-' + phase] = label + ' · ' + value
}

async function changeLaunchCache(action) {
  return navigator.locks?.request ? navigator.locks.request(launchCache, action) : action()
}
function stopLaunchLog() {
  try {
    localStorage.removeItem(launchKey)
  } catch {}
  void changeLaunchCache(() => caches.delete(launchCache)).catch(() => {})
}
function launchLog() {
  try {
    const raw = localStorage.getItem(launchKey)
    if (!raw) return
    const data = JSON.parse(raw)
    if (Number.isSafeInteger(data.until) && data.until > Date.now() && Array.isArray(data.rows)) return data
    stopLaunchLog()
  } catch {}
}
function trace(code) {
  const log = launchLog()
  if (!log || !Object.hasOwn(launchLabels, code)) return
  log.rows.push([Date.now(), code])
  log.rows = log.rows.slice(-100)
  try {
    localStorage.setItem(launchKey, JSON.stringify(log))
  } catch {}
}
function windowMode() {
  trace(
    installedView() || matchMedia('(display-mode: fullscreen), (display-mode: minimal-ui)').matches
      ? 'installed'
      : 'browser',
  )
  try {
    trace(navigator.serviceWorker?.controller ? 'controlled' : 'uncontrolled')
  } catch {}
}
let drawing = 0
function noteDraw() {
  if (!launchLog() || document.hidden) return
  cancelAnimationFrame(drawing)
  drawing = requestAnimationFrame(() => {
    drawing = requestAnimationFrame(() => {
      if (!document.hidden) trace('frame')
    })
  })
}
if (launchLog()) {
  const navigation = performance.getEntriesByType('navigation')[0]?.type
  trace(navigation === 'reload' ? 'reload' : navigation === 'back_forward' ? 'history' : 'boot')
  if (document.wasDiscarded) trace('discarded')
  windowMode()
  noteDraw()
}
document.addEventListener('visibilitychange', () => {
  trace(document.hidden ? 'hidden' : 'visible')
  if (!document.hidden) noteDraw()
})
document.addEventListener('freeze', () => trace('frozen'))
document.addEventListener('resume', () => trace('thawed'))
window.addEventListener('pagehide', () => trace('left'))
window.addEventListener('pageshow', (event) => {
  if (event.persisted) trace('restored')
})

function savedDevice() {
  try {
    const id = localStorage.getItem(savedKey)
    if (id && validId(id)) return id
  } catch {}
  return ''
}

// Keep just the public fingerprint in the local browser. No address lookup
// during installation and no cookies, per-device manifests or URL parameters.
function remember(id) {
  try {
    if (validId(id)) localStorage.setItem(savedKey, id)
    else if (id === '') localStorage.removeItem(savedKey)
    else return false
    return savedDevice() === id
  } catch {
    return false
  }
}

function installedView() {
  return installed || standalone.matches || navigator.standalone === true
}

function androidDevice() {
  return navigator.userAgentData?.platform === 'Android' || /Android/i.test(navigator.userAgent)
}

function updateActions() {
  const idle = panel.dataset.state === 'idle'
  const hasDevice = idle || !retry.hidden || !directButton.hidden
  guide.hidden = !hasDevice || installedView()
  manage.hidden = !hasDevice || (!installedView() && !savedDevice())
  bind.hidden = hasDevice || panel.dataset.state !== 'error' || validId(location.hash.slice(1))
  rub.hidden = gesture.hidden = !idle
  install.hidden = installedView() || (!promptEvent && typeof navigator.install !== 'function')
  workspace?.syncContext()
}

function inform(el, text = '') {
  el.textContent = text
  el.hidden = !text
}

function show(state, label = '', detail = '', canRetry = false) {
  endStroke()
  if (state === 'idle') trace('home')
  if (state === 'error') trace('error')
  panel.dataset.state = state
  panel.toggleAttribute('data-launch', state === 'loading' || state === 'ready')
  heading.textContent = label
  message.textContent = detail
  heading.parentElement.hidden = state === 'idle'
  openButton.hidden = state !== 'idle'
  if (cancel) cancel.hidden = state !== 'loading' && state !== 'ready'
  retry.hidden = !canRetry
  directButton.hidden = state !== 'external'
  inform(notice)
  updateActions()
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function decode(value, size) {
  if (typeof value !== 'string' || value.length !== Math.ceil((size * 4) / 3)) throw Error('identity')
  const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0))
  if (bytes.length !== size || encode(bytes) !== value) throw Error('identity')
  return bytes
}

function validOrigin(url) {
  if (typeof url !== 'string' || url.length > 261 || !url.startsWith('https://')) return false
  const labels = url.slice(8).split('.')
  if (labels.length < 3 || !/^(cn|top)$/.test(labels.pop()) || labels.pop() !== 'cpolar') return false
  return labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
}

async function readJSON(url, options, timeout) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
    if (!response.ok) {
      if (options.method === 'POST' && response.status === 404) throw Error('offline')
      if (response.status === 429) throw Error('busy')
      throw Error('network')
    }
    // Never buffer a tunnel interstitial or other arbitrary response as a device proof.
    const reader = response.body.getReader()
    const buffer = new Uint8Array(4096)
    let used = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (used + value.length > buffer.length) throw Error('identity')
      buffer.set(value, used)
      used += value.length
    }
    return JSON.parse(new TextDecoder().decode(buffer.subarray(0, used)))
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
}

async function verify(id, record) {
  if (!record || record.id !== id || !validOrigin(record.url)) throw Error('identity')
  const { url, key, expires } = record
  if (!Number.isSafeInteger(expires) || expires <= Date.now()) throw Error('offline')
  const raw = decode(key, 65)
  const hash = await crypto.subtle.digest('SHA-256', raw)
  if (raw[0] !== 4 || encode(new Uint8Array(hash, 0, 16)) !== id) throw Error('identity')
  const publicKey = await crypto.subtle.importKey('raw', raw, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'verify',
  ])
  const nonce = encode(crypto.getRandomValues(new Uint8Array(16)))
  const proof = await readJSON(
    url + '/.well-known/nii-go?nonce=' + nonce,
    { method: 'GET', mode: 'cors' },
    8000,
  )
  const bytes = new TextEncoder().encode(['nii-go-proof-v1', id, nonce, url].join('\n'))
  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    publicKey,
    decode(proof?.sig, 64),
    bytes,
  )
  if (!valid) throw Error('identity')
  if (expires <= Date.now()) throw Error('offline')
  return { url, embed: proof.embed === 1 }
}

const problems = {
  offline: ['盒子暂时离线', '请确认盒子已开机并开启远程访问。如果重置过入口，请从盒子重新复制链接。'],
  identity: ['无法确认设备身份', '为保护访问码，已停止跳转。请在盒子的远程访问设置中核对固定入口。'],
  network: ['暂时无法连接', '请检查网络，稍后重试。如果盒子刚刚重连，请等待新地址生效。'],
  busy: ['访问过于频繁', '请稍后再试。'],
}

// The top-level viewport is the only one that knows the keyboard's visible
// rectangle. Resize the frame itself so the workbench does not have to guess.
function trackViewport(frame) {
  const viewport = window.visualViewport
  const app =
    standalone.matches ||
    matchMedia('(display-mode: fullscreen)').matches ||
    matchMedia('(display-mode: minimal-ui)').matches ||
    navigator.standalone === true
  const androidApp = app && androidDevice()
  const iosApp = app && !androidApp && preferredDevice() === 'ios'
  const mobileApp = androidApp || iosApp
  // Keep native resizes-content. Some shells expose CSS viewport or keyboard
  // metrics without firing either a JS resize or a VirtualKeyboard event.
  const bounds = document.createElement('div')
  bounds.id = 'workspace-bounds'
  bounds.setAttribute('aria-hidden', 'true')
  const inset = bounds.appendChild(document.createElement('div'))
  document.body.append(bounds)
  let keyboard
  try {
    keyboard = navigator.virtualKeyboard
  } catch {} // Access can throw in an embedded or restricted browser.

  let animation, timer, settled, watch
  let editing = false
  let settlingUntil = 0
  let width = innerWidth
  let fullHeight = innerHeight
  function measure() {
    const layout = Math.min(innerHeight, document.documentElement.clientHeight || innerHeight)
    if (layout <= 0 || document.hidden) return
    // Focus can arrive AFTER native resizing. Only use a previous layout
    // to detect native resizing, never as an estimate of keyboard size.
    if (Math.abs(innerWidth - width) > 60) {
      width = innerWidth
      fullHeight = layout
    }
    fullHeight = Math.max(fullHeight, layout)
    const zoomed = viewport && Math.abs(viewport.scale - 1) > 0.02
    const visible = zoomed
      ? layout
      : Math.min(layout, bounds.clientHeight || layout, Math.round(viewport?.height || layout))
    const top = zoomed ? 0 : Math.max(0, Math.min(Math.round(viewport?.offsetTop || 0), layout - visible))

    // Each source describes an edge in the outer window. Intersect them;
    // never subtract a keyboard height from an already shrunken viewport.
    let rect
    try {
      rect = keyboard?.boundingRect
    } catch {}
    if (!rect?.height && inset.offsetHeight) {
      const height = inset.offsetHeight
      const y = inset.offsetTop
      // A height-only inset is usable only with an intact layout. A reported
      // top edge is absolute and works with either native resize policy.
      if (y || (layout === fullHeight && visible === layout))
        rect = { height, width: inset.offsetWidth || innerWidth, y: y || layout - height }
    }
    const docked =
      rect?.height > 0 &&
      rect.width >= innerWidth * 0.65 &&
      rect.y > top &&
      rect.y + rect.height >= layout - 12
    const height = Math.min(visible, docked ? Math.round(rect.y) - top : layout)
    if (height <= 0) return
    const keyboardVisible = docked || layout - height > 110 || (editing && fullHeight - layout > 110)
    if (frame.style.height !== height + 'px') frame.style.height = height + 'px'
    if (frame.style.top !== top + 'px') frame.style.top = top + 'px'
    frame.toggleAttribute('data-keyboard', keyboardVisible)
    if (!editing && (height === layout || performance.now() >= settlingUntil)) stopWatch()
    if (
      !editing &&
      !zoomed &&
      !top &&
      height === layout &&
      scrollY &&
      document.documentElement.hasAttribute('data-workspace')
    )
      window.scrollTo(0, 0)
  }
  function queue() {
    if (!animation)
      animation = requestAnimationFrame(() => {
        animation = 0
        measure()
      })
  }
  function update() {
    queue()
    clearTimeout(timer)
    timer = setTimeout(queue, 350)
  }
  // Focus is a reason to sample, never proof the keyboard is visible. Android
  // Back and iOS dismissal can leave the editor focused and omit the last
  // resize. WebKit can also publish the restored geometry well after blur.
  // End that last check as soon as the full layout is visible again.
  function stopWatch() {
    clearInterval(watch)
    watch = undefined
  }
  function refresh(active) {
    if (typeof active === 'boolean') {
      if (editing && !active) settlingUntil = performance.now() + 3000
      editing = active
    }
    if (document.hidden) stopWatch()
    else if (mobileApp && !watch && (editing || performance.now() < settlingUntil))
      watch = setInterval(queue, 300)
    update()
    clearTimeout(settled)
    settled = setTimeout(queue, 750)
  }
  function resume() {
    // A frame requested before Android froze the window may never arrive.
    cancelAnimationFrame(animation)
    animation = 0
    if (!document.hidden) measure()
    refresh()
  }
  const events = [
    [viewport, 'resize'],
    [viewport, 'scroll'],
    [window, 'resize'],
    [window, 'scroll'],
    [keyboard, 'geometrychange'],
  ]
  for (const [target, type] of events) target?.addEventListener?.(type, update)
  window.addEventListener('orientationchange', resume)
  window.addEventListener('pageshow', resume)
  document.addEventListener('visibilitychange', resume)
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null
  for (const target of [document.documentElement, bounds, inset]) observer?.observe(target)
  measure()
  return {
    refresh,
    resume,
    androidApp,
    iosApp,
    stop() {
      for (const [target, type] of events) target?.removeEventListener?.(type, update)
      window.removeEventListener('orientationchange', resume)
      window.removeEventListener('pageshow', resume)
      document.removeEventListener('visibilitychange', resume)
      observer?.disconnect()
      bounds.remove()
      cancelAnimationFrame(animation)
      stopWatch()
      clearTimeout(timer)
      clearTimeout(settled)
    },
  }
}

let workspace
function closeWorkspace() {
  if (!workspace) return
  workspace.stop()
  workspace = undefined
  document.documentElement.removeAttribute('data-workspace')
}

function lookup(id) {
  return readJSON(
    '/go/api/resolve',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) },
    6000,
  )
}

function embedWorkspace(id, url, current, restored = false, revealAt = 0) {
  closeWorkspace()
  trace('embed')
  const frame = document.createElement('iframe')
  frame.title = '阿拉丁神灯工作台'
  frame.id = 'workspace'
  frame.referrerPolicy = 'no-referrer'
  frame.sandbox =
    'allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox allow-modals'
  frame.allow =
    "clipboard-read 'src'; clipboard-write 'src'; microphone 'src'; camera 'src'; fullscreen 'src'"
  frame.src = url + '/?nii=1'
  const viewport = trackViewport(frame)
  const hint = document.createElement('div')
  hint.id = 'resume-status'
  hint.setAttribute('role', 'status')
  hint.textContent = '正在唤醒工作台…'
  let timer, probe, checking, reveal
  let checkedAt = 0
  let blurredAt = 0
  let visible = false
  let opened = false
  let supportsProbe = false
  let failed = false
  // Limit automatic recovery to one replacement while the new page starts.
  // A persistent render error must leave a working Retry button.
  const retryAfter = restored ? Date.now() + 30000 : 0
  const active = () => current() && workspace?.frame === frame

  function clearProbe() {
    clearTimeout(timer)
    probe = undefined
    hint.remove()
  }
  function pause() {
    clearProbe()
    if (checking) checkedAt = 0
    checking = undefined
  }
  function stopped(problem) {
    if (!active()) return
    closeWorkspace()
    const reason = Object.hasOwn(problems, problem)
      ? problems[problem]
      : ['工作台未能恢复', '请检查网络和盒子状态，然后重新连接。']
    show('error', ...reason, true)
  }
  function fallback() {
    if (!active() || document.hidden) return
    if (opened) return repair()
    if (restored) return stopped()
    closeWorkspace()
    if (!installedView()) {
      // A browser tab is the user's installation surface. Keep it on the
      // fixed origin until they explicitly choose the external workbench.
      show('external', '此浏览器无法内嵌工作台', '可以先把神灯安装到桌面，或直接打开临时地址。')
      return
    }
    // Never navigate to a cached tunnel if the frame was slow or incompatible.
    void openWorkspace(true)
  }
  function waiting() {
    pause()
    clearTimeout(reveal)
    reveal = undefined
    visible = false
    failed = false
    document.documentElement.removeAttribute('data-workspace')
    if (!document.hidden) timer = setTimeout(fallback, 15000)
  }
  // Address validation and view health are independent. A functioning frame
  // keeps its drafts during a transient network failure. A lost frame needs
  // a fresh, verified navigation even if the tunnel address has not changed.
  async function recover() {
    if (!active() || document.hidden || checking) return
    if (!failed && (!visible || navigator.onLine === false || Date.now() - checkedAt < 12000)) return
    if (failed && (Date.now() < retryAfter || navigator.onLine === false)) return stopped()
    const attempt = {}
    checking = attempt
    const valid = () => active() && checking === attempt && !document.hidden
    checkedAt = Date.now()
    try {
      const record = await lookup(id)
      if (!valid()) return
      const next = await verify(id, record)
      if (!valid() || (!failed && next.url === url)) return
      if (!next.embed) return failed ? stopped() : fallback()
      show('ready', '正在重新连接', '已确认盒子身份，正在打开工作台…')
      embedWorkspace(id, next.url, current, true)
    } catch (error) {
      if (valid() && (failed || error.message === 'identity')) stopped(error.message)
    } finally {
      if (checking === attempt) checking = undefined
    }
  }
  function repair() {
    if (!active() || failed) return
    pause()
    clearTimeout(reveal)
    reveal = undefined
    failed = true
    visible = false
    document.documentElement.removeAttribute('data-workspace')
    show('ready', '正在恢复工作台', '正在重新核对盒子身份…')
    void recover()
  }
  function resume(longSleep = false) {
    if (!active()) return
    if (document.hidden) return pause()
    blurredAt = 0
    if (failed) {
      void recover()
      return
    }
    if (!visible && reveal !== undefined) return
    if (!visible) return waiting()
    if (probe) return
    // Earlier boxes cannot reply. Never evict a healthy older page for that.
    if (!supportsProbe) {
      if (Date.now() - checkedAt > 60000) void recover()
      return
    }
    const nonce = encode(crypto.getRandomValues(new Uint8Array(16)))
    probe = nonce
    function ping(retry) {
      if (!active() || probe !== nonce) return
      if (document.hidden) return pause()
      // Keep the frame visible and paintable while waiting for a slow reply.
      if (retry || longSleep === true) document.body.append(hint)
      if (!retry) trace('test')
      frame.contentWindow?.postMessage({ type: 'nii:probe', nonce }, url)
      timer = setTimeout(
        () => {
          if (probe !== nonce) return
          if (document.hidden) return pause()
          if (retry) {
            trace('lost')
            repair()
          } else ping(true)
        },
        retry ? 2100 : 1400,
      )
    }
    ping(false)
  }
  function syncContext() {
    if (visible && active())
      frame.contentWindow?.postMessage(
        {
          type: 'nii:context',
          canInstall: !installedView(),
          androidApp: viewport.androidApp,
          ...(viewport.iosApp && { iosApp: true }),
        },
        url,
      )
  }
  function revealWorkspace() {
    reveal = undefined
    if (!active() || failed) return
    visible = true
    document.documentElement.setAttribute('data-workspace', '')
    syncContext()
    viewport.refresh()
  }
  function receive(event) {
    if (!active() || event.origin !== url || event.source !== frame.contentWindow) return
    switch (event.data?.type) {
      case 'nii:ready':
        pause()
        opened = true
        supportsProbe = event.data.recovery === 1
        trace(supportsProbe ? 'ready' : 'legacy')
        failed = false
        // The frame can load during the first polish. Delay only its reveal,
        // never the device lookup, proof or iframe request.
        clearTimeout(reveal)
        if (revealAt > performance.now()) reveal = setTimeout(revealWorkspace, revealAt - performance.now())
        else revealWorkspace()
        break
      case 'nii:alive':
        if (probe && event.data.nonce === probe) {
          trace('alive')
          clearProbe()
          viewport.refresh()
          if (Date.now() - checkedAt > 60000) void recover()
        }
        break
      case 'nii:failed':
        trace('failed')
        repair()
        break
      case 'nii:viewport':
        if (visible) viewport.refresh(event.data.editing)
        break
      case 'nii:install':
        if (visible && !installedView()) showInstallGuide()
        break
      case 'nii:loading':
        viewport.refresh(false)
        waiting()
        break
      case 'nii:unsupported':
        fallback()
        break
      case 'nii:disconnected':
        void recover()
        break
      case 'nii:exit':
        reset()
        break
    }
  }
  function blur() {
    blurredAt = Date.now()
  }
  function focus() {
    // A focus change also happens during normal iframe and dialog interaction.
    // Only use it as a fallback for a long absence with no visibility event.
    const since = blurredAt
    blurredAt = 0
    if (supportsProbe && visible && !document.hidden && since && Date.now() - since > 60000) resume()
  }
  workspace = {
    frame,
    syncContext,
    wake() {
      pause()
      viewport.resume()
      resume(true)
    },
    stop() {
      pause()
      clearTimeout(reveal)
      viewport.stop()
      window.removeEventListener('message', receive)
      window.removeEventListener('online', recover)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
      document.removeEventListener('freeze', pause)
      document.removeEventListener('resume', resume)
      document.removeEventListener('visibilitychange', resume)
      frame.remove()
    },
  }
  window.addEventListener('message', receive)
  window.addEventListener('online', recover)
  window.addEventListener('blur', blur)
  window.addEventListener('focus', focus)
  document.addEventListener('freeze', pause)
  document.addEventListener('resume', resume)
  document.addEventListener('visibilitychange', resume)
  waiting()
  document.body.append(frame)
}

function reset() {
  run++
  closeWorkspace()
  if (dialog.open) dialog.close()
  if (binding.open) binding.close()
  // A malformed or unexpected deep link must never silently select another box.
  if (location.href === entry) {
    const saved = savedDevice()
    if (saved) history.replaceState(null, '', '#' + saved)
  }
  if (!validId(location.hash.slice(1))) {
    show(
      'error',
      location.hash ? '固定入口不完整' : '连接你的盒子',
      '请粘贴盒子的 NII 固定入口。也可以用手机扫描「设置 → 远程访问」里的固定入口二维码。',
    )
    return
  }
  if (!window.crypto?.subtle || !window.fetch || !window.AbortController || !window.ReadableStream) {
    show('error', '浏览器无法验证设备', '请使用最新版 Safari、Chrome 或 Edge 打开固定入口的完整链接。')
    return
  }
  show('idle')
}

async function connect(event) {
  if (event.currentTarget.hidden || dialog.open || binding.open || workspace) return
  await openWorkspace(false)
}

async function openWorkspace(direct) {
  if (!validId(location.hash.slice(1))) return reset()
  if (navigator.onLine === false) {
    show('error', offlineTitle, '联网后请重新连接，神灯会查找盒子的最新地址。', true)
    return
  }
  trace('connect')
  const ticket = ++run
  const id = location.hash.slice(1)
  const current = () => ticket === run && location.hash.slice(1) === id
  show('loading', '正在点亮神灯', '正在查找你的盒子…')
  const revealAt = reduced.matches || direct ? 0 : performance.now() + 720
  // A tunnel can rotate between resolution and proof. Re-resolve once, then wait for a user retry.
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!current()) return
    try {
      const record = await lookup(id)
      if (!current()) return
      show('loading', '正在点亮神灯', '正在核对设备身份…')
      const { url, embed } = await verify(id, record)
      if (!current()) return
      show('ready', '神灯已点亮', '正在打开工作台…')
      if (installedView() && !savedDevice()) remember(id)
      if (!direct && embed) {
        embedWorkspace(id, url, current, false, revealAt)
        return
      }
      const remaining = revealAt - performance.now()
      if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining))
      if (!current()) return
      if (record.expires <= Date.now()) throw Error('offline')
      // Keep this fixed entry in browser history so Back returns to the idle lamp.
      trace('external')
      history.replaceState({ ...history.state, lampExternal: true }, '')
      location.assign(url + '/')
      // Standalone browsers can open an out-of-scope address in a separate
      // window without ever firing pagehide/pageshow on the lamp.
      setTimeout(() => {
        if (current() && panel.dataset.state === 'ready') reset()
      }, 5000)
      return
    } catch (error) {
      if (!current()) return
      const problem = error.message
      if (!attempt && problem !== 'busy') {
        show('loading', '正在重新连接', '远程地址可能已更换，正在重新查找。')
        await new Promise((resolve) => setTimeout(resolve, 1500))
        continue
      }
      const [heading, detail] = Object.hasOwn(problems, problem) ? problems[problem] : problems.network
      show('error', heading, detail, true)
      return
    }
  }
}

function preferredDevice() {
  if (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
    return 'ios'
  return /Android/.test(navigator.userAgent) ? 'android' : 'desktop'
}

// A standalone Android window can resume an old document without reloading
// /go/ and without a paired visibilitychange. This guard also covers the
// lamp before a workbench exists. Never refresh an open editor or dialog.
function watchLampResume() {
  if (!installedView() || !androidDevice()) return
  const longSleep = 60_000
  let last = Date.now()
  let left = document.hidden ? last : undefined
  let reloading = false
  function suspend() {
    left ??= Date.now()
  }
  function check() {
    if (document.hidden) return suspend()
    const now = Date.now()
    const elapsed = now - (left ?? last)
    last = now
    left = undefined
    if (elapsed < longSleep || reloading || binding.open || dialog.open) return

    trace('wake')
    if (workspace) {
      workspace.wake()
      return
    }
    // The idle screen may be a deliberate exit from the workbench. A healthy
    // document must stay there. If the page lost its layout, repair it once.
    if (panel.dataset.state === 'idle') {
      if (getComputedStyle(document.body).visibility === 'visible' && panel.getClientRects().length) return
      if (navigator.onLine === false && !navigator.serviceWorker?.controller) return
      if (history.state?.lampRepair) return
      history.replaceState({ ...history.state, lampRepair: true }, '')
      reloading = true
      show('ready', '正在唤醒神灯', '正在重新打开入口…')
      trace('refresh')
      location.reload()
    } else if (['ready', 'loading'].includes(panel.dataset.state)) {
      reset()
    }
  }
  document.addEventListener('freeze', suspend)
  document.addEventListener('resume', check)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      last = Date.now()
      left = undefined
    } else check()
  })
  // Only compare wall-clock times. No heartbeat requests, including when hidden.
  setInterval(check, 5000)
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  promptEvent = event
  updateActions()
})
window.addEventListener('appinstalled', () => {
  installed = true
  promptEvent = undefined
  const id = location.hash.slice(1)
  if (!document.hidden && validId(id) && !savedDevice()) remember(id)
  if (dialog.open) dialog.close()
  updateActions()
  inform(notice, savedDevice() === id ? '已安装，可从桌面打开神灯' : '已安装，首次打开时请核对固定入口')
})
standalone.addEventListener?.('change', updateActions)

install.addEventListener('click', async () => {
  const request = promptEvent
  if (install.hidden || !dialog.open) return
  promptEvent = undefined
  const id = location.hash.slice(1)
  const ticket = run
  install.hidden = true
  try {
    if (request) {
      const choice = (await request.prompt()) || (await request.userChoice)
      if (choice?.outcome !== 'accepted') return
    } else {
      await navigator.install()
      installed = true
    }
    if (ticket !== run || location.hash !== '#' + id) return
    const saved = remember(id)
    updateActions()
    dialog.close()
    inform(notice, saved ? '已确认安装，请从桌面打开神灯' : '请保留固定入口，首次打开时粘贴')
  } catch (error) {
    if (error.name !== 'AbortError') inform(installStatus, '请按下方步骤从浏览器菜单安装。')
  }
})

function showInstallGuide() {
  if (installedView() || dialog.open || binding.open) return
  updateActions()
  copy.textContent = '复制固定入口'
  inform(installStatus)
  for (const item of dialog.querySelectorAll('details')) item.open = item.id === preferredDevice()
  dialog.showModal()
  dialog.scrollTop = 0
}
guide.addEventListener('click', showInstallGuide)
directButton.addEventListener('click', () => {
  if (!directButton.hidden && !dialog.open && !binding.open && !workspace) void openWorkspace(true)
})
for (const modal of [dialog, binding]) {
  modal.querySelector('.close').addEventListener('click', () => modal.close())
  modal.addEventListener('click', (event) => {
    if (event.target !== modal) return
    const box = modal.getBoundingClientRect()
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      modal.close()
  })
}
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(entry + location.hash)
    copy.textContent = '已复制固定入口'
  } catch {
    copy.textContent = '请在地址栏复制完整链接'
  }
})

// The dialog is optional so a network/cache mix of old HTML and new JS
// can still open the lamp. Never include the binding in the report.
function installLaunchTools() {
  const tools = document.querySelector('#launch-tools')
  if (!tools) return
  const form = document.querySelector('#binding-form')
  const title = document.querySelector('#binding-title')
  const panel = document.querySelector('#launch-panel')
  const state = document.querySelector('#launch-state')
  const report = document.querySelector('#launch-report')
  const toggle = document.querySelector('#launch-toggle')
  const copyLog = document.querySelector('#launch-copy')
  const back = document.querySelector('#launch-back')
  let oldTitle
  let version = 0
  const stamp = (time) => new Date(time).toTimeString().slice(0, 8)
  async function render() {
    const ticket = ++version
    const log = launchLog()
    toggle.textContent = log ? '停止并清除' : '开启启动诊断'
    report.hidden = copyLog.hidden = !log
    report.textContent = ''
    state.textContent = log
      ? '已开启，' +
        new Date(log.until).toLocaleString('zh-CN', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }) +
        ' 自动停止'
      : '诊断已关闭'
    if (!log) return
    function display(rows) {
      report.textContent = rows
        .filter(
          (row) =>
            Array.isArray(row) &&
            Number.isSafeInteger(row[0]) &&
            typeof row[1] === 'string' &&
            Object.hasOwn(launchLabels, row[1]),
        )
        .sort((a, b) => a[0] - b[0])
        .slice(-120)
        .map(([time, code]) => stamp(time) + '  ' + launchLabels[code])
        .join('\n')
      report.scrollTop = report.scrollHeight
    }
    display(log.rows)
    try {
      const record = await caches.match(launchRecord, { cacheName: launchCache })
      const worker = await record?.json()
      if (ticket === version && worker?.until === log.until && Array.isArray(worker.rows))
        display([...log.rows, ...worker.rows])
    } catch {}
  }
  tools.hidden = false
  tools.addEventListener('click', () => {
    oldTitle = title.textContent
    title.textContent = '启动诊断'
    form.hidden = true
    panel.hidden = false
    binding.scrollTop = 0
    void render()
    back.focus({ preventScroll: true })
  })
  function close() {
    if (panel.hidden) return
    version++
    title.textContent = oldTitle
    panel.hidden = true
    form.hidden = false
    report.textContent = ''
  }
  back.addEventListener('click', () => {
    close()
    tools.focus()
  })
  binding.addEventListener('close', close)
  toggle.addEventListener('click', async () => {
    if (!report.hidden || launchLog()) {
      stopLaunchLog()
      void render()
      return
    }
    const until = Date.now() + 86400000
    const raw = JSON.stringify({ until, rows: [] })
    try {
      localStorage.setItem(launchKey, raw)
    } catch {
      state.textContent = '浏览器不允许本机存储，无法开启。'
      return
    }
    trace('enabled')
    windowMode()
    void render()
    try {
      await changeLaunchCache(async () => {
        if (launchLog()?.until !== until) return
        const cache = await caches.open(launchCache)
        if (launchLog()?.until === until) await cache.put(launchRecord, new Response(raw))
      })
    } catch {
      if (launchLog()?.until === until) state.textContent = '已开启，仅记录网页内的阶段。'
    }
  })
  copyLog.addEventListener('click', async () => {
    if (!launchLog()) return render()
    try {
      await navigator.clipboard.writeText(report.textContent)
      state.textContent = '已复制启动记录'
    } catch {
      state.textContent = '请长按记录，手动复制。'
    }
  })
}
installLaunchTools()

link.placeholder = entry + '#…'
function editBinding() {
  const current = validId(location.hash.slice(1)) ? entry + location.hash : ''
  document.querySelector('#binding-title').textContent = current ? '管理固定入口' : '连接我的神灯'
  link.value = current
  forget.hidden = !savedDevice()
  inform(invalid)
  binding.showModal()
  if (!current) link.focus()
}
bind.addEventListener('click', editBinding)
manage.addEventListener('click', editBinding)
binding.addEventListener('close', () => {
  link.value = ''
})
document.querySelector('#save').addEventListener('click', () => {
  const value = link.value.trim()
  const id = value.slice(entry.length + 1)
  if (!value.startsWith(entry + '#') || !validId(id)) {
    inform(invalid, '请粘贴完整的 NII 固定入口，包括 # 后面的设备标识。')
    return
  }
  const changed = location.hash !== '#' + id
  const saved = remember(id)
  history.replaceState(null, '', entry + '#' + id)
  reset()
  if (changed && panel.dataset.state === 'idle') launchWhenVisible()
  if (!saved) inform(notice, '当前浏览器无法保存入口，本次仍可连接。')
})
forget.addEventListener('click', () => {
  if (!remember('')) return inform(invalid, '未能清除，请在浏览器设置中清除本站数据。')
  stopLaunchLog()
  history.replaceState(null, '', entry)
  reset()
})

// Count one deliberate horizontal pass and its return. The high-water mark
// makes jitter, taps and moving in only one direction insufficient.
function endStroke() {
  if (!stroke) return
  const { pointerId } = stroke
  stroke = undefined
  if (rub.hasPointerCapture(pointerId)) rub.releasePointerCapture(pointerId)
  scene.removeAttribute('data-polish')
  scene.style.removeProperty('--shine-x')
  scene.style.removeProperty('--shine-y')
  cue.textContent = '左右轻擦灯身'
}
rub.addEventListener('pointerdown', (event) => {
  if (stroke || !event.isPrimary || event.button !== 0 || rub.hidden) return
  const area = scene.getBoundingClientRect()
  rub.setPointerCapture(event.pointerId)
  stroke = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    area,
    distance: Math.max(24, Math.min(50, area.width * 0.12)),
    direction: 0,
    farthest: 0,
  }
})
rub.addEventListener('pointermove', (event) => {
  if (!stroke || stroke.pointerId !== event.pointerId) return
  const { area, x, y, distance } = stroke
  const dx = event.clientX - x
  const dy = Math.abs(event.clientY - y)
  if (dy > area.height * 0.35 || (!stroke.direction && dy > 12 && dy > Math.abs(dx))) return endStroke()
  if (event.clientX < area.left || event.clientX > area.right) return endStroke()
  if (!stroke.direction && Math.abs(dx) < 5) return
  scene.style.setProperty('--shine-x', ((event.clientX - area.left) / area.width) * 100 + '%')
  scene.style.setProperty('--shine-y', ((event.clientY - area.top) / area.height) * 100 + '%')
  if (!stroke.direction && Math.abs(dx) >= distance) {
    stroke.direction = Math.sign(dx)
    cue.textContent = '往回擦一下'
  }
  scene.dataset.polish = stroke.direction ? 'return' : 'start'
  if (!stroke.direction) return
  const position = dx * stroke.direction
  stroke.farthest = Math.max(stroke.farthest, position)
  if (stroke.farthest - position >= distance * 0.8) {
    endStroke()
    // Same one-shot path as the button, including signature and expiry checks.
    openButton.click()
  }
})
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  rub.addEventListener(type, (event) => {
    if (stroke?.pointerId === event.pointerId) endStroke()
  })
}
window.addEventListener(
  'pointerdown',
  (event) => {
    if (stroke && !event.isPrimary) endStroke()
  },
  true,
)
window.addEventListener('blur', endStroke)
cancel?.addEventListener('click', () => {
  if (!cancel.hidden && !document.documentElement.hasAttribute('data-workspace')) reset()
})
openButton.addEventListener('click', connect)
retry.addEventListener('click', connect)
window.addEventListener('hashchange', reset)
window.addEventListener('pagehide', () => {
  run++
  closeWorkspace()
  endStroke()
})
window.addEventListener('pageshow', (event) => {
  if (event.persisted) reset()
})
window.addEventListener('online', () => {
  if (!retry.hidden && heading.textContent === offlineTitle && !dialog.open && !binding.open)
    launchWhenVisible()
})
function startEntry() {
  reset()
  if (history.state?.lampRepair) {
    const { lampRepair, ...rest } = history.state
    history.replaceState(rest, '')
    return
  }
  const navigation = performance.getEntriesByType('navigation')[0]?.type
  if (
    panel.dataset.state !== 'idle' ||
    navigation === 'back_forward' ||
    (!navigation && history.state?.lampExternal)
  )
    return

  launchWhenVisible()
}
function launchWhenVisible() {
  const ticket = run
  const id = location.hash
  function launch() {
    if (document.hidden || document.prerendering) return
    document.removeEventListener('visibilitychange', launch)
    document.removeEventListener('prerenderingchange', launch)
    if (ticket === run && location.hash === id && !binding.open && !dialog.open) void openWorkspace(false)
  }
  document.addEventListener('visibilitychange', launch)
  document.addEventListener('prerenderingchange', launch)
  launch()
}
watchLampResume()
startEntry()
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/go/sw.js', { scope: '/go/', updateViaCache: 'none' }).catch(() => {
    // Installation and online access still work when offline storage is blocked.
  })
}
