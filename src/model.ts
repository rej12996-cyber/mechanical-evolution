import type { Body, Config, Goal, Part, Link, Track, Result } from './core'
import { tracks, wild } from './sim/tracks'
export const goals: Record<Goal, string> = { distance: '向前位移', jump: '腾跃高度', efficiency: '能效里程' }
export const colors = [
  '#FFB536',
  '#55E2B6',
  '#78C6FF',
  '#FF795B',
  '#C397FF',
  '#F795CC',
  '#E8ECED',
  '#AADD52',
  '#FD5542',
  '#00DBFF',
  '#FFD97C',
]
export const kinds = {
  joint: '转轴',
  grip: '抓地足',
  wheel: '电机轮',
  bone: '刚杆',
  spring: '弹簧',
  muscle: '活塞',
}
export const uid = () => crypto.randomUUID()
export const seed = () => Math.floor(100000 + Math.random() * 899999)
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b))
export function bounds(body: Body) {
  const ns = body.nodes
  if (!ns.length) return { cx: 0, cy: 0, w: 2, h: 1.5 }
  const l = Math.min(...ns.map((n) => n.x - n.r)),
    r = Math.max(...ns.map((n) => n.x + n.r))
  const t = Math.max(...ns.map((n) => n.y + n.r)),
    b = Math.min(...ns.map((n) => n.y - n.r))
  return { cx: (l + r) / 2, cy: (t + b) / 2, w: r - l, h: t - b }
}
export const active = (b: Body) =>
  b.nodes.some((n) => n.kind === 'wheel') || b.links.some((l) => l.kind === 'muscle')
