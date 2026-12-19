import QRCode from 'qrcode'

const $ = id => document.getElementById(id)
const show = (id, value = true) => { $(id).hidden = !value }
const text = (id, value) => { $(id).textContent = value }
let noticeTimer, pollTimer, scanTimer, net, unlocked = false, first = true, lastSaved
let hotspotName, viaHotspot = location.hostname === '192.168.4.1'
let renaming = false, pendingName, lastLinks, lastRemote, refreshId = 0
let networks = []
function notify(message) {
  clearTimeout(noticeTimer)
  text('notice', message)
  show('notice')
  noticeTimer = setTimeout(() => show('notice', false), 5200)
}
function lock() {
  unlocked = false
  clearTimeout(pollTimer)
  clearTimeout(scanTimer)
  show('lock', false)
  show('home', false)
  show('welcome')
  for (const id of ['unlock', 'join', 'rename']) $(id).reset()
  for (const button of document.querySelectorAll('[data-show]')) {
    $(button.dataset.show).type = 'password'
    button.textContent = '显示'
  }
  first = true
  $('hotspot').open = false
  pendingName = ''
  show('renameStatus', false)
  ++refreshId
  renderRemote(null)
  show('workspace', false)
  $('workspace-links').replaceChildren()
  lastSaved = undefined
  lastLinks = ''
  $('setup').open = false
  $('known').open = false
  networks = []
  $('nearby').replaceChildren(new Option('正在扫描…', ''), new Option('手动输入网络名称', 'manual'))
  fields()
}
async function api(action, body = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), action === 'hotspot' ? 31000 : 13000)
  try {
    const r = await fetch('/api/' + action, {
      method: 'POST', headers: {'Content-Type':'application/json', 'X-Nuwa-Box':'1'},
      body: JSON.stringify(body), signal: controller.signal
    })
    if (r.status === 401) lock()
    const data = await r.json()
    if (!r.ok || data.error) {
      const error = new Error(data.error || '操作失败')
      error.interrupted = r.status >= 500
      throw error
    }
    return data
  } catch (e) {
    if (e instanceof TypeError || e.name === 'AbortError' || e instanceof SyntaxError) {
      const error = new Error('暂时连不上盒子，请检查手机连接的网络后重试')
      error.interrupted = true
      throw error
    }
    throw e
  } finally { clearTimeout(timer) }
}
function bind(id, fn) {
  const el = $(id)
  const form = el.tagName === 'FORM'
  const button = form ? el.querySelector('[type="submit"]') : el
  el.addEventListener(form ? 'submit' : 'click', async event => {
    event.preventDefault()
    if (button.disabled) return
    const label = button.textContent
    button.disabled = true
    button.textContent = '请稍候…'
    try { await fn() } catch (err) { notify(err.message) }
    finally {
      button.disabled = id === 'join' && net?.result === 'connecting'
      button.textContent = label
    }
  })
}
for (const button of document.querySelectorAll('[data-show]')) {
  button.onclick = () => {
    const field = $(button.dataset.show)
    field.type = field.type === 'password' ? 'text' : 'password'
    button.textContent = field.type === 'password' ? '显示' : '隐藏'
  }
}
function badge(id, ok, label) {
  $(id).classList.toggle('good', ok)
  text(id, label)
}
function renderSaved(list) {
  if (JSON.stringify(list) === lastSaved) return
  lastSaved = JSON.stringify(list)
  show('known', list.length > 0)
  $('saved').replaceChildren()
  for (const entry of list) {
    const div = document.createElement('div')
    div.className = 'row'
    const name = document.createElement('span')
    name.textContent = entry.ssid + (entry.compat ? ' · 2.4 GHz' : '') + (entry.auto ? ' · 自动连接' : '')
    const button = document.createElement('button')
    button.className = 'link'
    button.textContent = '忘记'
    button.onclick = async () => {
      if (!confirm('忘记「' + entry.ssid + '」？如果正在使用它，连接会中断。')) return
      try { await api('forget', {id: entry.id}); await refresh() }
      catch (err) { notify(err.message) }
    }
    div.append(name, button)
    $('saved').append(div)
  }
}
async function copyAddress(url, button) {
  try {
    await navigator.clipboard.writeText(url)
  } catch {
    // Some phones disable the Clipboard API for a self-signed certificate.
    const field = document.createElement('textarea')
    field.className = 'copy-source'
    field.value = url
    field.readOnly = true
    document.body.append(field)
    try {
      field.select()
      field.setSelectionRange(0, url.length)
      if (!document.execCommand('copy')) throw new Error()
    } catch {
      return notify('请长按工作台地址复制')
    } finally {
      field.remove()
      button.focus({preventScroll: true})
    }
  }
  button.textContent = '已复制'
  setTimeout(() => { button.textContent = '复制地址' }, 2400)
}

