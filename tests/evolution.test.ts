import { strict as assert } from 'node:assert'
import test from 'node:test'
import type { Body, Config, Generation } from '../src/core'
import { Evolution, score } from '../src/sim/evolution'
import { presets } from '../src/sim/presets'
import { tracks, wild } from '../src/sim/tracks'
import { simulate } from '../src/sim/physics'
import { parseBody, share } from '../src/model'

const cfg: Config = {
  track: tracks[0],
  seed: 582734,
  duration: 3,
  size: 12,
  goal: 'distance',
  mutation: 1,
  mode: 'brain',
}
function shape(b: Body) {
  const copy = structuredClone(b)
  for (const p of copy.nodes) delete p.rpm
  for (const l of copy.links) {
    delete l.amp
    delete l.phase
    delete l.freq
    delete l.feedback
  }
  const { nodes, links, color, name } = copy
  return { nodes, links, color, name }
}
function verifyGraph(b: Body) {
  assert.ok(b.nodes.length >= 2 && b.nodes.length <= 24 && b.links.length <= 60)
  const seen = new Set([0]),
    pairs = new Set<string>()
  for (const p of b.nodes) {
    assert.ok(Number.isFinite(p.x + p.y) && p.r >= 0.06 && p.r <= 0.36)
    assert.ok(Math.abs(p.rpm ?? 0) <= 120 && (p.mass ?? 1) >= 0.5 && (p.mass ?? 1) <= 2)
  }
  for (const l of b.links) {
    assert.ok(l.a !== l.b && b.nodes[l.a] && b.nodes[l.b])
    const pair = [l.a, l.b].sort().join('/')
    assert.ok(!pairs.has(pair))
    pairs.add(pair)
    if (l.kind === 'muscle') {
      assert.ok(Number.isFinite(l.phase) && l.amp! >= 0.02 && l.amp! <= 0.42)
      assert.ok((l.freq ?? 1) >= 0.5 && (l.freq ?? 1) <= 2)
      assert.ok(Math.abs(l.feedback ?? 0) <= 0.5)
    }
  }
  for (const i of seen)
    for (const l of b.links) {
      if (l.a === i) seen.add(l.b)
      if (l.b === i) seen.add(l.a)
    }
  assert.equal(seen.size, b.nodes.length)
}
test('fitness is expressed in measured units, no idle-energy singularity, invalid runs excluded', () => {
  const r = { distance: 10, speed: 1, jump: 2, stable: true, energy: 200 }
  assert.equal(score(r, 'distance'), 10)
  assert.equal(score(r, 'jump'), 2)
  assert.equal(score(r, 'efficiency'), 5)
  assert.equal(score({ ...r, energy: 0 }, 'efficiency'), 10)
  assert.equal(score({ ...r, distance: -1 }, 'efficiency'), -1)
  assert.equal(score({ ...r, stable: false }, 'jump'), -1000)
})
test('identical streams, baseline, ancestry, elitism, matching replay and fixed morphology', () => {
  const b = structuredClone(presets[0])
  const x = new Evolution(b, cfg),
    y = new Evolution(b, cfg)
  const history: Generation[] = []
  let high = -Infinity
  for (let i = 1; i <= 8; i++) {
    const g = x.next()
    assert.deepEqual(g, y.next())
    assert.equal(g.index, i)
    assert.equal(g.population.length, cfg.size)
    assert.equal(g.best, g.population[0])
    assert.deepEqual(g.best.result, simulate(g.best.body, cfg.track, cfg.duration))
    assert.ok(g.best.fitness >= high && g.diversity >= 0 && g.diversity <= 1)
    high = g.best.fitness
    if (i === 1) {
      assert.deepEqual(g.baseline!.body, b)
      assert.deepEqual(g.baseline!.result, simulate(b, cfg.track, cfg.duration))
    }
    for (const [rank, c] of g.population.entries()) {
      assert.deepEqual(shape(c.body), shape(b))
      if (rank) assert.ok(g.population[rank - 1].fitness >= c.fitness)
      if (i > 1) assert.ok(c.ancestor)
      for (const ref of [c.ancestor, c.donor]) if (ref) assert.ok(history[ref[0] - 1].population[ref[1]])
    }
    history.push(g)
  }
  assert.deepEqual(b, presets[0])
  assert.ok(high > history[0].baseline!.fitness)
})
test('a JSON checkpoint produces identical descendants and archive after reloading', () => {
  const b = presets[2]
  const config: Config = { ...cfg, mode: 'both', goal: 'jump', seed: 0 }
  const x = new Evolution(b, config)
  for (let i = 0; i < 4; i++) x.next()
  const saved = JSON.stringify(x.next())
  const y = new Evolution(b, config, JSON.parse(saved))
  for (let i = 0; i < 7; i++) assert.equal(JSON.stringify(x.next()), JSON.stringify(y.next()))
})
test('topology changes preserve locks, connectivity, index bounds and plausible parameters', () => {
  const b = structuredClone(presets[0])
  b.nodes[0].locked = true
  b.links.find((l) => l.kind === 'muscle')!.locked = true
  const locked = shape(b).links.find((l) => l.locked)!
  const x = new Evolution(b, { ...cfg, mode: 'both', mutation: 2.5, duration: 1.5, size: 20 })
  let changed = 0
  for (let i = 0; i < 12; i++)
    for (const c of x.next().population) {
      verifyGraph(c.body)
      const s = shape(c.body)
      assert.deepEqual(
        s.links.find((l) => l.locked),
        locked,
      )
      for (const j of [0, locked.a, locked.b]) assert.deepEqual(s.nodes[j], b.nodes[j])
      changed += +(s.nodes.length !== b.nodes.length || s.links.length !== b.links.length)
    }
  assert.ok(changed > 0)
})
test('dual-track fitness weights the weaker course using measured results', () => {
  const secondary = wild(287543)
  const x = new Evolution(presets[6], { ...cfg, secondary, goal: 'efficiency' })
  for (const c of x.next().population) {
    assert.deepEqual(c.secondary, simulate(c.body, secondary, cfg.duration))
    const [a, b] = [score(c.result, 'efficiency'), score(c.secondary!, 'efficiency')].sort((a, b) => a - b)
    assert.equal(c.fitness, a === -1000 ? -1000 : 0.7 * a + 0.3 * b)
  }
})
test('no actuators and a locked body cannot manufacture propulsion or diversity', () => {
  const b: Body = {
    name: '自由落体',
    color: '#abcdef',
    hz: 1,
    nodes: [
      { kind: 'joint', x: 0, y: 1, r: 0.15 },
      { kind: 'joint', x: 1, y: 1, r: 0.15 },
    ],
    links: [{ kind: 'bone', a: 0, b: 1, locked: true }],
  }
  const x = new Evolution(b, { ...cfg, mode: 'both' })
  for (let i = 0; i < 4; i++) {
    const g = x.next()
    assert.equal(g.diversity, 0)
    assert.ok(Math.abs(g.best.fitness) < 1e-5)
    for (const c of g.population) assert.deepEqual(c.body, b)
  }
})
test('a new asymmetric design learns, exports intact and survives modification on an unseen track', () => {
  const b: Body = {
    name: '偏心五连杆',
    color: '#0088cc',
    hz: 1.23,
    nodes: [
      { x: -0.98, y: 0.14, r: 0.14, kind: 'grip' },
      { x: -0.42, y: 0.82, r: 0.13, kind: 'joint' },
      { x: 0.34, y: 0.71, r: 0.11, kind: 'joint' },
      { x: 0.93, y: 0.12, r: 0.12, kind: 'grip' },
      { x: 0.16, y: 1.29, r: 0.16, kind: 'joint', mass: 1.28 },
    ],
    links: [
      { a: 0, b: 1, kind: 'bone' },
      { a: 1, b: 2, kind: 'bone' },
      { a: 2, b: 3, kind: 'bone' },
      { a: 0, b: 2, kind: 'muscle', amp: 0.09 },
      { a: 1, b: 3, kind: 'muscle', amp: 0.1, feedback: 0.14 },
      { a: 4, b: 1, kind: 'spring' },
      { a: 4, b: 2, kind: 'muscle', amp: 0.13 },
    ],
  }
  const e = new Evolution(b, cfg)
  const first = e.next()
  let g = first
  for (let i = 0; i < 8; i++) g = e.next()
  assert.ok(g.best.fitness > first.baseline!.fitness + 0.5)
  const modified = parseBody(share(g.best.body))
  assert.deepEqual(simulate(modified, cfg.track, cfg.duration), g.best.result)
  const unknown = wild(492081)
  modified.nodes[3].r = 0.17
  modified.nodes[4].mass = 0.75
  const r = simulate(modified, unknown, cfg.duration)
  assert.ok(r.stable && Number.isFinite(r.distance))
  const branch = new Evolution(modified, { ...cfg, track: unknown, seed: cfg.seed + 1 }).next()
  assert.deepEqual(branch.baseline!.result, r)
  assert.ok(branch.best.fitness >= r.distance)
})
test('contact feedback changes gait after landing and survives design sharing', () => {
  const a = structuredClone(presets[5])
  const b = structuredClone(a)
  for (const l of b.links) if (l.kind === 'muscle') l.feedback = -0.35
  assert.deepEqual(simulate(a, cfg.track, 0.01), simulate(b, cfg.track, 0.01))
  assert.notEqual(simulate(a, cfg.track, 3).distance, simulate(b, cfg.track, 3).distance)
  assert.deepEqual(simulate(parseBody(share(b)), cfg.track, 3), simulate(b, cfg.track, 3))
})
