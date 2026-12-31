/** Paired experiments. Holdout tracks are never used by Evolution itself. */
import type { Body, Config, Generation } from '../src/core'
import { Evolution } from '../src/sim/evolution'
import { simulate } from '../src/sim/physics'
import { presets } from '../src/sim/presets'
import { tracks, wild } from '../src/sim/tracks'

const seeds = [11, 103, 2701, 5723, 9901]
const hidden = [391255, 492081, 957113, 33862, 271828].map(wild)
const stimuli = [presets[0], presets[2], presets[3]]
const duration = 6,
  size = 20,
  rounds = 12
const mean = (x: number[]) => x.reduce((a, b) => a + b) / x.length
const f = (v: number) => +v.toFixed(3)
function evaluate(b: Body) {
  return hidden.map((t) => {
    const r = simulate(b, t, duration)
    if (!r.stable) throw new Error('Unstable holdout: ' + t.seed)
    return r.distance
  })
}
console.log({
  seeds,
  hidden: hidden.map((t) => t.seed),
  stimuli: stimuli.map((b) => b.name),
  duration,
  size,
  rounds,
})
for (const variant of ['fixed', 'joint', 'joint+second']) {
  const base: number[] = [],
    train: number[] = [],
    initial: number[] = [],
    unknown: number[] = [],
    d0: number[] = [],
    dL: number[] = []
  const held0: number[] = [],
    held1: number[] = [],
    elapsed: number[] = [],
    modified: number[] = []
  let unstable = 0,
    topologyChanged = 0,
    learnedFeedback = 0
  for (const b of stimuli)
    for (const seed of seeds) {
      const cfg: Config = {
        track: tracks[0],
        secondary: variant === 'joint+second' ? tracks[1] : undefined,
        goal: 'distance',
        mutation: 1,
        mode: variant === 'fixed' ? 'brain' : 'both',
        seed,
        duration,
        size,
      }
      const start = performance.now()
      const e = new Evolution(b, cfg)
      let g: Generation = e.next()
      base.push(g.baseline!.fitness)
      d0.push(g.diversity)
      initial.push(g.best.fitness)
      for (let i = 0; i < rounds; i++) {
        if (i) g = e.next()
        unstable += g.population.filter((c) => !c.result.stable || c.secondary?.stable === false).length
      }
      elapsed.push((performance.now() - start) / rounds)
      train.push(g.best.fitness)
      dL.push(g.diversity)
      const winner = g.best.body
      topologyChanged += +(winner.nodes.length !== b.nodes.length || winner.links.length !== b.links.length)
      learnedFeedback += +winner.links.some((l) => l.kind === 'muscle' && l.feedback)
      const untrained = evaluate(b),
        trained = evaluate(winner)
      held0.push(...untrained)
      held1.push(...trained)
      unknown.push(mean(trained) - mean(untrained))
      const changed = structuredClone(winner)
      changed.nodes[0].mass = Math.min(2, (changed.nodes[0].mass ?? 1) * 1.25)
      modified.push(...evaluate(changed))
    }
  console.log(variant, {
    baseline: f(mean(base)),
    generation1: f(mean(initial)),
    final: f(mean(train)),
    gainedFromFirst: train.filter((d, i) => d > initial[i]).length,
    initialDiversity: f(mean(d0)),
    finalDiversity: f(mean(dL)),
    held0: f(mean(held0)),
    held1: f(mean(held1)),
    improvedCases: held1.filter((d, i) => d > held0[i]).length,
    gainedOnAvg: unknown.filter((v) => v > 0).length,
    worstAverageDelta: f(Math.min(...unknown)),
    modifiedHeld: f(mean(modified)),
    topologyChanged,
    learnedFeedback,
    unstable,
    averageMsPerGeneration: f(mean(elapsed)),
  })
}
