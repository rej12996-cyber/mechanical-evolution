import type { Body, Goal, Track } from '../core'
import { simulate } from './physics'
import { score } from './evolution'

export type ValidationJob = {
  current: Body
  original: Body
  mass: number
  goal: Goal
  duration: number
  courses: Track[]
}
export type Reading = number | null
export type Observation = { current: Reading; original: Reading; altered: Reading }

// An independent worker receives only two design snapshots and five courses.
// No population, evolutionary random stream or persistence interface is shared.
self.onmessage = ({ data }: MessageEvent<ValidationJob>) => {
  const { current, original, goal, duration, mass, courses } = data
  const altered = structuredClone(current)
  altered.nodes[0].mass = mass
  for (const track of courses) {
    const run = (body: Body): Reading => {
      const result = simulate(body, track, duration)
      return result.stable ? score(result, goal) : null
    }
    const row: Observation = { current: run(current), original: run(original), altered: run(altered) }
    self.postMessage(row)
  }
}
