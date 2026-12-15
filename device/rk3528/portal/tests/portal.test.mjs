import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import QRCode from 'qrcode'

test(
  '配网门户展示真实热点及工作台地址，改名时先确认并能处理连接中断',
  { skip: !process.env.TEST_BROWSER },
  async (t) => {
    const browser = await chromium.launch({
      executablePath: process.env.TEST_BROWSER,
      args: ['--disable-background-networking'],
    })
    t.after(() => browser.close())
    const page = await browser.newPage({ viewport: { width: 375, height: 820 } })
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const bundle = await build({
      entryPoints: [fileURLToPath(new URL('../box.js', import.meta.url))],
      format: 'iife',
      bundle: true,
      write: false,
      minify: true,
    })
    const status = {
      name: 'factory',
      host: 'factory.local',
      hotspotName: '管理热点',
      viaHotspot: true,
      workspace: { host: '0.0.0.0', port: 8787 },
      network: { hotspot: true },
    }
    const changes = []
    let interrupt = false
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copied = text
          },
        },
      })
    })
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== 'https://portal.invalid') {
        errors.push(url.origin)
        return route.abort()
      }
      const file = (name) => readFile(new URL('../' + name, import.meta.url))
      switch (url.pathname) {
        case '/':
          return route.fulfill({
            contentType: 'text/html',
            body: await file('index.html'),
            headers: {
              'Content-Security-Policy':
                "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
            },
          })
        case '/box.js':
          return route.fulfill({ contentType: 'application/javascript', body: bundle.outputFiles[0].text })
        case '/access.css':
          return route.fulfill({ contentType: 'text/css', body: await file('access.css') })
        case '/box.css':
          return route.fulfill({ contentType: 'text/css', body: '' })
        case '/api/info':
          return route.fulfill({ json: { ...status, authorized: false, sixDigitPin: true } })
        case '/api/unlock':
          return route.fulfill({ json: { ok: true } })
        case '/api/status':
          return route.fulfill({ json: status })
        case '/api/scan':
          return route.fulfill({
            json: { networks: [{ ssid: status.hotspotName }, { ssid: 'Home', signal: 90, security: 'psk' }] },
          })
        case '/api/join':
          Object.assign(status.network, {
            ssid: 'Home',
            ip: '192.168.9.9',
            wired: '192.168.9.11',
            result: 'joined',
          })
          return route.fulfill({ json: { ok: true } })
        case '/api/hotspot': {
          const data = route.request().postDataJSON()
          changes.push({ data, prompt: await page.locator('#renameStatus').textContent() })
          if (interrupt) return route.abort('connectionreset')
          status.hotspotName = data.name
          return route.fulfill({ json: data })
        }
        default:
          return route.abort()
      }
    })
    await page.goto('https://portal.invalid/')
    await page.locator('#device').filter({ hasText: '管理热点 · 管理热点' }).waitFor()
    await page.fill('#key', '012345')
    await page.click('#unlock button[type=submit]')
    await page.locator('#nearby').filter({ hasText: 'Home' }).waitFor()
    assert.equal(await page.locator('#workspace').isVisible(), false)
    assert.doesNotMatch(await page.locator('#nearby').textContent(), /管理热点/)
    await page.selectOption('#nearby', '0')
    await page.fill('#wifiPass', 'test-fixture')
    await page.click('#connect')
    await page.locator('#workspace-title').filter({ hasText: '配网成功' }).waitFor()
    const urls = ['http://192.168.9.9:8787/', 'http://192.168.9.11:8787/']
    assert.deepEqual(
      await page.locator('#workspace-links a').evaluateAll((list) => list.map((a) => a.href)),
      urls,
    )
    assert.match(await page.locator('#workspace-help').textContent(), /复制 Wi-Fi 地址，再切换到 Wi-Fi「Home」/)
    // Compare every QR module to the known plaintext address, with no credentials.
    for (const [i, url] of urls.entries()) {
      const { size, data } = QRCode.create(url).modules
      const pixels = await page
        .locator('canvas')
        .nth(i)
        .evaluate((c, size) => {
          const ctx = c.getContext('2d')
          const coord = (n) => Math.round(((4.5 + n) * c.width) / (8 + size))
          return Array.from({ length: size * size }, (_, j) =>
            Number(ctx.getImageData(coord(j % size), coord(Math.floor(j / size)), 1, 1).data[0] === 0),
          )
        }, size)
      assert.deepEqual(pixels, Array.from(data))
    }
    const copy = page.locator('#workspace-links button').first()
    await copy.click()
    await page.evaluate(() => document.getElementById('refresh').click())
    await page.waitForFunction(() => !document.getElementById('refresh').disabled)
    assert.equal(await copy.innerText(), '已复制')
    assert.equal(await copy.evaluate((b) => b === document.activeElement), true)
    assert.equal(await page.evaluate(() => window.copied), urls[0])

    status.workspace = { host: '192.168.9.9', port: 9001 }
    status.network.wired = '192.168.9.12'
    await page.click('#refresh')
    await page.locator('#workspace-links a[href="http://192.168.9.9:9001/"]').waitFor()
    assert.equal(await page.locator('#workspace-links a').count(), 1)
    status.workspace = null
    await page.click('#refresh')
    await page.locator('#workspace-help').filter({ hasText: '正在等待' }).waitFor()
    assert.equal(await page.locator('#workspace-links a').count(), 0)
    await page.click('#hotspot summary')
    const submit = () => page.click('#rename button')
    await page.fill('#hotspotName', '名'.repeat(11))
    await submit()
    assert.match(await page.locator('#notice').textContent(), /32/)
    await page.fill('#hotspotName', '  新热点  ')
    page.once('dialog', (dialog) => dialog.dismiss())
    await submit()
    assert.deepEqual(changes, [])
    const confirm = () => page.once('dialog', (dialog) => dialog.accept())
    confirm()
    await submit()
    await page.locator('#ap').filter({ hasText: '新热点' }).waitFor()
    assert.equal(await page.locator('#host').textContent(), 'factory.local')
    assert.deepEqual(changes[0].data, { name: '新热点' })
    assert.match(changes[0].prompt, /你正通过管理热点访问.*断开.*新热点/)
    interrupt = true
    await page.fill('#hotspotName', '改名断线')
    confirm()
    await submit()
    await page.locator('#renameStatus').filter({ hasText: '尚未收到完成通知' }).waitFor()
    assert.match(await page.locator('#renameStatus').textContent(), /改名断线.*192\.168\.4\.1/)
    assert.deepEqual(errors, [])
  },
)
