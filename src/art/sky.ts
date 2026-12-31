import {
  type Pen,
  buffer,
  circle,
  clamp,
  halo,
  line,
  mix,
  mod,
  polygon,
  ramp,
  random,
  rect,
  ring,
} from './ink'

/** Design coordinates. Art is continuous across the left/right edges of each strip. */
export const W = 2560
export const H = 1080
export const horizon = 770
export interface Palette {
  id: string
  top: string
  sky: string
  glow: string
  sun: string
  far: string
  mid: string
  base: string
  steel: string
  signal: string
}
const scheme = (
  id: string,
  top: string,
  sky: string,
  glow: string,
  sun: string,
  far: string,
  mid: string,
  base: string,
  steel: string,
  signal: string,
): Palette => ({ id, top, sky, glow, sun, far, mid, base, steel, signal })
export const palettes: Record<string, Palette> = {
  flat: scheme(
    'flat',
    '#265675',
    '#72b8c4',
    '#ffe3aa',
    '#ffffdd',
    '#a2b4b6',
    '#608697',
    '#365465',
    '#142938',
    '#ffb836',
  ),
  dune: scheme(
    'dune',
    '#7c4d66',
    '#ed8f61',
    '#ffcc7f',
    '#fff6b3',
    '#dd8056',
    '#b0503f',
    '#723d46',
    '#322535',
    '#ff904c',
  ),
  stairs: scheme(
    'stairs',
    '#243049',
    '#605271',
    '#ff9982',
    '#ffe399',
    '#a07481',
    '#654c69',
    '#40344f',
    '#1e1c31',
    '#f67a4c',
  ),
  ice: scheme(
    'ice',
    '#0b254b',
    '#28658d',
    '#89e0f8',
    '#c3fff9',
    '#538eba',
    '#346185',
    '#1c426a',
    '#122342',
    '#80ebff',
  ),
  wind: scheme(
    'wind',
    '#284151',
    '#648691',
    '#d3e5dc',
    '#f3f7ea',
    '#84a1ae',
    '#557582',
    '#345060',
    '#152533',
    '#90edf0',
  ),
  moon: scheme(
    'moon',
    '#040c20',
    '#0a1833',
    '#545884',
    '#d8c7ff',
    '#626495',
    '#41436c',
    '#2a2e54',
    '#111631',
    '#928dff',
  ),
  ridge: scheme(
    'ridge',
    '#154866',
    '#4b98a2',
    '#d7e197',
    '#fff4be',
    '#8aa890',
    '#436e72',
    '#244b53',
    '#11272e',
    '#a6df6d',
  ),
  climb: scheme(
    'climb',
    '#3758a3',
    '#80bee0',
    '#fff7cd',
    '#ffffff',
    '#afcddf',
    '#768db9',
    '#455b85',
    '#1a304e',
    '#ffe072',
  ),
  vault: scheme(
    'vault',
    '#2b1728',
    '#8c3041',
    '#ff7941',
    '#ffdf86',
    '#ac4138',
    '#752c3a',
    '#421932',
    '#1d172b',
    '#ff562e',
  ),
  wild: scheme(
    'wild',
    '#262953',
    '#695692',
    '#f7a0af',
    '#ffdaa8',
    '#a177a0',
    '#714e86',
    '#412c5e',
    '#211c38',
    '#f48bca',
  ),
}

/** Deliberately streaked edges, like dry gouache on the horizon. */
function cloud(c: Pen, x: number, y: number, w: number, h: number, color: string, r: () => number) {
  c.save()
  c.translate(x, y)
  c.scale(w / 300, h / 95)
  const tops: number[] = []
  const m = 4 + Math.floor(r() * 5)
  for (let j = 0; j < m; j++) {
    const a = j / (m - 1),
      f = Math.sin(Math.PI * a)
    const x = a * 240,
      k = f * (0.55 + 0.45 * r())
    tops.push(x, -k * 60 - r() * 9, x + 8, -k * 75 - r() * 15, x + 31, -k * 76 - r() * 11)
  }
  polygon(
    c,
    color,
    -87,
    0,
    -4,
    -10,
    34,
    -24,
    -1,
    -19,
    ...tops,
    295,
    -8,
    251,
    -6,
    322,
    -2,
    206,
    -2,
    218,
    4,
    -37,
    6,
    60,
    2,
  )
  for (let j = 0; j < 13; j++) {
    const x = r() * 290 - 85,
      y = r() * 30 - 18,
      k = 12 + r() * 104
    polygon(c, color, x, y, x + k, y - r() * 4, x + k * 1.2, y + 1)
  }
  c.restore()
}

