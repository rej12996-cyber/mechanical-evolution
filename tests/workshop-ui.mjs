// Run with node tests/workshop-ui.mjs after npm ci. Uses system Chrome by
// default. CHROME_PATH can override it. Every artifact stays in qa/workshop/.
// This is an end-to-end authoring test. No game state is injected or patched.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, 'qa', 'workshop')
await mkdir(out, { recursive: true })
const report = { checks: [], errors: [], observations: [], artifacts: [] }
let server, browser, page
const width = Number(process.env.WORKSHOP_WIDTH ?? 1440),
  height = Number(process.env.WORKSHOP_HEIGHT ?? 900)
const testName = '链跃·双足'
const asset = (name) => join(out, name)
await rm(asset('failure.png'), { force: true })
const check = (label, more = {}) => {
  report.checks.push({ label, ...more })
  console.log('✓', label, more)
}
const snap = async (name) => {
  await page.screenshot({ path: asset(name + '.png'), animations: 'disabled' })
  report.artifacts.push(name + '.png')
}
const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
const click = (name, scope = page) => button(name, scope).click()
const dialog = () => page.getByRole('dialog')
const input = (name) => page.getByLabel(name, { exact: true })
const nav = (name) => click(name, page.locator('nav'))
const status = (text) => page.getByRole('status').filter({ hasText: text }).waitFor({ state: 'visible' })
const counter = async (n, l) =>
  page
    .locator('.inspector')
    .getByText(n + ' 节点 · ' + l + ' 连杆', { exact: true })
    .waitFor()
const tool = async (name) => click(name, page.locator('.toolbox'))
const slider = async (name, v) => {
  const control = input(name)
  if (name === '时间轴') {
    // Native range keyboard interactions change by exactly 10% per page.
    const transport = page.locator('.transport .digits')
    const seek = async (key, t) => {
      await control.press(key)
      await transport.filter({ hasText: t.toFixed(2) + ' / 12s' }).waitFor()
    }
    // Ensure a real input event even if the test run has only just started.
    await seek('End', 12)
    await seek('Home', 0)
    for (let n = 1; n <= Math.round(v / 1.2); n++) await seek('PageUp', 1.2 * n)
  } else await control.fill(String(v))
  await page.waitForFunction(
    ({ name, v }) => {
      const c = [...document.querySelectorAll('input[type=range]')].find(
        (x) => x.getAttribute('aria-label') === name,
      )
      return c && Math.abs(Number(c.value) - v) < 1e-5
    },
    { name, v },
  )
}
const download = async (label, name) => {
  const [file] = await Promise.all([page.waitForEvent('download'), click(label, dialog())])
  assert.equal(file.suggestedFilename(), testName + name.slice(name.lastIndexOf('.')))
  await file.saveAs(asset(name))
  report.artifacts.push(name)
  return readFile(asset(name))
}
const normalized = (doc) => {
  const copy = structuredClone(doc)
  for (const p of [...copy.body.nodes, ...copy.body.links]) p.locked = !!p.locked
  return copy
}

