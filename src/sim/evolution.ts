import type { Ancestor, Body, Candidate, Config, Generation, Goal, Link, Part, Result } from '../core'
import { simulate } from './physics'

const TAU = 2 * Math.PI
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const phase = (v: number) => ((v % TAU) + TAU) % TAU
const span = (p: Part, q: Part) => Math.hypot(q.x - p.x, q.y - p.y)
const matches = (l: Link, a: number, b: number) => (l.a === a && l.b === b) || (l.b === a && l.a === b)
const clone = (b: Body): Body => ({
  ...b,
  nodes: b.nodes.map((n) => ({ ...n })),
  links: b.links.map((l) => ({ ...l })),
})

/** One random stream per experiment. Neither frame timing nor spectator choices can affect it. */
class Dice {
  constructor(public state: number) {}
  unit() {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  int(n: number) {
    return Math.floor(this.unit() * n)
  }
  pick<T>(list: T[]) {
    return list[this.int(list.length)]
  }
  chance(p: number) {
    return this.unit() < p
  }
  normal() {
    return Math.sqrt(-2 * Math.log(1 - this.unit())) * Math.cos(TAU * this.unit())
  }
}

/** The fixed 200 J allowance keeps an idle, just-falling body from scoring infinity. */
export function score(r: Result, goal: Goal) {
  if (!r.stable || ![r.distance, r.jump, r.energy].every(Number.isFinite)) return -1000
  if (goal === 'jump') return r.jump
  if (goal === 'efficiency' && r.distance > 0) return r.distance / (1 + r.energy / 200)
  return r.distance
}

// Coarse behaviour-space cells for MAP-Elites style exploration. Negative/zero
// progress is retained, e.g. a backwards hopper may contain a useful actuator.
function niche(c: Candidate) {
  const { result: r, body: b } = c
  const profile = (v: Result) => [
    Math.round(v.speed * 8),
    Math.round(v.jump * 10),
    Math.round(3 * Math.log1p(v.energy / 30)),
  ]
  return [b.nodes.length, b.links.length, ...profile(r), ...(c.secondary ? profile(c.secondary) : [])].join(
    ',',
  )
}

/** A continuous display metric, separate from discrete archive cells.
 *  Pairwise distances stay informative even when every bin is occupied by
 *  one unique candidate. The compressed scales keep a single extraordinary
 *  leap or blocked, energy-hungry piston from dominating the chart. */
function diversity(population: Candidate[]) {
  const vector = (r: Result) => [
    r.speed / 1.5,
    Math.sqrt(Math.max(0, r.jump)) / 0.7,
    Math.log1p(r.energy / 100) / 1.8,
  ]
  const points = population
    .filter((c) => c.result.stable && c.secondary?.stable !== false)
    .map((c) => [
      ...vector(c.result),
      ...(c.secondary ? vector(c.secondary) : []),
      c.body.nodes.length / 3,
      c.body.links.length / 5,
    ])
  let sum = 0,
    pairs = 0
  for (let i = 0; i < points.length; i++)
    for (let j = 0; j < i; j++) {
      const a = points[i],
        b = points[j],
        n = a.length - 2
      let sq = 0
      for (let k = 0; k < n; k++) sq += (a[k] - b[k]) ** 2
      sq = sq / (n / 3) + (a[n] - b[n]) ** 2 + (a[n + 1] - b[n + 1]) ** 2
      sum += 1 - Math.exp(-Math.sqrt(sq))
      pairs++
    }
  return pairs ? sum / pairs : 0
}

function freshMuscle(a: number, b: number, d: Dice): Link {
  return { a, b, kind: 'muscle', phase: d.unit() * TAU, amp: 0.12 + d.unit() * 0.25, freq: 1 }
}

/** Check connectivity after tentative deletion. No reliance on the editor. */
function connected(n: number, links: Link[]) {
  const seen = new Set([0])
  for (const i of seen)
    for (const l of links) {
      if (l.a === i) seen.add(l.b)
      else if (l.b === i) seen.add(l.a)
    }
  return seen.size === n
}

function place(b: Body, i: number, p: Part) {
  if (Math.abs(p.x) > 100 || Math.abs(p.y) > 100) return false
  for (let j = 0; j < b.nodes.length; j++) {
    if (j === i) continue
    const q = b.nodes[j]
    if (span(p, q) < p.r + q.r + 0.012 || Math.abs(p.x - q.x) > 6 || Math.abs(p.y - q.y) > 6) return false
  }
  for (const l of b.links) {
    if (l.a !== i && l.b !== i) continue
    const len = span(p, b.nodes[l.a === i ? l.b : l.a])
    if (len > 3.5 || len < 0.2) return false
  }
  return true
}

function changeStructure(b: Body, d: Dice, strength: number): string | undefined {
  const { nodes, links } = b
  const fixed = new Set<number>()
  nodes.forEach((p, i) => {
    if (p.locked) fixed.add(i)
  })
  links.forEach((l) => {
    if (l.locked) {
      fixed.add(l.a)
      fixed.add(l.b)
    }
  })
  const movable = nodes.map((_, i) => i).filter((i) => !fixed.has(i))
  const mutable = links.filter((l) => !l.locked)
  if (!mutable.length && !movable.length) return
  const kind = d.unit()
  if (kind < 0.18 && movable.length && nodes.length < 24 && links.length < 60) {
    // Add a pivot plus one or two local links. In particular this can turn
    // a rigid starter with no motors into an articulated one.
    for (let k = 0; k < 8; k++) {
      const a = d.pick(movable),
        anchor = nodes[a]
      const theta = d.unit() * TAU,
        len = 0.4 + d.unit() * 0.85
      const p: Part = {
        x: anchor.x + len * Math.cos(theta),
        y: anchor.y + len * Math.sin(theta),
        r: 0.08 + d.unit() * 0.11,
        kind: d.chance(0.6) ? 'grip' : 'joint',
      }
      const i = nodes.length
      if (!place(b, i, p)) continue
      let second = -1,
        dist = 1.65
      for (let j = 0; j < i; j++) {
        const s = span(p, nodes[j])
        if (j !== a && !fixed.has(j) && s > 0.25 && s < dist) {
          second = j
          dist = s
        }
      }
      nodes.push(p)
      links.push(freshMuscle(a, i, d))
      if (second !== -1 && links.length < 60 && d.chance(0.8))
        links.push({ a: second, b: i, kind: d.chance(0.7) ? 'bone' : 'spring' })
      return '新生肢体'
    }
  }
  if (kind >= 0.18 && kind < 0.25 && nodes.length > 2) {
    // Only prune a terminal index so that existing locked node identities
    // and crossover addresses remain stable.
    const tail = nodes.length - 1
    const kept = links.filter((l) => l.a !== tail && l.b !== tail)
    if (!fixed.has(tail) && links.length - kept.length <= 2 && connected(tail, kept)) {
      nodes.pop()
      b.links = kept
      return '肢体退化'
    }
  }
  if (kind >= 0.25 && kind < 0.34 && links.length < 60 && movable.length >= 2) {
    for (let k = 0; k < 8; k++) {
      const a = d.pick(movable),
        c = d.pick(movable)
      if (a === c || links.some((l) => matches(l, a, c))) continue
      const len = span(nodes[a], nodes[c])
      if (len < 0.28 || len > 2.5) continue
      links.push(d.chance(0.7) ? freshMuscle(a, c, d) : { a, b: c, kind: 'spring' })
      return '新增连接'
    }
  }
  if (kind >= 0.34 && kind < 0.4 && mutable.length && links.length >= nodes.length) {
    const l = d.pick(mutable)
    const kept = links.filter((x) => x !== l)
    if (connected(nodes.length, kept)) {
      b.links = kept
      return '精简连接'
    }
  }
  if (mutable.length && (kind < 0.52 || !movable.length)) {
    const l = d.pick(mutable)
    links[links.indexOf(l)] =
      l.kind !== 'muscle' && d.chance(0.7)
        ? freshMuscle(l.a, l.b, d)
        : {
            a: l.a,
            b: l.b,
            kind: l.kind === 'bone' ? 'spring' : l.kind === 'spring' || d.chance(0.65) ? 'bone' : 'spring',
          }
    return '连接变异'
  }
  if (!movable.length) return
  const i = d.pick(movable),
    q = nodes[i]
  if (kind < 0.61) {
    q.kind = q.kind !== 'wheel' && d.chance(0.3) ? 'wheel' : q.kind === 'grip' ? 'joint' : 'grip'
    if (q.kind === 'wheel') q.rpm = d.unit() * 240 - 120
    else delete q.rpm
    return '触点变异'
  }
  if (kind < 0.7) {
    q.mass = clamp((q.mass ?? 1) + d.normal() * 0.22 * strength, 0.5, 2)
    return '配重变异'
  }
  for (let k = 0; k < 6; k++) {
    const p = { ...q }
    if (kind < 0.8) p.r = clamp(p.r + d.normal() * 0.045 * strength, 0.06, 0.36)
    else {
      p.x += d.normal() * 0.15 * strength
      p.y += d.normal() * 0.15 * strength
    }
    if (place(b, i, p)) {
      nodes[i] = p
      return kind < 0.8 ? '半径变异' : '骨架变异'
    }
  }
}

/** Exchange homologous control modules only. A different topology is never
 *  pasted by index over unrelated edges. Shape locks survive crossover. */
function crossover(b: Body, donor: Body, d: Dice) {
  let inherited = false
  if (d.chance(0.5)) {
    b.hz = donor.hz
    inherited = true
  }
  for (const l of b.links) {
    if (l.kind !== 'muscle' || !d.chance(0.55)) continue
    const r = donor.links.find((r) => r.kind === 'muscle' && matches(r, l.a, l.b))
    if (!r) continue
    inherited = true
    l.amp = r.amp ?? 0.2
    l.phase = r.phase ?? 0
    l.freq = r.freq ?? 1
    l.feedback = r.feedback ?? 0
  }
  b.nodes.forEach((p, i) => {
    const q = donor.nodes[i]
    if (p.kind === 'wheel' && q?.kind === 'wheel' && d.chance(0.5)) {
      p.rpm = q.rpm ?? 0
      inherited = true
    }
  })
  return inherited
}

// Controller clamps may produce exact copies, especially on full-speed wheels.
// Reuse a score only with identical geometry and genes, under the same config.
function identical(a: Body, b: Body) {
  if (a.hz !== b.hz || a.nodes.length !== b.nodes.length || a.links.length !== b.links.length) return false
  for (let i = 0; i < a.nodes.length; i++) {
    const p = a.nodes[i],
      q = b.nodes[i]
    if (
      p.x !== q.x ||
      p.y !== q.y ||
      p.r !== q.r ||
      p.mass !== q.mass ||
      p.kind !== q.kind ||
      p.rpm !== q.rpm ||
      p.locked !== q.locked
    )
      return false
  }
  for (let i = 0; i < a.links.length; i++) {
    const l = a.links[i],
      r = b.links[i]
    if (
      l.a !== r.a ||
      l.b !== r.b ||
      l.kind !== r.kind ||
      l.amp !== r.amp ||
      l.phase !== r.phase ||
      l.freq !== r.freq ||
      l.feedback !== r.feedback ||
      l.locked !== r.locked
    )
      return false
  }
  return true
}

function actuate(b: Body, d: Dice, strength: number, reset: boolean) {
  const muscles = b.links.filter((l) => l.kind === 'muscle')
  const wheels = b.nodes.filter((p) => p.kind === 'wheel')
  const n = muscles.length + wheels.length
  if (!n) return
  if (reset) {
    b.hz = 0.5 + d.unit() * 3.4
    const sharedRate = d.unit() * 240 - 120
    for (const p of wheels) p.rpm = d.chance(0.6) ? sharedRate : d.unit() * 240 - 120
    for (const l of muscles) {
      l.phase = d.unit() * TAU
      l.amp = 0.05 + d.unit() * 0.37
      l.freq = d.chance(0.84) ? 1 : d.pick([0.5, 1.5, 2])
      l.feedback = d.chance(0.62) ? 0 : d.unit() - 0.5
    }
    return
  }
  // Sparse single-gene steps still work on very large machines. Coherent
  // phase and wheel changes preserve timing between distant appendages.
  const chance = d.chance(0.5) ? 1 / n : 0.62
  const focus = d.int(n + (muscles.length ? 1 : 0))
  const offset = d.chance(0.18) ? d.normal() * strength * 0.6 : 0
  const wheelDelta = d.chance(0.42) ? d.normal() * strength * 28 : 0
  if (muscles.length && (focus === n || d.chance(0.3)))
    b.hz = clamp(b.hz + d.normal() * strength * 0.38, 0.35, 4)
  for (let i = 0; i < muscles.length; i++) {
    const l = muscles[i]
    if (offset) l.phase = phase((l.phase ?? 0) + offset)
    if (focus !== i && !d.chance(chance)) continue
    const gene = d.unit()
    if (gene < 0.6) l.phase = phase((l.phase ?? 0) + d.normal() * strength * 0.83)
    if (gene > 0.39 && gene < 0.8) l.amp = clamp((l.amp ?? 0.2) + d.normal() * strength * 0.085, 0.02, 0.42)
    if (gene >= 0.8 && gene < 0.94)
      l.feedback = clamp((l.feedback ?? 0) + d.normal() * strength * 0.19, -0.5, 0.5)
    if (gene >= 0.94)
      l.freq = d.chance(0.55)
        ? d.pick([0.5, 1, 1, 1.5, 2])
        : clamp((l.freq ?? 1) + d.normal() * strength * 0.12, 0.5, 2)
  }
  wheels.forEach((p, i) => {
    const delta = focus === i + muscles.length || d.chance(chance) ? d.normal() * strength * 28 : 0
    if (wheelDelta || delta) p.rpm = clamp((p.rpm ?? 0) + wheelDelta + delta, -120, 120)
  })
}

type Entry = { candidate: Candidate; at: Ancestor }

/** Synchronous, fully seeded algorithm. The worker is only a transport. */
export class Evolution {
  private seed: Body
  private cfg: Config
  private d: Dice
  private index = 0
  private stalled = 0
  private prev: Entry[] = []
  private archive = new Map<string, Entry>()
  constructor(body: Body, config: Config, resume?: Generation) {
    this.seed = clone(body)
    this.cfg = {
      ...config,
      size: clamp(Math.round(config.size), 2, 256),
      mutation: clamp(config.mutation, 0.2, 2.5),
    }
    this.d = new Dice(resume?.checkpoint?.state ?? config.seed)
    if (resume && resume.population.length) {
      this.index = resume.index
      this.stalled = resume.checkpoint?.stalled ?? 0
      this.prev = resume.population.map((candidate, i) => ({ candidate, at: [resume.index, i] }))
      for (const { at, candidate } of resume.checkpoint?.archive ?? this.prev) {
        const e = candidate ? { candidate, at } : this.prev[at[1]]
        if (e) this.archive.set(niche(e.candidate), e)
      }
    }
  }
  private evaluate(body: Body, origin: string, ancestor?: Ancestor, donor?: Ancestor): Candidate {
    const { track, secondary, duration, goal } = this.cfg
    const result = simulate(body, track, duration)
    const a = score(result, goal)
    const c: Candidate = { body, result, origin, ancestor, donor, fitness: a }
    if (secondary) {
      const second = (c.secondary = simulate(body, secondary, duration))
      const b = score(second, goal)
      c.fitness = a === -1000 || b === -1000 ? -1000 : 0.7 * Math.min(a, b) + 0.3 * Math.max(a, b)
    }
    return c
  }
  private tournament() {
    const n = this.prev.length,
      d = this.d
    return this.prev[Math.min(d.int(n), d.int(n), d.int(n), d.int(n))]
  }
  next(): Generation {
    const { size, mode, mutation } = this.cfg,
      d = this.d,
      prev = this.prev
    const population: Candidate[] = []
    const initial = !prev.length
    const archive = [...this.archive.values()]
    const stuck = Math.min(1, this.stalled / 10)
    let baseline: Candidate | undefined
    if (initial) {
      baseline = this.evaluate(clone(this.seed), '原始设计')
      population.push(baseline)
    } else {
      // Unchanged champions have identical evaluation conditions every time.
      // Retain results exactly and record the previous generation's rank.
      const keep = Math.min(prev.length, Math.max(1, Math.floor(size / 12)))
      for (let i = 0; i < keep; i++)
        population.push({ ...prev[i].candidate, origin: '精英保留', ancestor: prev[i].at, donor: undefined })
    }
    while (population.length < size) {
      const slot = population.length
      const reset = initial ? d.chance(0.72) : d.chance(0.045 + 0.17 * stuck)
      const explorer = !initial && slot > 2 && archive.length > 0 && d.chance(0.13 + 0.16 * stuck)
      const parent = initial
        ? undefined
        : explorer
          ? d.pick(archive)
          : slot <= 2 || d.chance(0.37)
            ? prev[0]
            : this.tournament()
      const body = clone(parent?.candidate.body ?? this.seed)
      let origin = reset ? '节律探索' : explorer ? '旁系变异' : '节律微调'
      let donor: Entry | undefined
      if (!initial && !reset && slot > 2 && d.chance(0.24)) {
        const other = this.tournament()
        if (other !== parent && crossover(body, other.candidate.body, d)) {
          donor = other
          origin = '节律重组'
        }
      }
      const active = body.links.some((l) => l.kind === 'muscle') || body.nodes.some((p) => p.kind === 'wheel')
      if (mode === 'both' && (!active || d.chance(0.43 + 0.12 * stuck)))
        origin = changeStructure(body, d, mutation) ?? origin
      const scale = !initial && slot === 1 ? 0.09 : d.chance(0.34) ? 0.28 : 1
      actuate(body, d, mutation * scale, reset)
      const source = parent?.candidate ?? baseline
      if (source && identical(body, source.body))
        population.push({ ...source, body, origin: '参数未变', ancestor: parent?.at, donor: undefined })
      else population.push(this.evaluate(body, origin, parent?.at, donor?.at))
    }
    population.sort((a, b) => b.fitness - a.fitness)
    const best = population[0]
    this.stalled = initial || best.fitness > prev[0].candidate.fitness + 1e-5 ? 0 : this.stalled + 1
    const index = ++this.index
    this.prev = population.map((candidate, i) => {
      const entry: Entry = { candidate, at: [index, i] }
      const key = niche(candidate)
      const prev = this.archive.get(key)
      if (candidate.fitness > -1000 && (!prev || candidate.fitness > prev.candidate.fitness)) {
        this.archive.delete(key)
        this.archive.set(key, entry)
      }
      return entry
    })
    // Keep memory bounded for hours-long runs. Evict least recently improved.
    while (this.archive.size > 2 * size) this.archive.delete(this.archive.keys().next().value!)
    // Save current-generation archive members as references. This also
    // restores object identity for the crossover self-parent check.
    const checkpoint = {
      state: d.state,
      stalled: this.stalled,
      archive: [...this.archive.values()].map((e) => (e.at[0] === index ? { at: e.at } : e)),
    }
    const mean = population.reduce((total, c) => total + c.fitness, 0) / size
    return { index, best, population, baseline, checkpoint, mean, diversity: diversity(population) }
  }
}
