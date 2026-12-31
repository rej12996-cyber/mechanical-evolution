import type { Track } from '../core'

/** Positive gravity points down. Wind is the horizontal air speed (m/s). */
const course = (
  id: string,
  name: string,
  desc: string,
  gravity: number,
  friction: number,
  wind: number,
  seed: number,
): Track => ({ id, name, desc, gravity, friction, wind, seed })

export const tracks: Track[] = [
  course('flat', '起跑工场', '平直的高抓地跑道，适合观察步态和测量极速。', 9.81, 1, 0, 1),
  course('dune', '赤砂丘陵', '长短交替的缓坡，留意越过坡顶后的落脚点。', 9.81, 0.86, 0, 2),
  course('stairs', '阶梯矿井', '逐级攀升的台阶，小轮容易卡在坡脚。', 9.81, 1.12, 0, 3),
  course('ice', '雾凇冰原', '摩擦力极低。控制蹬地力度，避免空转。', 9.81, 0.16, 0, 4),
  course('wind', '风洞长廊', '顶风穿越波浪跑道，轻巧的机体容易被吹退。', 9.81, 1, -8, 5),
  course('moon', '月海环坑', '低重力下的环形坑，起跳后很难快速落地。', 1.62, 0.9, 0, 6),
  course('ridge', '断齿山脊', '高低不一的尖脊，考验底盘间隙与悬挂。', 9.81, 1.18, 0, 7),
  course('climb', '云端坡道', '坡度逐渐加大的长上坡，先找到足够的牵引力。', 9.81, 1.04, 0, 8),
  course('vault', '试炼熔谷', '重力增强，连续的深沟和陡坎没有固定节奏。', 12.5, 1, -1, 9),
]

/** Integer mixing makes the course a pure function of its seed and position. */
function sample(i: number, s: number) {
  let x = (Math.imul(i, 0x1b873593) + s) | 0
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

export function wild(seed: number): Track {
  const s = seed >>> 0
  return course(
    'wild',
    '未知地形',
    '由种子决定的陌生赛道，检验跨地形适应性。',
    +(6 + 7 * sample(-1, s)).toFixed(2),
    +(0.53 + 0.61 * sample(-2, s)).toFixed(2),
    -Math.round(4 * sample(-3, s)),
    s,
  )
}

// All tracks are polylines through these samples. Collision and rendering use
// the same interpolation, including on the negative x side and beyond the cache.
export const RES = 5
export const OFFSET = 120 * RES
const size = OFFSET + 180 * RES + 2
function point(t: Track, i: number): number {
  if (i <= 8) return 0
  const j = i - 8,
    x = j / RES
  switch (t.id) {
    case 'dune':
      return 0.265 * Math.sin(1.21 * x) + 0.085 * Math.sin(3.59 * x)
    case 'stairs': {
      const k = Math.floor((j + 3) / 5)
      return 0.15 * k + 0.04 * (k % 3) + 0.05 * Math.sin(0.5 * k)
    }
    case 'ice':
      return 0.065 * Math.sin(1.1 * x) + 0.026 * Math.sin(3.2 * x)
    case 'wind':
      return 0.145 * Math.sin(x) * Math.sin(x * 0.65)
    case 'moon':
      return -0.51 * Math.sin(0.79 * x) ** 4 - 0.13 * Math.sin(2.36 * x)
    case 'ridge': {
      const k = Math.floor(j / 9),
        z = j % 9
      return (0.39 + 0.31 * sample(k, t.seed)) * Math.max(0, 1 - Math.abs(z - 4) / 3)
    }
    case 'climb':
      return 0.31 * x - 1.7 * (1 - Math.exp(-x * 0.118)) + 0.046 * Math.sin(2.8 * x)
    case 'vault': {
      const k = Math.floor(j / 11),
        z = j % 11
      return (
        (sample(k, t.seed) > 0.49 ? 1 : -1) *
        (0.3 + 0.33 * sample(k, t.seed + 17)) *
        Math.min(z / 3, (11 - z) / 3, 1)
      )
    }
    case 'wild': {
      let y = 0
      for (const len of [4, 9, 18]) {
        const k = Math.floor(j / len),
          z = (j % len) / len
        const a = k ? sample(k, t.seed + len) - 0.5 : 0
        const b = sample(k + 1, t.seed + len) - 0.5
        y += (a + (b - a) * (0.5 - 0.5 * Math.cos(z * Math.PI))) * (0.16 + 0.037 * len)
      }
      return y
    }
    default:
      return 0
  }
}

export class Terrain {
  readonly flat: boolean
  readonly ys = new Float64Array(size)
  readonly slopes = new Float64Array(size)
  readonly ny = new Float64Array(size)
  readonly ceiling = new Float64Array(size)
  readonly bridge = new Float64Array(size)
  private readonly track: Track
  constructor(track: Track) {
    this.track = { ...track }
    this.flat = track.id === 'flat'
    for (let i = 0; i < size; i++) {
      this.ys[i] = point(track, i - OFFSET)
      if (i) {
        const m = (this.slopes[i - 1] = (this.ys[i] - this.ys[i - 1]) * RES)
        this.ny[i - 1] = 1 / Math.sqrt(1 + m * m)
      }
    }
    const end = (this.slopes[size - 1] = (point(track, size - OFFSET) - this.ys[size - 1]) * RES)
    this.ny[size - 1] = 1 / Math.sqrt(1 + end * end)
    for (let i = 2; i < size - 3; i++) {
      this.ceiling[i] = Math.max(...this.ys.subarray(i - 2, i + 4))
    }
    // Conservative height bound for struts shorter than 8 metres.
    // Skip scanning terrain vertices when the entire edge is overhead.
    for (let i = 0; i < size; i++) {
      let high = this.ys[i]
      for (let j = i + 1; j <= i + 41 && j < size; j++) high = Math.max(high, this.ys[j])
      this.bridge[i] = i + 41 < size ? high : Infinity
    }
  }
  at(i: number) {
    return i >= 0 && i < size ? this.ys[i] : point(this.track, i - OFFSET)
  }
  height(x: number) {
    if (this.flat || x <= 1.6) return 0
    const u = x * RES + OFFSET,
      i = Math.floor(u)
    const a = this.at(i)
    return a + (u - i) * (this.at(i + 1) - a)
  }
}

const cache = new Map<string, Terrain>()
export function terrain(track: Track) {
  const id = track.id + '.' + track.seed
  let t = cache.get(id)
  if (!t) {
    if (cache.size >= 40) cache.delete(cache.keys().next().value!)
    t = new Terrain(track)
    cache.set(id, t)
  }
  return t
}

export function height(track: Track, x: number) {
  return terrain(track).height(x)
}
