import test from 'node:test'
import { strict as assert } from 'node:assert'
import type { Body, Track } from '../src/core'
import { parseBody, share } from '../src/model'
import { Sim, STEP, simulate } from '../src/sim/physics'
import { presets } from '../src/sim/presets'
import { height, tracks, wild } from '../src/sim/tracks'
import { stressBody } from './physics-cases'

function bar(dx: number, r: number, rpm?: number): Body {
  const nodes = [0, dx].map((x) => ({
    x,
    y: 0,
    r,
    kind: rpm == null ? ('joint' as const) : ('wheel' as const),
    rpm,
  }))
  return { name: '试验杆', color: '#808080', nodes, links: [{ a: 0, b: 1, kind: 'bone' }], hz: 1 }
}
function advance(s: Sim, seconds: number) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) s.step()
}

test('deterministic terrain, start line, linear interpolation and cache boundaries', () => {
  assert.deepEqual(wild(123), wild(123))
  assert.notEqual(height(wild(123), 11), height(wild(124), 11))
  const course = wild(123),
    reference = height(course, 4.5)
  for (let s = 1; s <= 50; s++) height(wild(s), 4.5)
  assert.equal(height(course, 4.5), reference)
  for (const t of [...tracks, course]) {
    assert.equal(height(t, 0), 0)
    assert.equal(height(t, 1.6), 0)
    for (let i = -1300; i < 2000; i += 4) {
      const a = height(t, i / 5),
        b = height(t, (i + 1) / 5),
        c = height(t, (i + 0.5) / 5)
      assert.ok(Math.abs(c - (a + b) * 0.5) < 1e-10)
    }
  }
})

test('symmetrical bar accelerates under gravity, settles and cannot move itself', () => {
  const b = bar(1, 0.2)
  const s = new Sim(b, tracks[0]),
    y0 = s.cy
  s.step()
  assert.ok(Math.abs((y0 - s.cy) / STEP ** 2 - 9.81) < 1e-8)
  advance(s, 12)
  assert.ok(Math.abs(s.cx) < 1e-9 && Math.abs(s.cy - 0.2) < 1e-9)
  assert.equal(s.result().energy, 0)
  assert.equal(s.result().jump, 0)
  assert.ok(s.touch.every(Boolean))
})

test('rolling speed matches radius × angular speed, respects drive direction and traction', () => {
  for (const rpm of [-120, 0, 30, 60, 120]) {
    const b = bar(1, 0.2, rpm)
    const s = new Sim(b, tracks[0])
    advance(s, 5)
    const x = s.cx
    advance(s, 1)
    assert.ok(Math.abs(s.cx - x - ((rpm * Math.PI) / 30) * 0.2) < 0.006)
    assert.equal(Math.sign(s.angle[0]), Math.sign(rpm))
    assert.equal(s.result().jump, 0)
    assert.equal(s.result().energy > 0, rpm !== 0)
    const air = simulate(b, { ...tracks[0], friction: 0 }, 6)
    assert.ok(Math.abs(air.distance) < 1e-8)
  }
})

test('airborne muscles cannot produce thrust from internal forces', () => {
  // In zero gravity the symmetric horizontal actuator opens and closes freely.
  const b = bar(1, 0.125)
  b.links[0] = { kind: 'muscle', a: 0, b: 1, phase: 1.1, amp: 0.38 }
  const s = new Sim(b, { ...tracks[0], gravity: 0 })
  let min = Infinity,
    max = 0
  for (let k = 0; k < 1200; k++) {
    s.step()
    assert.equal(s.touch[0] + s.touch[1], 0)
    const d = s.x[1] - s.x[0]
    min = Math.min(min, d)
    max = Math.max(max, d)
  }
  assert.ok(Math.abs(s.cx) < 1e-8 && min < 0.68 && max > 1.32)
  assert.ok(s.result().energy > 0 && s.result().jump === 0)
})

