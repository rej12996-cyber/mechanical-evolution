/** Real headless Chrome, a temporary persistent profile, and a loopback-only
 *  Vite origin. Run "node tests/lab-ui.mjs [port]" from the project root.
 *  All actions use visible controls. No game storage or state is injected.
 *  Expected scores run the reference solver in the same browser's main JS
 *  realm, independently of the UI's worker, playback and save logic. */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join, dirname, basename } from 'node:path'

const root = resolve('qa/lab')
await mkdir(root, { recursive: true })
const port = Number(process.argv[2] || 54873)
const url = 'http://127.0.0.1:' + port
const server = await createServer({
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
  cacheDir: 'node_modules/.vite-lab-ui',
  logLevel: 'error',
})
const temp = resolve(tmpdir())
const profile = await mkdtemp(join(temp, 'mech-ui-lab-'))
let browser, page
const report = { checks: [], screens: [], errors: [], external: [], passed: false }
const check = (message, data) => {
  report.checks.push({ message, data })
  console.log('PASS', message, data ?? '')
}
async function open() {
  browser = await chromium.launchPersistentContext(profile, {
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    viewport: { width: 1440, height: 900 },
    headless: true,
    locale: 'zh-CN',
    serviceWorkers: 'block',
    args: ['--mute-audio', '--disable-background-networking'],
  })
  await browser.route('**/*', (route) => {
    const target = new URL(route.request().url())
    if (target.origin === url || !target.protocol.startsWith('http')) return route.continue()
    report.external.push(target.href)
    return route.abort()
  })
  page = browser.pages()[0] || (await browser.newPage())
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.setDefaultTimeout(7000)
  await page.goto(url)
  await page.locator('.menuItems').waitFor()
}
const find = (s) => page.locator(s)
const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
const click = (name) => button(name).click()
const title = (name) => page.getByTitle(name, { exact: true }).click()
const text = (s) => find(s).innerText()
const screenshot = async (name) => {
  await page.screenshot({ path: join(root, name + '.png'), animations: 'disabled' })
  report.screens.push(name + '.png')
}
const atGen = async (i) => {
  await find('aside h2.digits')
    .filter({ hasText: 'G' + String(i).padStart(3, '0') })
    .waitFor()
}
async function startAndPause() {
  await click('开始进化')
  await click('暂停进化')
  await atGen(1)
}
async function step(i) {
  await title('从末代进化一代')
  await atGen(i)
  await button('继续进化').waitFor()
}
async function parameters(seed) {
  if (!(await page.getByLabel('随机种子', { exact: true }).isVisible())) await click(/实验参数/)
  await page.getByLabel('随机种子', { exact: true }).fill(String(seed))
  const duration = page.getByLabel('每次测试时长')
  await duration.press('Home')
  for (let i = 0; i < 3; i++) await duration.press('ArrowRight')
  assert.equal(await duration.inputValue(), '6')
}
async function score(c) {
  assert.equal(await text('.scoreline strong'), c.fitness.toFixed(2))
}
async function replay(c) {
  const expected = [c.distance, c.speed, c.jump, c.energy].map((v, i) => v.toFixed(i === 3 ? 0 : 2))
  const timeline = page.getByLabel('时间轴')
  // Clicking near the middle stops playback even when the first frame is
  // still painting. End on a previously completed slider would be a no-op.
  await timeline.click()
  await page.waitForFunction(
    () => Math.abs(document.querySelector('.transport input').valueAsNumber - 3) < 0.1,
  )
  await timeline.press('End')
  await page.waitForFunction(
    (values) =>
      Array.from(document.querySelectorAll('.meters b'), (el) => el.innerText).join('/') === values.join('/'),
    expected,
  )
  assert.equal(await timeline.inputValue(), '6')
  return expected
}
async function reference(seed, count, body, dual = false) {
  return page.evaluate(
    async ({ seed, count, body, dual }) => {
      const { Evolution } = await import('/src/sim/evolution.ts')
      const { tracks } = await import('/src/sim/tracks.ts')
      const { presets } = await import('/src/sim/presets.ts')
      const e = new Evolution(body ?? presets[0], {
        duration: 6,
        track: tracks[0],
        size: 24,
        seed,
        mutation: 1,
        mode: dual ? 'both' : 'brain',
        goal: 'distance',
        secondary: dual ? tracks[1] : undefined,
      })
      return Array.from({ length: count }, () => e.next())
    },
    { seed, count, body, dual },
  )
}
try {
  await server.listen()
  await open()
  await title('静音')
  await click(/开始创造/)
  await click('进化实验室')
  const seed = 20261231
  await parameters(seed)
  await screenshot('01-config')
  const expected = await reference(seed, 11)
  const initial = expected[0].baseline
  await startAndPause()
  await score(expected[0].best)
  for (let i = 2; i <= 5; i++) {
    await step(i)
    await score(expected[i - 1].best)
  }
  const g5 = expected[4]
  check(
    '五代训练和暂停续训均吻合独立计算',
    expected.slice(0, 5).map((g) => g.best.fitness),
  )
  await click('群体')
  await title('后六名')
  await page.waitForFunction(() => document.querySelector('.transport input').valueAsNumber > 1)
  const six = await find('.gridLabels button span').allTextContents()
  assert.deepEqual(
    six,
    g5.population.slice(6, 12).map((c) => c.fitness.toFixed(2) + ' m'),
  )
  await screenshot('02-grid')
  await find('.gridLabels button').nth(1).click()
  const chosen = g5.population[7]
  await score(chosen)
  await click('原型对照')
  const meters = await replay(chosen.result)
  assert.ok((await text('.badge.compare')).includes(initial.result.distance.toFixed(2)))
  await screenshot('03-compare')
  check('群体翻页、个体 #08、末帧位移速度腾跃做功、原型对照', meters)
  await click('盲测')
  const name = await text('.badge.holdout')
  const heldSeed = Number(name.match(/#(\d+)/)?.[1])
  assert.ok(Number.isFinite(heldSeed))
  const held = await page.evaluate(
    async ({ b, s }) => {
      const { simulate } = await import('/src/sim/physics.ts')
      const { wild } = await import('/src/sim/tracks.ts')
      return simulate(b, wild(s), 6)
    },
    { b: chosen.body, s: heldSeed },
  )
  await replay(held)
  await score(chosen)
  await screenshot('04-blind')
  await click('返回训练场')
  await replay(chosen.result)
  check('盲测按显示种子重算，训练分保持，返回训练场可复现', { heldSeed, distance: held.distance })
  await click('单体')
  await title('前六名')
  const chart = find('.chart canvas')
  const size = await chart.boundingBox()
  await chart.click({ position: { x: size.width / 2, y: size.height / 2 } })
  await atGen(3)
  await score(expected[2].best)
  await replay(expected[2].best.result)
  await click('追溯亲缘')
  await page.getByRole('dialog', { name: '亲缘追溯' }).waitFor()
  const parent = expected[2].best.ancestor
  const list = await find('.family .grow b').allTextContents()
  assert.ok(list[1].startsWith('G' + parent[0] + ' · #' + String(parent[1] + 1).padStart(2, '0')))
  await screenshot('05-ancestry')
  await button('回看').nth(1).click()
  await atGen(parent[0])
  await score(expected[parent[0] - 1].population[parent[1]])
  check('轨迹图定位 G3、父系追溯与跳转', list)
  const donor = expected[parent[0] - 1].population[parent[1]].donor
  assert.ok(donor)
  await click('追溯亲缘')
  await click('交叉亲本 G' + donor[0] + ' #' + (donor[1] + 1))
  await atGen(donor[0])
  await score(expected[donor[0] - 1].population[donor[1]])
  check('交叉亲本可回看且得分准确', donor)
  await title('末代')
  await atGen(5)
  await title('上一代')
  await atGen(4)
  await find('.population button').nth(3).click()
  const source = expected[3].population[2]
  await score(source)
  await click('从此分支')
  await page.getByText(/继承自第 4 代.*#03/).waitFor()
  await click('协同进化')
  await click(/联合训练/)
  await parameters(20270101)
  const branch = await reference(20270101, 2, source.body, true)
  await startAndPause()
  await score(branch[0].best)
  assert.ok((await text('.readout')).includes(branch[0].baseline.fitness.toFixed(2)))
  await step(2)
  await score(branch[1].best)
  await replay(branch[1].best.result)
  await screenshot('06-branch')
  await click('起跑工场')
  await find('.courses button').filter({ hasText: '赤砂丘陵' }).click()
  await replay(branch[1].best.secondary)
  await score(branch[1].best)
  await click('返回训练场')
  check('双赛道成绩独立重放，核对第二场地四项测量值')
  await click('追溯亲缘')
  await click('追溯上一条路线')
  await atGen(4)
  await score(source)
  await page.getByText(/个体 #03/).waitFor()
  check('从 G4 #03 切出双场地协同分支，核对原型与成绩后溯源', {
    baseline: branch[0].baseline.fitness,
    winner: branch[1].best.fitness,
  })
  await click('重新设置实验')
  await parameters(seed)
  await startAndPause()
  await score(expected[0].best)
  await step(2)
  await score(expected[1].best)
  await click('群体')
  assert.deepEqual(
    await find('.gridLabels button span').allTextContents(),
    expected[1].population.slice(0, 6).map((c) => c.fitness.toFixed(2) + ' m'),
  )
  check('同种子复跑前两代，前六名逐项相同')
  await browser.close()
  await open()
  await click(/继续进化/)
  await atGen(2)
  await score(expected[1].best)
  await step(3)
  await score(expected[2].best)
  await replay(expected[2].best.result)
  await page.setViewportSize({ width: 1280, height: 720 })
  await click(/路线 3/)
  assert.equal(await find('.family').count(), 3)
  await screenshot('07-restore')
  await click(/源自 .*G4 #3/)
  await atGen(4)
  await score(source)
  await screenshot('08-parent')
  await title('末代')
  await step(6)
  await score(expected[5].best)
  await replay(expected[5].best.result)
  check('重启独立浏览器配置后自动恢复三条路线，原路线从 G5 续训至 G6')
  for (let i = 7; i <= 10; i++) await step(i)
  await score(expected[9].best)
  await click('原型对照')
  await replay(expected[9].best.result)
  await screenshot('09-training-result')
  assert.equal(expected[9].best.fitness.toFixed(3), '15.780')
  check('第十代冠军和实验手册的蜂虎示例一致', expected[9].best.fitness)
  await click('跨地形验证')
  const ready = () => find('.validation[aria-busy=false]').waitFor()
  await ready()
  const trialSeeds = () =>
    find('.val-id').evaluateAll((els) => els.map((el) => Number(el.textContent.slice(1))))
  const terrainIds = await trialSeeds()
  assert.equal(new Set(terrainIds).size, 5)
  assert.equal(terrainIds[0], 391255)
  const outcomes = await page.evaluate(
    async ({ b, a, seeds }) => {
      const { simulate } = await import('/src/sim/physics.ts')
      const { wild } = await import('/src/sim/tracks.ts')
      const changed = structuredClone(b)
      changed.nodes[0].mass = 1.25
      return seeds.map((s) => [b, a, changed].map((body) => simulate(body, wild(s), 6)))
    },
    { b: expected[9].best.body, a: initial.body, seeds: terrainIds },
  )
  const averages = [0, 1, 2].map((i) => outcomes.reduce((s, row) => s + row[i].distance, 0) / 5)
  const won = outcomes.filter(([a, b]) => a.distance > b.distance).length
  const format = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)
  const delta = (v) => (v >= 0.005 ? '+' : '') + format(v)
  const summary = () => find('.val-summary strong').allTextContents()
  assert.deepEqual(await summary(), [
    format(averages[0]),
    format(averages[1]),
    String(won),
    delta(averages[0] - averages[1]),
  ])
  await click('配重扰动')
  assert.deepEqual(await summary(), [
    format(averages[0]),
    format(averages[1]),
    String(won),
    format(averages[2]),
  ])
  for (let i = 0; i < 5; i++) {
    const row = outcomes[i]
    assert.deepEqual(await find('.val-course').nth(i).locator('.digits').allTextContents(), [
      '#' + terrainIds[i],
      ...row.map((r) => format(r.distance)),
      delta(row[0].distance - row[1].distance),
    ])
  }
  await screenshot('10-validation')
  check('跨地形验证五条独立赛道，原型、冠军、扰动共十五次成绩及平均值和胜场', { terrainIds, averages, won })
  await click('换一组')
  await ready()
  assert.notDeepEqual(await trialSeeds(), terrainIds)
  for (const id of [4294967295, 391255]) {
    const input = page.getByLabel('地形组种子', { exact: true })
    await input.fill(String(id))
    await input.press('Enter')
    await ready()
    assert.equal((await trialSeeds())[0], id)
  }
  await click('回看地形 391255')
  await replay(outcomes[0][0])
  assert.match(await text('.badge.holdout'), /#391255/)
  await score(expected[9].best)
  await click('返回训练场')
  await step(11)
  await score(expected[10].best)
  assert.deepEqual(
    await find('.population button b').allTextContents(),
    expected[10].population.slice(0, 6).map((c) => c.fitness.toFixed(2)),
  )
  check('地形组刷新、种子边界、扰动后回看原个体，继续训练不受影响')
  await click('重新设置实验')
  await click('起跑工场')
  await page.getByLabel('地形种子', { exact: true }).fill('391255')
  await click('使用此地形')
  await startAndPause()
  await click('跨地形验证')
  await ready()
  assert.ok(!(await trialSeeds()).includes(391255))
  await title('关闭')
  await click('从此分支')
  await find('.course').first().click()
  await find('.courses button').filter({ hasText: '起跑工场' }).click()
  await startAndPause()
  await click('跨地形验证')
  await ready()
  assert.ok(!(await trialSeeds()).includes(391255))
  check('验证剔除当前及源路线用过的训练地形')
  assert.deepEqual(report.external, [])
  assert.deepEqual(report.errors, [])
  check('全程仅访问本机，页面未抛出异常')
  report.passed = true
} catch (e) {
  report.failure = String(e.stack)
  console.error(e)
  if (page && !page.isClosed()) {
    await screenshot('failure').catch(() => {})
    report.visible = await page
      .locator('body')
      .innerText()
      .catch(() => '')
  }
  process.exitCode = 1
} finally {
  await writeFile(join(root, 'report.json'), JSON.stringify(report, null, 2))
  await browser?.close().catch(() => {})
  await server.close()
  if (dirname(profile) === temp && basename(profile).startsWith('mech-ui-lab-'))
    await rm(profile, { recursive: true, force: true, maxRetries: 4 })
}