export function issue(b: Body) {
  if (b.nodes.length < 2) return '至少放置两个节点，再用连杆连接它们'
  const connected = new Set([0])
  for (let i = 0; i < b.nodes.length; i++)
    for (const { a, b: c } of b.links) {
      if (connected.has(a) || connected.has(c)) {
        connected.add(a)
        connected.add(c)
      }
    }
  if (connected.size !== b.nodes.length) return '仍有独立的部件，用连杆把所有节点连成一个整体'
  return ''
}
export function geometry(b: Body) {
  if (b.nodes.length > 24 || b.links.length > 60) return '单台机械最多容纳 24 个节点、60 根连杆'
  const box = bounds(b)
  if (box.w > 9 || box.h > 9) return '机体的宽度和高度均需小于 9 米'
  for (const [i, n] of b.nodes.entries()) {
    if (Math.max(Math.abs(n.x), Math.abs(n.y)) > 100) return '已超出工坊范围'
    for (const q of b.nodes.slice(i + 1))
      if (Math.hypot(n.x - q.x, n.y - q.y) < n.r + q.r - 1e-7) return '节点不可重叠，请把它们分开'
  }
  for (const { a, b: c } of b.links) {
    const p = b.nodes[a],
      q = b.nodes[c],
      d = Math.hypot(p.x - q.x, p.y - q.y)
    if (d < 0.1 - 1e-8 || d > 6.001) return '连杆长度应在 0.1 至 6 米之间'
  }
  return ''
}
export function removeNode(b: Body, i: number) {
  b.nodes.splice(i, 1)
  b.links = b.links
    .filter((l) => l.a !== i && l.b !== i)
    .map((l) => ({ ...l, a: l.a > i ? l.a - 1 : l.a, b: l.b > i ? l.b - 1 : l.b }))
}
export function share(body: Body) {
  return JSON.stringify({ game: '机械进化论', format: 1, body }, null, 2)
}
export function parseBody(raw: string): Body {
  function assert(ok: boolean): asserts ok {
    if (!ok) throw Error('作品格式不正确或参数超出范围')
  }
  function num(v: number, l: number, h: number) {
    assert(Number.isFinite(v) && v >= l && v <= h)
    return v
  }
  assert(raw.length < 100000)
  const doc = JSON.parse(raw)
  assert(doc?.format === 1 && doc.game === '机械进化论')
  const b: Body = doc.body
  assert(Array.isArray(b.nodes) && Array.isArray(b.links) && b.nodes.length <= 24 && b.links.length <= 60)
  assert(typeof b.name === 'string' && typeof b.color === 'string' && /^#[0-9a-f]{6}$/i.test(b.color))
  const nodes: Part[] = b.nodes.map((n) => {
    assert(['joint', 'grip', 'wheel'].includes(n.kind))
    return {
      x: num(n.x, -100, 100),
      y: num(n.y, -100, 100),
      r: num(n.r, 0.06, 0.36),
      kind: n.kind,
      locked: !!n.locked,
      ...(n.mass == null ? {} : { mass: num(n.mass, 0.5, 2) }),
      ...(n.rpm == null ? {} : { rpm: num(n.rpm, -120, 120) }),
    }
  })
  const ids = new Set()
  const links: Link[] = b.links.map((l) => {
    assert(['bone', 'muscle', 'spring'].includes(l.kind))
    const { a, b } = l
    assert(Number.isInteger(a) && Number.isInteger(b) && !!nodes[a] && !!nodes[b] && a !== b)
    const id = Math.min(a, b) * 100 + Math.max(a, b)
    assert(!ids.has(id))
    ids.add(id)
    return {
      a,
      b,
      kind: l.kind,
      locked: !!l.locked,
      ...(l.amp == null ? {} : { amp: num(l.amp, 0.02, 0.42) }),
      ...(l.freq == null ? {} : { freq: num(l.freq, 0.5, 2) }),
      ...(l.phase == null ? {} : { phase: num(l.phase, -20, 20) }),
      ...(l.feedback == null ? {} : { feedback: num(l.feedback, -0.5, 0.5) }),
    }
  })
  const body = {
    name: b.name.trim().slice(0, 18) || '无名机械',
    color: b.color,
    hz: num(b.hz, 0.35, 4),
    nodes,
    links,
  }
  const msg = geometry(body) || issue(body)
  if (msg) throw Error(msg)
  return body
}
export type Family = {
  id: string
  name: string
  time: number
  config: Config
  body: Body
  parent?: { id: string; gen: number; rank: number }
  count: number
  best?: number
}
export type Model = { id: string; body: Body; from?: string }
export type RecordRun = { body: Body; score: number; result: Result }
export type Race = {
  track: Track
  entries: Body[]
  goal: Goal
  duration: number
  mission?: Mission
  returnTo: Page
}
export type Page = 'home' | 'workshop' | 'lab' | 'hangar' | 'race' | 'trials' | 'play'
export type Mission = {
  track: Track
  title: string
  hint: string
  goal: Goal
  limits: [number, number, number]
  restriction?: string
  duration: number
}
export function missions(): Mission[] {
  let d = new Date()
  let day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
  const create = (
    i: number,
    title: string,
    hint: string,
    limits: Mission['limits'],
    goal: Goal = 'distance',
    restriction?: string,
  ): Mission => ({ track: tracks[i] ?? wild(day), title, hint, limits, goal, restriction, duration: 10 })
  return [
    create(0, '第一次呼吸', '给它十秒钟，看看它愿意走多远。', [2, 10, 25]),
    create(1, '沙海行者', '在沙丘上找到节奏，让足端轮流抓地。', [2, 8, 16], 'distance', '禁用轮组'),
    create(2, '步步为营', '降低重心或让驱动轮更大，尝试翻过石阶。', [3, 11, 21]),
    create(3, '薄冰之上', '用最小的驱动消耗换取更远的距离。', [1, 6, 14.5], 'efficiency'),
    create(4, '逆风快递', '轻量组限定，试试精简传动结构。', [3, 12, 25], 'distance', '至多 5 个节点'),
    create(5, '引力弹弓', '利用低重力腾空，记录离地后重心的最大升高。', [0.4, 2, 7], 'jump'),
    create(6, '断脊巡游', '拒绝轮子。试试翻滚，或者像蛙一样跃过尖脊。', [1.6, 6, 14], 'distance', '禁用轮组'),
    create(7, '攀云计划', '以有限的能量登上斜坡，避免无效往复。', [0.9, 3, 8], 'efficiency'),
    create(8, '深谷远征', '对付高重力和不规则深坑，检验真正的全地形机体。', [2, 7, 15]),
    create(9, '每日远征', '每天一条新路线，同一天的所有玩家面对相同地形。', [3, 12, 22]),
  ]
}
export const missionId = (m: Mission) => m.track.id + '-' + m.track.seed
export const restriction = (m: Mission, b: Body) =>
  m.restriction === '禁用轮组'
    ? b.nodes.some((n) => n.kind === 'wheel')
    : !!m.restriction && b.nodes.length > 5
export const medal = (m: Mission, v: number) => m.limits.filter((n) => v >= n).length
export const podium = ['未达标', '铜牌', '银牌', '金牌']
export const unit = (g: Goal) => (g === 'efficiency' ? '分' : 'm')
export const label = (t: Track) => t.name + (t.id === 'wild' ? ' #' + t.seed : '')
export type Save = {
  draft: Body
  models: Model[]
  records: Record<string, RecordRun>
  music: number
  fx: number
  quality: number
  last?: string
}