test('broad passive frames spawn clear of peaks and disc corners without a launch impulse', () => {
  for (const [d, r, t] of [
    [5.8, 0.06, tracks[6]],
    [5.4, 0.36, tracks[2]],
    [5.9, 0.25, wild(321)],
  ] as const) {
    const b = bar(d, r)
    if (t.id === 'stairs') b.nodes[0].mass = 0.5
    const s = new Sim(b, t),
      y0 = s.cy
    for (let i = 0; i < 2; i++) {
      for (let k = -50; k <= 50; k++) {
        const dx = (k * r) / 50
        const q = height(t, s.x[i] + dx) + Math.sqrt(Math.max(0, r * r - dx * dx))
        assert.ok(s.y[i] >= q + 0.01799)
      }
    }
    for (let x = s.x[0]; x < s.x[1]; x += 0.02) assert.ok(s.cy > height(t, x) + 0.024)
    s.step()
    assert.ok(Math.abs(s.cy - y0 + t.gravity * STEP ** 2) < 1e-9)
    assert.ok(t.wind < 0 ? s.cx < 0 && s.cx > -0.0001 : Math.abs(s.cx) < 1e-7)
    advance(s, 5)
    assert.ok(s.result().jump < 0.03 && s.result().stable)
  }
})

test('liftoff metric tracks unsupported ascent rather than a valley under the vehicle', () => {
  const b = presets[1],
    t = tracks[5],
    s = new Sim(b, t)
  const y0 = s.cy
  let clearance = 0
  for (let i = 0; i < 1200; i++) {
    s.step()
    clearance = Math.max(clearance, s.cy - height(t, s.cx) - y0)
  }
  assert.ok(clearance > 0.6 && s.result().jump < 0.24)
  assert.ok(simulate(presets[2], t, 10).jump > 1)
})

test('preset trajectories replay exactly after sharing, with bounded rail errors and ground penetration', () => {
  for (const b of presets) {
    const original = structuredClone(b)
    const restored = parseBody(share(b))
    for (const t of [...tracks, wild(36589)]) {
      const s = new Sim(restored, t)
      for (let k = 0; k < 1200; k++) {
        s.step()
        for (let i = 0; i < b.nodes.length; i++) {
          const penetration = height(t, s.x[i]) + b.nodes[i].r - s.y[i]
          assert.ok(penetration < 0.02)
        }
        for (const l of b.links)
          if (l.kind === 'bone') {
            const p = b.nodes[l.a],
              q = b.nodes[l.b]
            const rest = Math.hypot(p.x - q.x, p.y - q.y)
            const d = Math.hypot(s.x[l.a] - s.x[l.b], s.y[l.a] - s.y[l.b])
            assert.ok(Math.abs(d - rest) < 0.035)
          }
      }
      assert.ok(s.result().stable && s.result().energy > 0)
      assert.deepEqual(s.result(), simulate(b, t, 10))
      if (t.id === 'flat') assert.ok(s.cx > 1)
    }
    assert.deepEqual(b, original)
  }
})

test('hero alternates weight-bearing legs, stays upright and moves for one uninterrupted minute', () => {
  const s = new Sim(presets[0], tracks[0])
  let left = 0,
    right = 0
  for (let i = 0; i < 7200; i++) {
    s.step()
    if (s.touch[5] && !s.touch[6]) left++
    if (s.touch[6] && !s.touch[5]) right++
    assert.ok(s.y[0] > 0.7 && s.y[1] > 0.63)
  }
  assert.ok(s.result().stable && s.cx > 20)
  assert.ok(left > 600 && right > 600)
})

test('an initially interpenetrating frame is rejected even outside the editor', () => {
  const b = bar(0.17, 0.28)
  assert.throws(() => parseBody(share(b)))
  assert.equal(simulate(b, tracks[0], 2).stable, false)
})

test('maximal trusses remain finite with alternating weights, high frequencies and saturated actuators', () => {
  for (let id = 0; id < 20; id++) {
    const b = parseBody(share(stressBody(id)))
    assert.ok(b.nodes.length === 24 && b.links.length === 60)
    for (const t of [tracks[0], tracks[5], tracks[6], wild(id)] as Track[]) {
      const r = simulate(b, t, 2)
      assert.ok(r.stable && Number.isFinite(r.distance + r.energy + r.jump))
      if (id < 8) assert.equal(r.energy, 0)
    }
  }
})
