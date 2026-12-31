/** Player-importable documentation samples trained from scratch in a local browser. */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const dir = resolve('docs/对照实验')
mkdirSync(dir, { recursive: true })
const server = await createServer({
  server: { port: 5179, host: '127.0.0.1', hmr: false, watch: null },
  logLevel: 'error',
})
await server.listen()
let browser
try {
  browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
  )
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  const result = await page.evaluate(async () => {
    const { tracks, wild } = await import('/src/sim/tracks.ts')
    const { presets } = await import('/src/sim/presets.ts')
    const { simulate } = await import('/src/sim/physics.ts')
    const { Evolution } = await import('/src/sim/evolution.ts')
    const { poster, readPNG } = await import('/src/share.ts')
    const b = presets[0],
      arr = []
    for (const [mode, name, color] of [
      ['original', '蜂虎·原稿', '#FFB536'],
      ['brain', '蜂虎·节律型', '#5ED9D1'],
      ['both', '蜂虎·联合型', '#C497FF'],
    ]) {
      const cfg = {
        size: 24,
        seed: 20261231,
        mutation: 1,
        duration: 6,
        track: tracks[0],
        secondary: mode === 'both' ? tracks[1] : undefined,
        mode,
        goal: 'distance',
      }
      let body = b
      if (mode !== 'original') {
        const run = new Evolution(b, cfg)
        for (let i = 0; i < 10; i++) body = run.next().best.body
      }
      const png = await poster({ ...body, color, name }),
        data = readPNG(await png.arrayBuffer())
      const scores = [tracks[0], tracks[1], wild(391255)].map((t) => simulate(data, t, 6).distance.toFixed(3))
      const uri = await new Promise((ok) => {
        const r = new FileReader()
        r.onload = () => ok(r.result)
        r.readAsDataURL(png)
      })
      arr.push({ name, scores, uri })
    }
    return arr
  })
  for (const { name, scores, uri } of result) {
    console.log(name, scores)
    writeFileSync(resolve(dir, name + '.png'), Buffer.from(uri.split(',')[1], 'base64'))
  }
  const text = [
    '机械进化论   /   三台蜂虎对照实验',
    '',
    '在「机库 → 导入作品」中分别选择这三张 PNG 原图，存入后在竞技场换上它们，赛程设为 6 秒，目标选前进。',
    '先跑起跑工场，再用「更换赛道」底部的未知地形输入种子 391255，比较排名。',
    '',
    '节律型用起跑工场，只学控制。联合型采用起跑工场和赤砂丘陵协同进化，两条路线训练种子均为 20261231，规模 24，变异强度 1，训练 10 代。',
    '海报只改变了名字和涂装。这里记录导入海报后实际仿真的水平位移，保留三位小数。不同运行时的微小浮点差异可能改变结果。',
    '',
    '样机　　　　起跑工场 / 赤砂丘陵 / 未知地形 391255',
    ...result.map((s) => s.name + '　　 ' + s.scores.join(' m　/　') + ' m'),
  ].join('\r\n')
  writeFileSync(resolve(dir, '复现方法.txt'), '\ufeff' + text)
} finally {
  await browser?.close()
  await server.close()
}
