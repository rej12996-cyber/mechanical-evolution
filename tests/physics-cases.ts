import type { Body, Part, Link } from '../src/core'

/** Deterministic, valid 24-node / 60-link stress cases, no imported presets.
 * Alternate mass limits, tightly packed joints, oversized and overactuated trusses. */
export function stressBody(id: number): Body {
  let state = (id + 31) >>> 0
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const choice = <T>(list: T[]): T => list[Math.floor(rand() * list.length)]
  const nodes: Part[] = []
  const links: Link[] = []
  const cell = [0.121, 0.28, 0.75, 1.54][id % 4]
  const mode = Math.floor(id / 4) % 5
  const passive = mode < 2
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      const r = cell < 0.25 ? 0.06 : Math.min(0.36, 0.48 * cell)
      const kind = choice<Part['kind']>(['joint', 'wheel', 'grip'])
      nodes.push({
        x: i * cell,
        y: j * cell,
        r: rand() < 0.65 ? r : 0.06,
        mass: rand() < 0.5 ? 0.5 : 2,
        kind,
        rpm: kind === 'wheel' && !passive ? choice([-120, 120]) : undefined,
      })
    }
  function add(a: number, b: number) {
    const p = nodes[a],
      q = nodes[b]
    if (
      a === b ||
      Math.hypot(p.x - q.x, p.y - q.y) > 6 ||
      links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))
    )
      return
    const kind =
      mode === 0
        ? 'bone'
        : mode === 1
          ? 'spring'
          : mode === 2
            ? 'muscle'
            : choice<Link['kind']>(['bone', 'spring', 'muscle'])
    links.push({
      a,
      b,
      kind,
      ...(kind === 'muscle'
        ? {
            phase: rand() * Math.PI * 2,
            freq: choice([0.5, 1, 2]),
            amp: 0.42,
            feedback: choice([-0.5, 0, 0.5]),
          }
        : {}),
    })
  }
  for (let i = 1; i < nodes.length; i++) add(i, i % 6 ? i - 1 : i - 6)
  while (links.length < 60) add(Math.floor(rand() * 24), Math.floor(rand() * 24))
  return { name: '应力测试', hz: 4, color: '#2727ff', nodes, links }
}