function moon(c: Pen, x: number, y: number, r: () => number) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.23)
  c.scale(1, 0.25)
  ring(c, '#d7d8fe57', 23, 0, 0, 292)
  ring(c, '#ffffff40', 5, 0, 0, 316)
  c.scale(1, 4)
  const g = ramp(c, 66, -178, -66, 178, '#c7fff4', '#77b4df', '#38437b', '#17184c', '#0e1734')
  circle(c, g, 0, 0, 181)
  c.clip()
  for (let i = 0; i < 110; i++) {
    const x = r() * 360 - 180,
      y = r() * 330 - 165
    cloud(c, x, y, r() * 100, 6 + r() * 7, '#aadeff2e', r)
  }
  c.restore()
}

function aurora(c: Pen, r: () => number) {
  c.save()
  for (let i = 0; i < W; i += 2) {
    const y = 177 + 76 * Math.sin(i * 0.005) + 20 * Math.sin(i * 0.012),
      h = 190 + r() * 76
    const a = ramp(c, 0, y - h, 0, y, '#5ce1d000', '#4eb1f225', '#4cffd135', '#64fabc00')
    rect(c, a, i, y - h, 2, h)
  }
  c.restore()
}

let grain: HTMLCanvasElement | undefined
export function patina(c: Pen) {
  if (!grain) {
    const g = buffer(233, 257)
    const d = g.createImageData(233, 257)
    const r = random(7846)
    for (let i = 0; i < d.data.length; i += 4) {
      const u = r()
      d.data[i] = d.data[i + 1] = d.data[i + 2] = u > 0.5 ? 255 : 0
      d.data[i + 3] = Math.abs(u - 0.5) * 21
    }
    g.putImageData(d, 0, 0)
    grain = g.canvas
  }
  rect(c, c.createPattern(grain, 'repeat')!, 0, 0, c.canvas.width, c.canvas.height)
}