function addressCard([label, url, note]) {
  const row = document.createElement('div')
  row.className = 'workspace-address'
  const details = document.createElement('div')
  const title = document.createElement('strong')
  title.textContent = label
  const link = document.createElement('a')
  link.href = url
  link.rel = 'noreferrer noopener'
  link.textContent = url
  const copy = document.createElement('button')
  copy.className = 'link'
  copy.type = 'button'
  copy.textContent = '复制地址'
  copy.onclick = () => copyAddress(url, copy)
  details.append(title)
  if (note) {
    const tag = document.createElement('span')
    tag.className = 'address-note'
    tag.textContent = note
    details.append(tag)
  }
  details.append(link, copy)
  const code = document.createElement('canvas')
  code.setAttribute('role', 'img')
  code.setAttribute('aria-label', label + ' 工作台地址二维码')
  QRCode.toCanvas(code, url, { width: note ? 256 : 132, margin: 4 }).catch(() => { code.hidden = true })
  row.append(details, code)
  return row
}

// Use only the current, authenticated snapshot. The fixed link is useful even
// while the tunnel is reconnecting. A previous temporary address is never reused.
function portalAddress(value, fixed) {
  if (typeof value !== 'string' || !value.startsWith('https://')) return
  try {
    const url = new URL(value)
    if (url.username || url.password || url.search) return
    if (fixed) {
      if (/^#[a-zA-Z0-9_-]{21}[AQgw]$/.test(url.hash) && value === url.origin + '/go/' + url.hash) return value
    } else if (value === url.origin || value === url.origin + '/') return value
  } catch {}
}

function renderRemote(remote) {
  const state = remote?.state
  const known = ['disabled', 'connecting', 'online', 'error'].includes(state)
  const entry = remote?.entry
  const fixed = known && ['waiting','syncing','online','error'].includes(entry?.state)
    ? portalAddress(entry.url, true) : undefined
  const direct = state === 'online' && portalAddress(remote.url, false)
  const links = []
  if (fixed) {
    const note = !direct ? '可先收藏' : entry.state === 'online' ? '推荐收藏'
      : entry.state === 'error' ? '同步失败' : '同步中'
    links.push(['NII 固定入口', fixed, note])
  }
  if (direct) links.push(['cpolar 地址', direct, '可能变化'])
  const key = JSON.stringify(links)
  if (key !== lastRemote) {
    $('remote-links').replaceChildren(...links.map(addressCard))
    lastRemote = key
  }
  show('remote', known)
  show('remote-guide', Boolean(viaHotspot && links.length))
  if (!known) return
  const badgeText = direct ? '已连接' : state === 'disabled' ? '已关闭'
    : state === 'error' ? '连接失败' : '连接中'
  badge('remote-badge', Boolean(direct), badgeText)
  let hint
  if (state === 'disabled') hint = '在局域网工作台的「设置 → 远程访问」中重新开启隧道。'
  else if (state === 'error') hint = '隧道暂时不可用，请到局域网工作台的「设置 → 远程访问」检查连接。'
  else if (!direct) hint = '正在等待隧道连接，连上后将自动显示最新地址。'
  else if (!fixed) hint = '点击或扫码打开工作台。地址变化后，可回到本页查看。'
  else if (entry.state !== 'online') hint = '固定入口暂未同步，请先使用当前 cpolar 地址。'
  else hint = '可将 NII 神灯页添加到桌面，换址后仍可使用。'
  text('remote-help', hint)
}

function validIP(addr) {
  return typeof addr === 'string' && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(addr)
    && addr.split('.').every(part => String(Number(part)) === part && Number(part) < 256)
    && !/^(0|127)\./.test(addr) && addr !== '192.168.4.1'
}

function renderWorkspace(workspace) {
  const interfaces = [[net?.ssid ? 'Wi-Fi · ' + net.ssid : 'Wi-Fi', net?.ip], ['有线网络', net?.wired]]
    .filter(([, addr]) => validIP(addr))
  const connected = interfaces.length > 0
  const addresses = interfaces.filter(([, addr]) => workspace?.host === '0.0.0.0' || workspace?.host === addr)
  const wifi = net?.ssid && addresses.some(([, addr]) => addr === net.ip)
  const instruction = wifi
    ? '先复制 Wi-Fi 地址，再切换到 Wi-Fi「' + net.ssid + '」，粘贴到浏览器打开。'
    : '先复制地址，再切换到盒子所在的家庭网络，粘贴到浏览器打开。'
  const joined = net?.result === 'joined' && validIP(net.ip)
  text('summary', !net ? '网络服务启动中' : joined ? 'Wi-Fi 配网成功' : connected ? '盒子已联网' : '请先连接 Wi-Fi')
  show('workspace', connected)
  show('workspace-guide', addresses.length > 0)
  text('workspace-title', joined ? '配网成功 · 打开助理工作台' : '局域网访问')
  text('workspace-help', !addresses.length
    ? (workspace ? '工作台尚未监听当前家庭网络，请检查盒子的局域网设置。' : '正在等待工作台启动，地址会自动显示。')
    : viaHotspot
      ? instruction
      : '请连接对应的家庭网络，点击地址或扫码打开工作台。')
  // A status poll must not replace the focused link, copy feedback or QR canvas.
  const links = addresses.map(([label, addr]) => [label, 'http://' + addr + ':' + workspace.port + '/'])
  const key = JSON.stringify(links)
  if (key !== lastLinks) {
    $('workspace-links').replaceChildren(...links.map(addressCard))
    lastLinks = key
  }
  return connected
}

function renameStatus(message) {
  text('renameStatus', message)
  show('renameStatus')
}

function renderHotspot(value) {
  hotspotName = value
  const label = value || '名称读取失败'
  text('device', '管理热点 · ' + label)
  text('identity', '管理热点 · ' + label)
  text('ap', label + (!net ? ' · 检测中' : net.hotspot ? ' · 常开\n192.168.4.1' : ' · 暂不可用'))
  $('hotspotName').placeholder = value || '输入新名称'
  if (value && networks.some(n => n.ssid === value)) renderNetworks(networks)
  if (pendingName && pendingName === value) {
    pendingName = ''
    $('hotspotName').value = ''
    renameStatus('热点已更名为「' + value + '」。请使用原密码连接新热点，打开 https://192.168.4.1/ 继续设置。')
  }
}

function render({host, network, workspace, remote, hotspotName, viaHotspot: viaAP}) {
  const hadAddress = !$('workspace').hidden
  net = network
  viaHotspot = viaAP
  text('host', host)
  const connected = renderWorkspace(workspace)
  renderRemote(remote)
  badge('netbadge', connected, connected ? '已连接' : '未连接')
  text('wired', net?.wired || '未连接')
  const band = !net?.frequency ? '' : net.frequency < 3000 ? ' · 2.4 GHz' : ' · 5 GHz'
  text('wifi', net?.ip ? net.ssid + band + '\n' + net.ip : '未连接')
  renderHotspot(hotspotName)
  renderSaved(net?.saved || [])
  const progress = {connecting: '正在试连网络，请稍候…', joined: '已连接并保存，下次自动重连。',
    failed: '连接失败，未保存这次设置。请检查网络名称、密码或信号。'}
  const result = net?.result
  show('progress', result && (result !== 'joined' || net.ip))
  text('progress', progress[result] || '')
  $('join').querySelector('[type="submit"]').disabled = result === 'connecting'
  if (net && (first || hadAddress !== connected)) {
    $('setup').open = !connected
    first = false
  }

}
async function refresh() {
  clearTimeout(pollTimer)
  if (!unlocked || renaming) return
  const current = ++refreshId
  try {
    const data = await api('status')
    if (unlocked && !renaming && current === refreshId) render(data)
  } catch (err) {
    if (current !== refreshId) return
    renderRemote(null)
    if (unlocked) text('summary', '已断开，正在重新连接…')
    if (!renaming && !pendingName) notify(err.message)
  } finally {
    if (unlocked && !renaming && current === refreshId) {
      clearTimeout(pollTimer)
      pollTimer = setTimeout(refresh, net?.result === 'connecting' ? 2200 : 7000)
    }
  }
}
async function enter() {
  clearTimeout(noticeTimer)
  show('notice', false)
  unlocked = true
  show('welcome', false)
  show('home')
  show('lock')
  await refresh()
}
function selected() {
  return networks[$('nearby').value]
}
function security() {
  return selected()?.security || $('security').value
}
function fields() {
  const manual = $('nearby').value === 'manual'
  show('manual', manual)
  show('passfield', (manual || selected()) && security() !== 'open')
  show('connect', manual || Boolean(selected()))
  show('band', manual || Boolean(selected()))
}
async function scan(again = true) {
  clearTimeout(scanTimer)
  if (!unlocked || renaming) return
  const {networks: list} = await api('scan')
  if (!unlocked || renaming) return
  renderNetworks(list)
  if (again) scanTimer = setTimeout(() => scan(false).catch(e => notify(e.message)), 4500)
}
function renderNetworks(all) {
  const list = all.filter(n => n.ssid !== hotspotName)
  const old = selected()?.ssid === hotspotName ? undefined : selected()
  if (!old && selected()) $('wifiPass').value = ''
  const manual = $('nearby').value === 'manual'
  const existing = old && list.findIndex(n => n.ssid === old.ssid && n.security === old.security)
  if (old && existing < 0) list.push(old)
  networks = list
  const options = list.map((item, idx) => {
    const type = {psk:'WPA2',sae:'WPA3',open:'开放',unsupported:'不支持'}[item.security]
    const opt = new Option(item.ssid + ' · ' + item.signal + '% · ' + type, String(idx))
    opt.disabled = item.security === 'unsupported'
    return opt
  })
  const prompt = list.length ? '请选择 Wi-Fi（发现 ' + list.length + ' 个）' : '未找到网络，请重新扫描'
  $('nearby').replaceChildren(new Option(prompt, ''), ...options, new Option('手动输入网络名称', 'manual'))
  if (manual) $('nearby').value = 'manual'
  if (old) $('nearby').value = String(existing < 0 ? list.length - 1 : existing)
  fields()
}
$('setup').ontoggle = () => {
  if ($('setup').open) scan().catch(e => notify(e.message))
}
$('nearby').onchange = () => {
  $('wifiPass').value = ''
  $('compat').checked = Boolean(net?.saved?.find(entry => entry.ssid === selected()?.ssid)?.compat)
  fields()
}
$('security').onchange = fields
bind('scan', scan)
bind('refresh', refresh)
bind('unlock', async () => {
  await api('unlock', {key: $('key').value})
  $('key').value = ''
  await enter()
})
bind('lock', async () => { await api('lock'); lock() })
bind('rename', async () => {
  const raw = $('hotspotName').value
  const name = raw.trim()
  if (/[#=\\"\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(raw)
      || !name || new TextEncoder().encode(name).length > 32) {
    throw new Error('热点名称需为 1–32 个 UTF-8 字节，不能包含控制字符、换行或 # = \\ "')
  }
  if (name === hotspotName) throw new Error('请填写不同的热点名称')
  const guide = '请用原密码连接「' + name + '」，再打开 https://192.168.4.1/。'
  const warning = viaHotspot ? '你正通过管理热点访问，改名时本页会断开，可能收不到完成通知。' : '原热点的连接会断开。'
  if (!confirm('把管理热点「' + hotspotName + '」改为「' + name + '」？\n' + warning + guide)) return
  renaming = true
  pendingName = name
  clearTimeout(pollTimer)
  clearTimeout(scanTimer)
  $('hotspotName').disabled = true
  renameStatus('正在改名。' + warning + guide)
  try {
    const result = await api('hotspot', {name})
    if (unlocked) renderHotspot(result.name)
  } catch (err) {
    if (!unlocked) return
    if (err.interrupted) {
      renameStatus('尚未收到完成通知，改名时断开连接属正常现象。' + guide + '若找不到新热点，请稍后连接原热点查看状态。')
    } else {
      pendingName = ''
      renameStatus(err.message)
    }
  } finally {
    renaming = false
    $('hotspotName').disabled = false
    if (unlocked) refresh()
  }
})
bind('join', async () => {
  const ssid = selected()?.ssid || $('ssid').value
  if (ssid.trim() === hotspotName) throw new Error('盒子不能连接自己的管理热点，请选择其他 Wi-Fi')
  const password = security() === 'open' ? '' : $('wifiPass').value
  if (!ssid || (security() !== 'open' && !password)) throw new Error('请填写网络名称和密码')
  if (security() === 'open' && !confirm('这是无密码的开放网络，确定连接？')) return
  await api('join', {ssid, password, security: security(), hidden: !selected(), compat: $('compat').checked})
  $('wifiPass').value = ''
  await refresh()
})
api('info').then(data => {
  renderHotspot(data.hotspotName)
  if (data.sixDigitPin) {
    Object.assign($('key'), {
      inputMode: 'numeric', minLength: 6, maxLength: 6, pattern: '[0-9]{6}',
      placeholder: '输入 6 位数字管理码'
    })
  }
  if (data.authorized) return enter()
}).catch(err => { text('device', err.message) })
