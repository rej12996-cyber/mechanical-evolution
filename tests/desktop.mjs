import { _electron } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const root = resolve('qa/desktop')
const profile = resolve(root, 'profile-' + Date.now())
mkdirSync(profile, { recursive: true })
const executablePath = resolve(process.env.MECH_EXE || 'release/机械进化论/机械进化论.exe')
const env = { ...process.env, MECH_QA_PROFILE: profile }
delete env.ELECTRON_RUN_AS_NODE
const errors = [],
  remote = [],
  stats = {}
let desktop, p
async function start() {
  const start = performance.now()
  desktop = await _electron.launch({ executablePath, env, timeout: 20000 })
  p = await desktop.firstWindow()
  p.setDefaultTimeout(8500)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) remote.push(r.url())
  })
  await p.context().setOffline(true)
  await p.locator('h1').waitFor()
  stats.launchMs = Math.round(performance.now() - start)
  stats.viewport = await p.evaluate(() => [innerWidth, innerHeight, devicePixelRatio])
  stats.version = await desktop.evaluate(() => process.versions.electron)
  console.log('Loaded in', stats.launchMs, 'ms', await p.title(), p.url())
}
const wait = (ms) => p.waitForTimeout(ms)
const shot = async (name) => {
  await wait(430)
  await p.screenshot({ path: resolve(root, name + '.png') })
}
const click = async (text) => p.getByRole('button', { name: text, exact: true }).first().click()
const perf = async (name, n = 120) => {
  await wait(350)
  const times = await p.evaluate(
    (n) =>
      new Promise((ok, fail) => {
        const list = [],
          proto = CanvasRenderingContext2D.prototype,
          base = proto.setTransform
        const timeout = setTimeout(() => {
          proto.setTransform = base
          fail(Error('scene paint timeout'))
        }, 9000)
        proto.setTransform = function (...args) {
          if (this.canvas.classList.contains('scene')) {
            list.push(performance.now())
            if (list.length > n) {
              clearTimeout(timeout)
              proto.setTransform = base
              ok(list)
            }
          }
          return base.apply(this, args)
        }
      }),
    n,
  )
  const dt = times
    .slice(1)
    .map((t, i) => t - times[i])
    .sort((a, b) => a - b)
  stats[name] = {
    fps: +((n * 1000) / (times[n] - times[0])).toFixed(1),
    frameMs95: +dt[Math.floor(n * 0.95)].toFixed(1),
    maxMs: +dt[n - 1].toFixed(1),
  }
  console.log(name, stats[name])
}
const soundOff = async () => {
  if (await p.getByTitle('静音', { exact: true }).count()) await p.getByTitle('静音', { exact: true }).click()
}
try {
  await start()
  await soundOff()
  await shot('01-home')
  await perf('home')
  await click('快速进化')
  await p.locator('.scoreline').waitFor()
  await shot('02-lab')
  await click('群体')
  await shot('03-grid')
  await perf('population')
  await click('极速')
  await p.getByText('已暂停', { exact: true }).waitFor({ timeout: 22000 })
  stats.gen50 = await p.locator('.scoreline strong').innerText()
  console.log('G50', stats.gen50)
  await click('单体')
  await click('跨地形验证')
  await click('配重扰动')
  await p.getByText('不计入训练', { exact: true }).waitFor()
  await shot('15-validation')
  await click('回看地形 391255')
  await click('返回训练场')
  await click('进化纪实')
  await p.getByTitle('下一段').click()
  await shot('16-reel')
  await p.getByTitle('关闭', { exact: true }).click()
  await p.getByTitle('上一代').click()
  await click('追溯亲缘')
  await shot('04-lineage')
  await p.getByTitle('关闭', { exact: true }).click()
  await click('从此分支')
  await click('协同进化')

  await click('+ 联合训练')
  await shot('05-branch')
  await click('开始进化')
  await p.locator('.scoreline').waitFor()
  await click('暂停进化')
  await click('收藏')
  await click('保存')
  await click('机库')
  await shot('06-hangar')

  await click('竞技场')
  await shot('07-arena')
  await click('增加选手')
  await p.locator('.pickgrid>button').last().click()
  await click('增加选手')
  await p.locator('.pickgrid>button').nth(3).click()
  await click('开始比赛')
  await wait(2300)
  await shot('08-race')
  await perf('four')
  await click('全景')
  await perf('overview')
  await shot('17-overview')
  await p.locator('.result').waitFor({ timeout: 18000 })
  await shot('09-finish')
  await p.locator('.result').getByText('返回', { exact: true }).click()
  await click('远征挑战')
  await shot('10-trials')
  await click('出发')
  await wait(2250)
  await click('1×')
  await click('2×')
  await p.locator('.result').waitFor()
  await shot('11-record')
  await desktop.close()
  await start()
  await p.getByText('继续进化', { exact: true }).first().click()
  await p.locator('.scoreline').waitFor()
  await shot('12-restore')
  await click('机库')
  await p.getByText('进化路线 2').first().click()
  assert.equal(await p.locator('.family').count(), 2)
  await shot('13-routes')
  await click('远征挑战')
  await p.getByText('个人纪录').waitFor()
  await click('机库')
  await click('远征图纸')
  await p.getByText('已解锁', { exact: true }).first().waitFor()
  await shot('18-rewards')
  await click('机械工坊')
  await shot('14-editor')
  assert.deepEqual(errors, [])
  assert.deepEqual(remote, [])
  console.log('PASS', stats)
} catch (e) {
  if (p && !p.isClosed()) {
    console.error((await p.locator('body').innerText()).slice(0, 1300))
    await shot('error')
  }
  console.error(e, errors, remote)
  process.exitCode = 1
} finally {
  writeFileSync(resolve(root, 'report.json'), JSON.stringify({ stats, errors, remote }, null, 2))
  await desktop?.close()
}