export function skyStrip(p: Palette, res = 1) {
  const c = buffer(W * res, 820 * res)
  c.scale(res, res)
  const r = random(789732 + p.id.length * 3)
  const night = p.id === 'moon' || p.id === 'ice'
  rect(c, ramp(c, 0, -60, 0, 685, p.top, p.sky, p.glow), 0, 0, W, 820)
  const [x, y, rad] = (
    {
      dune: [942, 353, 136],
      stairs: [1302, 294, 149],
      ice: [1660, 198, 55],
      wind: [768, 250, 76],
      ridge: [1109, 224, 115],
      vault: [1520, 356, 185],
      climb: [1381, 246, 93],
      wild: [1280, 228, 99],
    } as Record<string, number[]>
  )[p.id] ?? [1560, 265, 87]
  if (night) {
    for (let i = 0; i < 830; i++) {
      const x = r() * W,
        y = r() * 545
      circle(c, '#fcfffedb', x, y, 0.24 + r() ** 5 * 1.63)
      if (i % 17 === 0) halo(c, x, y, 7, '#dff5fda0')
    }
    if (p.id === 'ice') aurora(c, r)
  }
  if (p.id === 'moon') moon(c, x + 96, y - 48, r)
  else {
    halo(c, x, y, 618, p.glow + 'aa')
    halo(c, x, y, 311, p.sun + 'b6')
    halo(c, x, y, 129, p.sun + 'fc')
    circle(c, p.sun, x, y, rad)
    ring(c, p.sun + '5b', 1.5, x, y, rad * 1.14)
    ring(c, p.sun + '35', 1.2, x, y, rad * 1.54)
    if (p.id === 'wild') {
      circle(c, '#54397d', x + 7, y - 9, rad - 1)
      ring(c, p.sun + '5e', 2, x + 7, y - 9, rad + 57)
    }
    for (let i = 0; i < 39; i++) {
      const x = r() * W,
        y = 38 + r() * 440,
        w = r() * 302 + 60
      polygon(c, p.sun + '39', x, y, x + w, y - 8, x + w * 0.59, y)
    }
    for (let i = 0; i < 11; i++) {
      const x = -30 + r() * W,
        y = 289 + r() * 165
      cloud(c, x, y, 180 + r() * 280, 30 + r() * 74, p.sun + '93', r)
    }
    // A few broad horizontal masses frame the empty flight corridor.
    for (const [x, y, w, h] of [
      [-50, 149, 421, 170],
      [331, 291, 382, 122],
      [822, 195, 257, 75],
      [1680, 257, 439, 83],
      [2030, 164, 435, 152],
      [2323, 337, 357, 126],
      [1190, 321, 489, 59],
    ]) {
      const u = p.id === 'flat' ? x : mod(x + r() * 530, W),
        v = p.id === 'flat' ? y : y + r() * 97 - 40
      const size = p.id === 'wind' || p.id === 'dune' || p.id === 'vault' ? 0.28 : p.id === 'climb' ? 1.6 : 1
      cloud(c, u, v, w, h * size, p.sun + 'd9', r)
      cloud(c, u + 30, v + 8, w * 0.9, h * 0.61 * size, mix(p.sky, p.glow, 0.46) + 'aa', r)
    }
    polygon(c, p.sun + 'ae', 486, 238, 1060, 95, 1060, 97)
    polygon(c, p.sun + '85', 622, 211, 1048, 104, 1049, 105)
  }
  if (res === 1) patina(c)
  return c.canvas
}

/**
 * Piecewise-linear summit silhouette with multi-scale ridge perturbations.
 * The longer faces point toward the valley, then break up into light shards.
 */
export function massif(
  c: Pen,
  p: Palette,
  peaks: number[],
  base: string,
  seed: number,
  detail: number,
  fog: string,
) {
  const r = random(seed)
  const rock = p.id === 'ridge' || p.id === 'vault' || p.id === 'moon' || p.id === 'stairs'
  const snow = p.id === 'ice' || p.id === 'climb' || p.id === 'flat'
  const roughness = (p.id === 'dune' ? 0.38 : rock ? 1.43 : 1) * detail
  const count = 640
  const summit: number[] = []
  const profile: number[] = []
  const face: number[] = []
  const n = peaks.length - 1
  for (let i = 0; i <= count; i++) {
    const a = (i / count) * n,
      k = Math.min(n - 1, Math.floor(a)),
      u = a - k
    const f = peaks[k + 1] - peaks[k]
    const noise =
      Math.sin((i * Math.PI) / 32) * 15 +
      Math.sin((i * Math.PI) / 8) * 5 +
      Math.sin((i * Math.PI) / 20) * 9 +
      (r() - 0.5) * 10
    const y = peaks[k] + f * u + noise * roughness
    summit.push(y)
    face.push(clamp(f / 125, -1, 1))
    profile.push((i * W) / count, y)
  }
  polygon(c, base, ...profile, W, 925, 0, 925)
  c.save()
  c.clip()
  for (let i = 0; i < count; i += 3) {
    const x = (i * W) / count,
      y = summit[i]
    const flank = face[i] * (x < 1560 ? 1 : -1)
    const lit = mix(base, flank >= 0 ? p.glow : p.steel, Math.abs(flank) * 0.36 * r())
    const shift = (face[i] + (r() - 0.5)) * detail
    const len = (r() * 130 + 20) * detail
    polygon(
      c,
      lit,
      x,
      y - 18,
      x + 19,
      y - 12,
      x + 20 + shift * len,
      y + len,
      x - 27 + shift * len * 0.4,
      y + len * 0.61,
    )
    if (snow && y < 438 && r() < 0.55) {
      const color = mix(base, p.sun, 0.36 + r() * 0.41)
      polygon(
        c,
        color,
        x - 10,
        y - 12,
        x + 28,
        y - 14,
        x + 13 + shift * 15,
        y + 7,
        x + 11 + shift * 25,
        y + 17 + r() * 27,
        x + 6,
        y + 5,
        x - 8,
        y + 8,
      )
    }
    if (rock && r() < 0.49) line(c, p.steel + '2d', r() * 6, x, y, x + shift * 14, y + 110)
  }
  c.restore()
  const min = Math.min(...peaks)
  rect(
    c,
    ramp(c, 0, min, 0, Math.max(...peaks) + 92, fog + '00', fog + '45', fog + 'dd'),
    0,
    min,
    W,
    925 - min,
  )
}