try {
  server = await createServer({
    root,
    base: './',
    configFile: false,
    plugins: [react()],
    cacheDir: asset('vite-cache'),
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 6327, strictPort: false, hmr: false, watch: null, open: false },
  })
  await server.listen()
  const url = server.resolvedUrls.local[0]
  report.viewport = { width, height }
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true,
    downloadsPath: asset('downloads'),
  })
  report.chrome = browser.version()
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'zh-CN',
    acceptDownloads: true,
  })
  page = await context.newPage()
  page.setDefaultTimeout(9000)
  page.on('pageerror', (error) => report.errors.push(String(error)))
  page.on('response', (r) => {
    if (r.status() >= 400) report.observations.push(r.status() + ' ' + r.url())
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('favicon.ico'))
      report.observations.push([msg.text(), msg.location().url])
  })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await click(/开始创造/)
  await click('新建')
  await counter(0, 0)
  const canvas = page.locator('.blueprintCanvas > canvas')
  await canvas.waitFor()
  await canvas.screenshot({ animations: 'disabled' })
  const size = await canvas.boundingBox()
  // Empty drawing starts at origin. Use the displayed grid in metres so the
  // same gesture produces the same snapped coordinates at any desktop size.
  const s = Math.min(size.width / 3.7, size.height / 2.7)
  const at = (x, y) => ({ x: size.width / 2 + x * s, y: size.height / 2 - y * s })
  const put = async (pos) => canvas.click({ position: pos })
  const drag = async (a, b) => {
    const box = await canvas.boundingBox()
    await page.mouse.move(box.x + a.x, box.y + a.y)
    await page.mouse.down()
    await page.mouse.move(box.x + b.x, box.y + b.y, { steps: 7 })
    await page.mouse.up()
  }
  const A = at(0.2, 0.5),
    B = at(-0.8, -0.4),
    C = at(0.7, -0.4)
  await tool('转轴')
  await put(A)
  await counter(1, 0)
  await click('收藏')
  await status('至少放置两个节点')
  await tool('抓地足')
  await put(B)
  await put(C)
  await counter(3, 0)
  await click('试跑')
  await status('独立的部件')
  check('空白画布放置转轴和抓地足，单点与断开结构不能存档或试跑')
  await tool('刚杆')
  await put(A)
  await put(B)
  await counter(3, 1)
  await tool('活塞')
  await drag(A, C)
  await counter(3, 2)
  await slider('伸缩幅度', 0.26)
  await slider('初相位', 310)
  await click('锁定结构')
  await put(B)
  await put(C)
  await counter(3, 3)
  await slider('伸缩幅度', 0.2)
  await slider('初相位', 126)
  await slider('触地时相位偏移', 0.1)
  await slider('全局节律', 1.4)
  await input('机械名称').fill(testName)
  await input('机械名称').press('Tab')
  await page.getByLabel('涂装 #55E2B6').click()
  await snap('01-authored')
  check('逐点连接、拖拽连接、调参、结构锁与涂装')
  await tool('选择')
  await drag(B, C)
  await status('节点不可重叠')
  await counter(3, 3)
  await drag(B, at(-1, -0.4))
  await page.keyboard.press('Delete')
  await counter(2, 1)
  await page.keyboard.press('Control+z')
  await counter(3, 3)
  await page.keyboard.press('Control+y')
  await counter(2, 1)
  await page.getByTitle('撤销 Ctrl+Z').click()
  await counter(3, 3)
  check('重叠检查、拖动、删除、快捷键撤销重做、工具栏撤销保留连接关系')
  await page.keyboard.press('Control+s')
  await dialog().waitFor()
  assert.equal(await input('名称').inputValue(), testName)
  await click('保存', dialog())
  await status('存入机库')
  await click('试跑')
  await page.locator('.meters').waitFor()
  await page.getByTitle('质心轨迹与触地点').click()
  await slider('时间轴', 6)
  await page.locator('.transport .digits').filter({ hasText: '6.00 / 12s' }).waitFor()
  const meters = async () =>
    page.locator('.meters b').evaluateAll((ns) => ns.map((n) => Number(n.textContent)))
  const atSix = await meters()
  assert.ok(
    atSix.every(Number.isFinite) && Math.abs(atSix[0]) > 0.01 && atSix[3] > 0,
    'machine must have active motion',
  )
  await page.getByTitle('前进一帧').click()
  await page.locator('.transport .digits').filter({ hasText: '6.01 / 12s' }).waitFor()
  await slider('时间轴', 1.2)
  await page.locator('.transport .digits').filter({ hasText: '1.20 / 12s' }).waitFor()
  await slider('时间轴', 6)
  await page.locator('.transport .digits').filter({ hasText: '6.00 / 12s' }).waitFor()
  assert.deepEqual(await meters(), atSix)
  await snap('02-trial')
  await page.locator('.course').click()
  await button(/赤砂丘陵/, dialog()).click()
  await page.locator('.course').filter({ hasText: '赤砂丘陵' }).waitFor()
  await slider('时间轴', 4.8)
  await page.locator('.transport .digits').filter({ hasText: '4.80 / 12s' }).waitFor()
  const inDunes = await meters()
  assert.ok(inDunes.every(Number.isFinite) && inDunes[3] > 0)
  check('实时物理、逐帧、倒带重放、跨场地试跑', { atSix, inDunes })
  await click('返回编辑')
  await nav('机库')
  const cards = page.locator('.gallery article')
  await cards.first().filter({ hasText: testName }).waitFor()
  await cards.first().getByTitle('分享').click()
  await dialog().waitFor()
  const png = await download('保存海报', 'poster.png')
  const original = JSON.parse((await download('作品文件', 'machine.json')).toString('utf8'))
  const b = original.body
  assert.equal(b.name, testName)
  assert.equal(b.hz, 1.4)
  assert.equal(b.color, '#55E2B6')
  assert.deepEqual(
    b.nodes.map((n) => [n.x, n.y, n.kind]),
    [
      [0.2, 0.5, 'joint'],
      [-1, -0.4, 'grip'],
      [0.7, -0.4, 'grip'],
    ],
  )
  assert.deepEqual(
    b.links.map((l) => [l.a, l.b, l.kind]),
    [
      [0, 1, 'bone'],
      [0, 2, 'muscle'],
      [1, 2, 'muscle'],
    ],
  )
  assert.equal(b.links[1].locked, true)
  assert.equal(b.links[1].amp, 0.26)
  assert.equal(b.links[2].feedback, 0.1)
  assert.ok(Math.abs(b.links[1].phase - (310 * Math.PI) / 180) < 1e-10)
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1500, 1000])
  const k = png.lastIndexOf('meCh')
  assert.ok(k > 8)
  assert.deepEqual(
    JSON.parse(png.subarray(k + 4, k + 4 + png.readUInt32BE(k - 4)).toString('utf8')),
    original,
  )
  await click('关闭', dialog())
  check('PNG 海报与 JSON 均包含完整且相同的结构和控制数据', { pngBytes: png.length })
  await click('导入作品')
  const damaged = Buffer.from(png)
  damaged[k + 7] ^= 1
  await input('作品文件').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: damaged })
  await status('作品文件无效')
  assert.equal(await button('确认存入机库').count(), 0)
  await input('作品数据').fill('{"game":"机械进化论","format":1,"body":{}}')
  await click('检查作品')
  await status('无法识别')
  await click('关闭', dialog())
  assert.equal(await cards.count(), 1)
  check('损坏的海报与不完整 JSON 被拒绝，机库内容保持不变')
  for (const [index, file] of ['poster.png', 'machine.json'].entries()) {
    await click('导入作品')
    await input('作品文件').setInputFiles(asset(file))
    await button('确认存入机库').waitFor()
    const parsed = JSON.parse(await input('作品数据').inputValue())
    assert.deepEqual(normalized(parsed), normalized(original))
    await click('确认存入机库')
    await cards.nth(index + 1).waitFor()
  }
  await page.reload({ waitUntil: 'domcontentloaded' })
  await click('我的机库')
  await cards.nth(2).waitFor()
  assert.equal(await cards.filter({ hasText: testName }).count(), 3)
  await snap('03-imported')
  await cards.first().getByTitle('改装', { exact: true }).click()
  await counter(3, 3)
  await click('试跑')
  await slider('时间轴', 6)
  await page.locator('.transport .digits').filter({ hasText: '6.00 / 12s' }).waitFor()
  assert.deepEqual(await meters(), atSix)
  check('双格式导入、页面刷新后读取、同一时刻的物理读数一致')
  await nav('远征挑战')
  const mission = async (title) => page.locator('.missions button').filter({ hasText: title }).click()
  const chooseBody = async (name) => {
    await page.locator('.bodybtn').click()
    await dialog().locator('.pickgrid button').filter({ hasText: name }).first().click()
  }
  await mission('沙海行者')
  await chooseBody('萤火虫')
  assert.ok(await button('出发').isDisabled())
  await chooseBody(testName)
  assert.ok(await button('出发').isEnabled())
  await mission('逆风快递')
  await chooseBody('蜂虎')
  assert.ok(await button('出发').isDisabled())
  await chooseBody(testName)
  assert.ok(await button('出发').isEnabled())
  await mission('第一次呼吸')
  await click('出发')
  await page.locator('.transport .speed').waitFor()
  await page.locator('.transport .speed').click()
  await page.locator('.transport .speed').click()
  await page.locator('.finish .result').waitFor({ timeout: 30000 })
  await snap('04-challenge')
  const result = await page.locator('.finish .finrow').first().innerText()
  assert.ok(result.includes(testName))
  await click('返回', page.locator('.finish'))
  await page.getByText('个人纪录', { exact: true }).waitFor()
  check('轮组禁用、节点上限、远征完赛、个人纪录', { result })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await click(/开始创造|继续创作|继续创造|继续编辑/)
  const draft = await input('机械名称').inputValue()
  assert.equal(draft, testName, 'Home action replaced saved workshop draft')
  check('主页返回工坊保留未覆盖草稿')
  // Check the local guide's two downloadable examples against the actual
  // game. The same three seconds must display the same rounded readings.
  const guide = await context.newPage()
  guide.setDefaultTimeout(9000)
  guide.on('pageerror', (error) => report.errors.push(String(error)))
  await guide.goto(pathToFileURL(join(root, 'docs', '玩家指南.html')).href)
  const samples = []
  for (const [id, trigger] of [
    ['getA', 'walk'],
    ['getB', 'jump'],
  ]) {
    await guide.bringToFront()
    await guide.locator('#' + trigger).click()
    await guide.locator('#scrub').press('End')
    const x = parseFloat(await guide.locator('#distance').innerText())
    const y = parseFloat(await guide.locator('#altitude').innerText())
    const [dl] = await Promise.all([guide.waitForEvent('download'), guide.locator('#' + id).click()])
    await dl.saveAs(asset(id + '.json'))
    report.artifacts.push(id + '.json')
    await page.bringToFront()
    await nav('机库')
    await click('导入作品')
    await input('作品文件').setInputFiles(asset(id + '.json'))
    await click('确认存入机库')
    await cards.first().getByTitle('改装', { exact: true }).click()
    await click('试跑')
    await input('时间轴').fill('3')
    await page.locator('.transport .digits').filter({ hasText: '3.00 / 12s' }).waitFor()
    const live = await meters()
    assert.deepEqual([live[0], live[2]], [x, y])
    samples.push({ file: dl.suggestedFilename(), distance: x, jump: y })
  }
  check('离线玩家指南的两份样机可直接导入，回放与游戏实测一致', { samples })
  assert.deepEqual(report.errors, [])
  report.passed = true
} catch (error) {
  report.passed = false
  report.errors.push(error.stack ?? String(error))
  if (page && !page.isClosed()) {
    await snap('failure').catch(() => {})
    report.visibleText = await page
      .locator('body')
      .innerText()
      .catch(() => null)
  }
  console.error(error)
  process.exitCode = 1
} finally {
  await browser?.close()
  await server?.close()
  await writeFile(asset('report.json'), JSON.stringify(report, null, 2))
}
