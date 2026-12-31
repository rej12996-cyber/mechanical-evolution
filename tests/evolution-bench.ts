/** Run with "npx tsx tests/evolution-bench.ts [generations] [size] [seconds] [seed]".
 *  Holdout terrain is first seen after evolution, never during selection.
 */
import type { Config, Generation } from '../src/core'
import { Evolution, score } from '../src/sim/evolution'
import { simulate } from '../src/sim/physics'
import { presets } from '../src/sim/presets'
import { tracks, wild } from '../src/sim/tracks'

const [gens = 10, size = 20, duration = 6, seed = 20261231] = process.argv.slice(2).map(Number)
const holdout = wild(391255)
const rows = []
const fmt = (v: number) => +v.toFixed(3)
for (let i = 0; i < presets.length + 4; i++) {
  const k = i - presets.length
  const body = presets[k < 0 ? i : [0, 2, 3, 6][k]]
  const config: Config = {
    track: k < 0 ? tracks[0] : tracks[[1, 5, 2, 3][k]],
    secondary: k === 0 ? tracks[0] : undefined,
    goal: k === 1 ? 'jump' : k === 3 ? 'efficiency' : 'distance',
    mutation: 1,
    mode: k < 0 ? 'brain' : 'both',
    duration,
    size,
    seed,
  }
  const start = performance.now()
  const run = new Evolution(body, config)
  const history: Generation[] = []
  for (let j = 0; j < gens; j++) history.push(run.next())
  const elapsed = performance.now() - start
  const first = history[0],
    last = history.at(-1)!,
    winner = last.best.body
  const scoreOnUnknown = (b: typeof body) => fmt(score(simulate(b, holdout, duration), config.goal))
  rows.push({
    body: body.name,
    course: config.track.id + (config.secondary ? '+flat' : ''),
    goal: config.goal,
    mode: config.mode,
    seedBody: fmt(first.baseline!.fitness),
    G1: fmt(first.best.fitness),
    final: fmt(last.best.fitness),
    holdoutSeed: scoreOnUnknown(body),
    holdoutFinal: scoreOnUnknown(winner),
    nodes: winner.nodes.length,
    invalid: history
      .flatMap((g) => g.population)
      .filter((c) => !c.result.stable || c.secondary?.stable === false).length,
    msPerGen: fmt(elapsed / gens),
  })
}
console.log({ gens, size, duration, seed, holdoutSeed: holdout.seed })
console.table(rows)