export function distantStrip(p: Palette, res = 1) {
  const c = buffer(W * res, 925 * res)
  c.scale(res, res)
  const large = p.id === 'ridge' || p.id === 'stairs'
  const crags = [548, 369, 232, 422, 348, 474, 387, 291, 366, 410, 466, 395, 477, 319, 169, 371, 548]
  const hills = [464, 340, 403, 337, 471, 396, 401, 309, 428, 413, 494, 462, 393, 357, 384, 346, 464]
  const plains = [561, 484, 430, 521, 452, 536, 572, 469, 508, 556, 536, 589, 514, 421, 466, 543, 561]
  const basin = [548, 473, 409, 368, 511, 545, 590, 551, 594, 568, 618, 585, 515, 492, 371, 487, 548]
  const glacier = [357, 266, 393, 316, 341, 486, 380, 272, 201, 354, 299, 449, 461, 371, 298, 437, 357]
  const dunes = [504, 522, 562, 554, 531, 474, 499, 547, 580, 531, 490, 504, 534, 568, 571, 542, 504]
  const distant =
    p.id === 'ice' || p.id === 'climb'
      ? glacier
      : large
        ? crags
        : p.id === 'dune' || p.id === 'moon'
          ? plains
          : hills
  massif(c, p, distant, p.far, 103, 0.94, p.glow)
  massif(c, p, large ? basin : p.id === 'dune' ? dunes : plains, p.mid, 311, 1.3, mix(p.glow, p.mid, 0.28))
  return c.canvas
}

export function glider(c: Pen, p: Palette, t: number) {
  c.save()
  c.translate(mod(1160 + 19 * t, W), 186 + Math.sin(t * 0.34) * 7)
  c.scale(0.66, 0.66)
  const dark = mix(p.steel, p.sky, 0.38),
    lit = mix(p.glow, p.sky, 0.4)
  polygon(c, dark, -87, -12, -55, -24, 30, -27, 66, -18, 85, -6, 91, 1, 77, 12, 23, 19, -54, 16, -89, 4)
  polygon(c, lit, -80, -11, -55, -23, 30, -26, 66, -17, 85, -6, 72, -9, 10, -13, -56, -11, -84, -6)
  polygon(c, p.sun + 'bd', -65, -18, -56, -23, 30, -26, 65, -17, 29, -22, -42, -20)
  polygon(c, dark, -80, -1, -103, -28, -87, -27, -58, -5, -67, 4, -92, 19, -104, 18)
  line(c, p.signal, 3, -69, -12, -69, 10)
  line(c, p.signal, 3, -60, -13, -60, 13)
  line(c, dark, 2, -31, 12, -19, 26, 24, 26, 42, 12)
  polygon(c, p.steel, -28, 24, 32, 24, 28, 34, -19, 34)
  rect(c, p.sun, 13, 26, 12, 3)
  if (Math.sin(t * 4) > 0.18) halo(c, -103, -22, 12, '#ff571e')
  c.restore()
}
