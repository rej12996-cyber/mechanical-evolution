/** Reproducible campaign calibration; excludes prohibited designs even when a
 *  later mutation changes the topology. "npx tsx tests/evolution-missions.ts"
 *  accepts an optional training seed, total generations, and starting stage. */
import { missions, restriction } from '../src/model'
import { Evolution, score } from '../src/sim/evolution'
import { simulate } from '../src/sim/physics'
import { presets } from '../src/sim/presets'
import type { Config } from '../src/core'

const [seed = 11023, rounds = 18, from = 1] = process.argv.slice(2).map(Number)
const size = 16
const fmt = (n: number) => +n.toFixed(2)
console.log({ seed, rounds, size, from, presets: presets.map((b) => b.name) })
for (const m of missions().slice(from - 1)) {
  const baseline: number[] = [],
    trained: number[] = [],
    half: number[] = []
  const detail: string[] = []
  for (const body of presets) {
    if (restriction(m, body)) continue
    const raw = score(simulate(body, m.track, m.duration), m.goal)
    baseline.push(raw)
    let top = raw,
      halfBest = raw
    for (const mode of ['brain', 'both'] as const) {
      const config: Config = {
        track: m.track,
        seed,
        duration: m.duration,
        size,
        goal: m.goal,
        mutation: 1,
        mode,
      }
      const e = new Evolution(body, config)
      for (let i = 0; i < rounds; i++) {
        const g = e.next()
        const c = g.population.find((c) => !restriction(m, c.body))
        if (c) top = Math.max(top, c.fitness)
        if (i < rounds / 2 && c) halfBest = Math.max(halfBest, c.fitness)
      }
    }
    trained.push(top)
    half.push(halfBest)
    detail.push(body.name + ' ' + [raw, halfBest, top].map(fmt).join('→'))
  }
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
  console.log(
    [
      m.title,
      'raw max',
      fmt(Math.max(...baseline)),
      'mid median-max',
      [med(half), Math.max(...half)].map(fmt).join('–'),
      'trained median-max',
      [med(trained), Math.max(...trained)].map(fmt).join('–'),
      'targets',
      m.limits.join('/'),
    ].join(' '),
  )
  console.log(detail.join('  '))
}
