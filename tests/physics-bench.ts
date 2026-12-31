import { strict as assert } from 'node:assert'
import { performance } from 'node:perf_hooks'
import { cpus } from 'node:os'
import type { Body, Track } from '../src/core'
import { parseBody, share } from '../src/model'
import { simulate, Sim } from '../src/sim/physics'
import { tracks, height, wild } from '../src/sim/tracks'
import { presets } from '../src/sim/presets'
import { stressBody } from './physics-cases'

console.log(process.version, process.platform, process.arch, cpus()[0].model)
console.log('10 s / 1,200 steps / flat')
console.table(
  presets.map((b) => {
    const r = simulate(b, tracks[0], 10)
    return {
      body: b.name,
      distance: r.distance.toFixed(4),
      jump: r.jump.toFixed(4),
      work: r.energy.toFixed(2),
      stable: r.stable,
    }
  }),
)

let maxError = 0,
  maxDepth = 0,
  maxOverlap = 0
const courses = [...tracks, wild(36589)]
for (const b of presets)
  for (const t of courses) {
    const s = new Sim(b, t)
    for (let k = 0; k < 1200; k++) {
      s.step()
      for (const l of b.links)
        if (l.kind === 'bone') {
          const p = b.nodes[l.a],
            q = b.nodes[l.b]
          const rest = Math.hypot(p.x - q.x, p.y - q.y)
          const d = Math.hypot(s.x[l.a] - s.x[l.b], s.y[l.a] - s.y[l.b])
          maxError = Math.max(maxError, Math.abs(d - rest))
        }
      for (let i = 0; i < b.nodes.length; i++) {
        const x = s.x[i],
          y = s.y[i],
          r = b.nodes[i].r
        maxDepth = Math.max(maxDepth, height(t, x) + r - y)
        for (let j = 0; j < i; j++) {
          const gap = Math.hypot(x - s.x[j], y - s.y[j]) - r - b.nodes[j].r
          maxOverlap = Math.max(maxOverlap, -gap)
        }
      }
    }
    assert.ok(s.result().stable)
  }
console.log('80 preset trajectories / 96,000 fixed steps / worst errors (m)', {
  maxError,
  maxDepth,
  maxOverlap,
})

function bench(body: Body, track: Track, count: number) {
  const points: number[] = []
  for (let i = 0; i < 20; i++) simulate(body, track, 6)
  for (let k = 0; k < count; k++) {
    const start = performance.now()
    const result = simulate(body, track, 6)
    points.push(performance.now() - start)
    assert.ok(result.stable)
  }
  points.sort((a, b) => a - b)
  return {
    body: body.name,
    course: track.name,
    n: count,
    p50_ms: points[Math.floor(count * 0.5)].toFixed(3),
    p95_ms: points[Math.floor(count * 0.95)].toFixed(3),
  }
}
console.log('6 s / 720 steps / one Node.js process / 20 unmeasured warm-up trials')
console.table([
  bench(presets[0], tracks[0], 250),
  bench(presets[0], tracks[6], 250),
  bench(stressBody(11), tracks[6], 100),
])

let invalid = 0,
  passes = 0,
  topPassive = 0
const start = performance.now()
for (let id = 0; id < 200; id++) {
  const b = parseBody(share(stressBody(id)))
  for (const t of [tracks[0], tracks[2], tracks[5], tracks[6], tracks[8], wild(id)]) {
    const r = simulate(b, t, 4)
    if (!r.stable || !Number.isFinite(r.distance + r.energy + r.jump)) invalid++
    if (id % 20 < 8) topPassive = Math.max(topPassive, r.jump)
    passes++
  }
}
console.log('24 nodes, 60 links, 4 s, 200 designs × 6 courses', {
  passes,
  invalid,
  topPassive,
  elapsedSeconds: (performance.now() - start) / 1000,
})
assert.equal(invalid, 0)
