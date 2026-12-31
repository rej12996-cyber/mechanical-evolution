/** Packaged Windows build, two fresh data roots. Exercise downloads through the
 * actual Chromium download pipeline, automatically choose the path in QA. */
import { _electron } from 'playwright-core'
import { mkdirSync, statSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const dir = resolve('qa/exchange', Date.now().toString())
const executablePath = resolve(process.env.MECH_EXE || 'release/机械进化论/机械进化论.exe')
const errors = [],
  stats = {}
let app, p
async function launch(id) {
  const profile = resolve(dir, id)
  mkdirSync(profile, { recursive: true })
  const env = { ...process.env, MECH_QA_PROFILE: profile }
  delete env.ELECTRON_RUN_AS_NODE
  app = await _electron.launch({ executablePath, env })
  p = await app.firstWindow()
  p.setDefaultTimeout(7000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.context().setOffline(true)
  await p.getByTitle('静音', { exact: true }).click()
}
const btn = (t) => p.getByRole('button', { name: t, exact: typeof t === 'string' })
const click = (t) => btn(t).first().click()
const shot = async (name) => p.screenshot({ path: resolve(dir, name + '.png') })
const pause = (ms) => p.waitForTimeout(ms)
async function save(button, ext) {
  const name = resolve(dir, '信号虾.' + ext)
  await app.evaluate(
    ({ session }, fn) =>
      session.defaultSession.once('will-download', (_, item) => {
        item.setSavePath(fn)
      }),
    name,
  )
  await click(button)
  for (let i = 0; i < 75 && !existsSync(name); i++) await pause(100)
  assert.ok(statSync(name).size > 250)
  return name
}
try {
  await launch('player1')
  await click('开始创造')
  await click(/跟做一台/)
  for (let i = 0; i < 9; i++) {
    if (i === 4) await shot('lesson')
    await click('放置高亮部件')
  }
  await pause(1250)
  const d = async () => parseFloat(await p.locator('.lessonDistance b').innerText())
  stats.backward = await d()
  assert.ok(stats.backward < 0)
  await click('试试 180°')
  await pause(1500)
  stats.forward = await d()
  assert.ok(stats.forward > 0)
  await shot('phase')
  await click('载入工坊')
  await click('试跑')
  const measure = async () => {
    const time = p.getByLabel('时间轴')
    await time.click()
    await time.press('End')
    await pause(260)
    return p.locator('.meters b').allTextContents()
  }
  stats.run = await measure()
  await click('返回编辑')
  await click('收藏')
  await click('保存')
  await click('机库')
  await p.getByTitle('分享', { exact: true }).first().click()
  const png = await save('保存海报', 'png')
  const json = await save('作品文件', 'json')
  await app.close()
  await launch('player2')
  await click('我的机库')
  for (const file of [png, json]) {
    await click('导入作品')
    await p.locator('input[type=file]').setInputFiles(file)
    await click('确认存入机库')
    await p.locator('.gallery').getByText('改装', { exact: true }).first().click()
    await click('试跑')
    const result = await measure()
    assert.deepEqual(result, stats.run)
    console.log('Verified', file, result)
    await click('机库')
  }
  await click('机械工坊')
  await click('进入进化实验室')
  await click('开始进化')
  await click('暂停进化')
  const csv = await save(/导出本路线数据/, 'csv')
  assert.match(readFileSync(csv, 'utf8'), /冠军分/)
  assert.deepEqual(errors, [])
  console.log('PASS', stats)
  writeFileSync(resolve(dir, 'report.json'), JSON.stringify(stats, null, 2))
} catch (error) {
  if (p && !p.isClosed()) {
    await shot('error')
    console.error((await p.locator('body').innerText()).slice(0, 700))
  }
  console.error(error, errors)
  process.exitCode = 1
} finally {
  await app?.close()
}
