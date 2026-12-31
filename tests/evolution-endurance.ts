/** Optional long session and passive energy audits. Not run by the short unit suite. */
import assert from 'node:assert/strict'
import { Evolution } from '../src/sim/evolution'
import { Sim, STEP, simulate } from '../src/sim/physics'
import { tracks, wild } from '../src/sim/tracks'
import { presets } from '../src/sim/presets'
import { geometry, issue, parseBody, share } from '../src/model'
import type { Body, Config, Generation } from '../src/core'

let passive = 0,
  maxInitialSpeed = 0
for (const t of tracks)
  for (let k = 0; k <= 75; k++) {
    for (const r of [0.06, 0.15, 0.28, 0.36])
      for (const m of [0.5, 1, 2]) {
        const b: Body = {
          name: '跨谷刚杆',
          color: '#ffffff',
          hz: 1,
          nodes: [
            { kind: 'joint', x: 0, y: 0, r, mass: m },
            { kind: 'joint', x: 3 + k * 0.04, y: 0, r },
          ],
          links: [{ a: 0, b: 1, kind: 'bone' }],
        }
        const s = new Sim(b, t),
          y = s.cy
        s.step()
        maxInitialSpeed = Math.max(maxInitialSpeed, Math.hypot(s.cy - y, s.cx) / STEP)
        for (let i = 1; i < 360; i++) {
          s.step()
          assert.ok(s.cy < y + 0.001)
        }
        assert.ok(s.result().stable)
        passive++
      }
  }
assert.ok(maxInitialSpeed < 0.11)
console.log({ passive, maxInitialSpeed })

const cfg: Config = {
  track: wild(789432),
  goal: 'distance',
  duration: 3,
  size: 12,
  mode: 'both',
  seed: 839172,
  mutation: 2.5,
}
const body = presets[2]
let e = new Evolution(body, cfg)
const history: Generation[] = []
let unstable = 0,
  maxNodes = 0,
  maxLinks = 0
const start = performance.now()
for (let i = 0; i < 500; i++) {
  const g = e.next()
  const prev = history.at(-1)
  if (prev) {
    assert.ok(g.best.fitness >= prev.best.fitness)
    delete prev.checkpoint
  }
  assert.equal(g.index, i + 1)
  for (const c of g.population) {
    if (!c.result.stable) unstable++
    maxNodes = Math.max(maxNodes, c.body.nodes.length)
    maxLinks = Math.max(maxLinks, c.body.links.length)
    assert.ok(!geometry(c.body) && !issue(c.body))
    if (prev) {
      const [gen, rank] = c.ancestor!
      assert.ok(history[gen - 1]?.population[rank])
    }
  }
  if (i % 50 === 49) {
    const fresh = parseBody(share(g.best.body))
    assert.deepEqual(simulate(fresh, cfg.track, cfg.duration), g.best.result)
    e = new Evolution(body, cfg, JSON.parse(JSON.stringify(g)))
  }
  history.push(g)
}
console.log({
  elapsedMs: performance.now() - start,
  generations: history.length,
  unstable,
  maxNodes,
  maxLinks,
  first: history[0].best.fitness,
  last: history.at(-1)!.best.fitness,
  diversity: history.at(-1)!.diversity,
})
