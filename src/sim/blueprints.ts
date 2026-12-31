import type { Body, Part, Link } from '../core'
// Optional workshop blueprints earned from expeditions. Their actuators use
// the same oscillator and physical limits as every player-designed organism.
const bot = (name: string, color: string, hz: number, nodes: Part[], links: Link[]): Body => ({
  name,
  color,
  hz,
  nodes,
  links,
})
const pin = (x: number, y: number, r = 0.1, kind: Part['kind'] = 'joint', rpm?: number): Part => ({
  x,
  y,
  r,
  kind,
  rpm,
})
const bar = (a: number, b: number): Link => ({ a, b, kind: 'bone' })
const elastic = (a: number, b: number): Link => ({ a, b, kind: 'spring' })
const piston = (a: number, b: number, phase: number, amp = 0.24, feedback = 0): Link => ({
  a,
  b,
  phase,
  amp,
  feedback,
  kind: 'muscle',
})
function rotor() {
  const nodes = [pin(0, 1.25, 0.21)],
    links: Link[] = []
  for (let i = 0; i < 7; i++) {
    const t = (i * 2 * Math.PI) / 7
    nodes.push(pin(Math.cos(t), 1.25 + Math.sin(t), 0.143, 'grip'))
    links.push(piston(0, i + 1, Math.PI * 2 - t, 0.37, -0.1), elastic(i + 1, ((i + 1) % 7) + 1))
  }
  return bot('日冕', '#F96A47', 1.6, nodes, links)
}
export const blueprints = [
  {
    need: 1,
    desc: '抓地足与单轮交替支撑。能让它跳过矿井的台阶吗？',
    body: bot(
      '远行鹤',
      '#64FFD4',
      1.74,
      [
        pin(0.44, 1.54, 0.18),
        pin(-0.2, 1.38),
        pin(0.24, 0.88),
        pin(-0.54, 0.66),
        pin(0.88, 0.53),
        pin(-0.91, 0.15, 0.15, 'grip'),
        pin(0.66, 0.24, 0.24, 'wheel', 40),
        pin(-0.94, 1.04, 0.11),
      ],
      [
        bar(0, 1),
        bar(0, 2),
        bar(1, 2),
        bar(1, 3),
        bar(3, 5),
        piston(2, 3, Math.PI * 2 - 1.6),
        piston(1, 5, Math.PI * 2 - 3.1, 0.19, 0.18),
        bar(2, 4),
        bar(4, 6),
        piston(0, 4, Math.PI * 2 - 4),
        elastic(2, 6),
        bar(7, 1),
        elastic(7, 3),
      ],
    ),
  },
  { need: 5, desc: '七条放射状的腿共享节律，每条腿都能根据触地调整相位。', body: rotor() },
  {
    need: 12,
    desc: '长行程悬挂和驱动轮。试着提高转速，让前轮在坡顶保持抓地。',
    body: bot(
      '巡山甲',
      '#EBD9A5',
      0.84,
      [
        pin(0.82, 0.88, 0.165),
        pin(-0.19, 1.17, 0.14),
        pin(-0.92, 0.7),
        pin(0.03, 0.57),
        pin(-1.23, 0.32, 0.32, 'wheel', 88),
        pin(1.14, 0.31, 0.31, 'wheel', 84),
        pin(-0.46, 0.22, 0.22, 'wheel', 95),
        pin(0.44, 0.22, 0.22, 'wheel', 90),
      ],
      [
        bar(0, 1),
        bar(1, 2),
        bar(2, 3),
        bar(0, 3),
        bar(1, 3),
        bar(2, 4),
        bar(0, 5),
        elastic(4, 6),
        elastic(5, 7),
        bar(6, 3),
        bar(7, 3),
        elastic(6, 7),
        elastic(2, 6),
        elastic(0, 7),
      ],
    ),
  },
  {
    need: 20,
    desc: '分段式机身配备四组足垫。探索活塞间的相位差，让波从头传向尾。',
    body: bot(
      '潮汐兽',
      '#B992FF',
      2.1,
      [
        pin(1.43, 0.93, 0.19),
        pin(0.57, 1.16, 0.11),
        pin(-0.44, 1.06, 0.12),
        pin(-1.33, 0.82, 0.11),
        pin(1.7, 0.15, 0.15, 'grip'),
        pin(0.48, 0.15, 0.15, 'grip'),
        pin(-0.49, 0.15, 0.15, 'grip'),
        pin(-1.62, 0.15, 0.15, 'grip'),
        pin(0.95, 0.61),
        pin(0.04, 0.67),
        pin(-0.92, 0.56),
      ],
      [
        bar(0, 1),
        bar(1, 2),
        bar(2, 3),
        bar(0, 8),
        bar(1, 8),
        bar(1, 9),
        bar(2, 9),
        bar(2, 10),
        bar(3, 10),
        bar(0, 4),
        bar(1, 5),
        bar(2, 6),
        bar(3, 7),
        piston(8, 4, 0),
        piston(8, 5, 0.6),
        piston(10, 6, 1.2),
        piston(10, 7, 1.8),
        elastic(8, 9),
        elastic(9, 10),
      ],
    ),
  },
]
