import { type Pen, TAU, circle, halo, line, mix, mod, polygon, ramp, random, rect, ring } from './ink'
import { type Palette, W } from './sky'

/** Each zone gets its own silhouette and moving landmark. */
function mesa(c: Pen, p: Palette, x: number, y: number, k: number) {
  const r = random(Math.floor(x))
  const dark = mix(p.base, p.mid, 0.41),
    bright = mix(p.glow, p.mid, 0.55)
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  polygon(
    c,
    dark,
    -261,
    347,
    -124,
    187,
    -95,
    179,
    -79,
    118,
    -54,
    80,
    -53,
    57,
    -72,
    49,
    -68,
    12,
    -47,
    3,
    -11,
    1,
    -7,
    8,
    25,
    6,
    28,
    0,
    64,
    3,
    73,
    36,
    58,
    55,
    57,
    101,
    74,
    114,
    82,
    169,
    125,
    182,
    228,
    347,
  )
  c.clip()
  polygon(c, p.mid, -170, 241, -80, 28, -90, -7, 36, -7, 31, 38, 2, 78, 26, 152, 20, 206)
  polygon(c, bright, -100, 1, -48, -5, -39, 18, -46, 90, -59, 110, -56, 0)
  for (let i = 0; i < 16; i++) {
    const y = r() * 204
    polygon(
      c,
      i % 2 ? bright + '52' : p.base + '52',
      -121,
      y,
      115,
      y - 12,
      123,
      y - 8,
      -126,
      y + 3 + r() * 11,
    )
    if (i % 3 === 0) line(c, bright + '93', 1.6, -88, y, 121, y - 10)
  }
  c.restore()
}

function pine(c: Pen, x: number, y: number, h: number, col: string) {
  c.fillStyle = col
  c.beginPath()
  c.moveTo(x, y - h)
  for (const s of [1, -1]) {
    c.moveTo(x, y - h)
    for (let j = 1; j < 6; j++) {
      c.lineTo(x + s * h * (0.025 + j * 0.027), y - h * (0.8 - j * 0.142))
      c.lineTo(x + s * h * (j * 0.012), y - h * (0.88 - j * 0.142))
    }
    c.lineTo(x, y)
  }
  c.fill()
}

function caldera(c: Pen, p: Palette) {
  const dark = mix(p.mid, p.base, 0.58)
  const r = random(10583)
  c.save()
  c.translate(900, 257)
  halo(c, -4, 0, 241, '#ff641fb0')
  for (let i = 0; i < 42; i++) {
    const k = (i + 1) / 42
    circle(
      c,
      i % 3 === 0 ? p.mid + '72' : dark + '73',
      -9 + k * 136 + r() * 92 * k,
      -k * 277,
      15 + k * 155 * r(),
    )
  }
  polygon(
    c,
    dark,
    -589,
    408,
    -435,
    289,
    -295,
    242,
    -179,
    167,
    -86,
    45,
    -60,
    4,
    -24,
    0,
    26,
    11,
    67,
    7,
    133,
    99,
    151,
    151,
    260,
    229,
    384,
    322,
    496,
    359,
    602,
    413,
  )
  polygon(c, p.mid, -55, 3, -25, 2, 45, 52, 50, 118, 151, 178, 220, 294, 109, 230, 59, 176, 9, 89)
  polygon(c, p.mid, -89, 71, -87, 51, -177, 222, -299, 274, -252, 236, -215, 204)
  for (let i = 0; i < 7; i++) {
    const x = -61 + r() * 126,
      dx = x * (1.5 + r())
    const y = 68 + r() * 151
    const pts = [x, 7, x + dx * 0.18, y * 0.3, x + dx * 0.51, y * 0.51, x + dx * 0.59, y * 0.76, x + dx, y]
    line(c, p.signal + '89', 10, ...pts)
    line(c, mix(p.sun, p.signal, 0.45), 1 + r() * 4, ...pts)
  }
  line(c, p.sun, 7, -58, 5, -24, 0, 26, 10, 65, 6)
  halo(c, 3, 20, 112, '#ff7529c7')
  c.restore()
}

export function landmarks(c: Pen, p: Palette) {
  const r = random(82395)
  const dark = mix(p.base, p.mid, 0.5)
  if (p.id === 'vault') caldera(c, p)
  if (p.id === 'dune') {
    mesa(c, p, 255, 271, 1.83)
    mesa(c, p, 681, 339, 1.37)
    mesa(c, p, 1886, 346, 1.37)
    mesa(c, p, 2119, 238, 1.82)
    mesa(c, p, 2307, 345, 1.26)
  }
  if (p.id === 'ridge' || p.id === 'ice') {
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 320; i++) {
        const x = r() * W,
          y = 553 + j * 79 + Math.sin(x * 0.006 - j) * 52 + Math.cos(x * 0.018) * 16
        const col = j === 0 ? p.mid : dark
        pine(c, x, y, 18 + r() * (j ? 90 : 47), col)
        rect(c, col, x - 5, y - 6, 11, 154)
      }
  }
  if (p.id === 'climb' || p.id === 'ice') {
    const cloud = p.sun + (p.id === 'ice' ? '34' : '6a')
    for (let i = 0; i < 178; i++) {
      const x = r() * W,
        y = 528 + Math.sin(x * 0.008) * 27 + r() * 113
      const radius = 17 + 63 * r()
      c.fillStyle = cloud
      c.beginPath()
      c.ellipse(x, y, radius * 2, radius * 0.56, 0, 0, TAU)
      c.fill()
    }
    rect(c, ramp(c, 0, 525, 0, 713, p.sun + '00', p.glow + 'b1', p.sky + 'ed'), 0, 528, W, 247)
  }
  if (p.id === 'moon' || p.id === 'wild') {
    for (const [x, y, k] of [
      [706, 345, 1.1],
      [1694, 430, 0.67],
      [1921, 299, 1.27],
      [2235, 456, 0.67],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(k, k)
      polygon(c, dark, -42, 261, -15, 55, 11, 55, 43, 261)
      polygon(c, p.mid, -12, 61, -7, 62, -7, 221, -31, 255)
      rect(c, dark, -28, 98, 58, 9)
      c.rotate(x < 1200 ? 0.52 : -0.56)
      c.fillStyle = p.mid
      c.beginPath()
      c.arc(0, 0, 93, 0, Math.PI)
      c.fill()
      c.fillStyle = dark
      c.beginPath()
      c.ellipse(0, 0, 93, 22, 0, 0, TAU)
      c.fill()
      c.lineWidth = 3
      c.strokeStyle = mix(p.glow, p.mid, 0.6)
      c.stroke()
      line(c, p.mid, 4, -84, 0, -1, -64, 85, 0)
      rect(c, dark, -6, -71, 12, 18)
      circle(c, p.sun, 1, -68, 3)
      halo(c, 0, -68, 20, p.signal + 'dd')
      c.restore()
    }
  }
}

export function activity(c: Pen, p: Palette, t: number) {
  if (p.id === 'stairs' || p.id === 'ridge') {
    const col = mix(p.mid, p.base, 0.68)
    line(c, col, 2, 0, 431, 1960, 269, W, 431)
    line(c, col, 3, 0, 438, 1960, 276, W, 438)
    line(c, col, 7, 1960, 258, 1960, 648)
    line(c, col, 3, 1960, 268, 1887, 648)
    line(c, col, 3, 1960, 268, 2033, 648)
    for (let j = 0; j < 7; j++) {
      const x = mod((j * W) / 7 + t * 56, W)
      c.save()
      c.translate(x, 435 - 162 * (x <= 1960 ? x / 1960 : (W - x) / (W - 1960)))
      c.rotate(0.044 * Math.sin(t * 1.8 + j))
      line(c, col, 4, 0, 0, 0, 31)
      polygon(c, col, -19, 27, 19, 27, 15, 49, -15, 49)
      rect(c, p.signal, -14, 34, 28, 4)
      c.restore()
    }
  }
  if (p.id === 'wind') {
    for (const x of [521, 1310, 2150]) {
      const y = 403
      line(c, p.base, 5, x, y, x, y + 240)
      for (let j = 0; j < 9; j++) {
        const a = 6 * Math.cos(t * 8 - j * 0.72),
          b = 6 * Math.cos(t * 8 - (j + 1) * 0.72),
          h = 14 - j * 0.88
        const u = x - j * 13
        polygon(
          c,
          j % 2 ? '#ee612d' : p.sun,
          u,
          y + a - h,
          u - 14,
          y + b - h + 1,
          u - 14,
          y + b + h - 1,
          u,
          y + a + h,
        )
      }
    }
  }
  if (p.id === 'moon' || p.id === 'wild') {
    c.save()
    c.translate(mod(900 + t * 53, W), 122 + Math.cos(t * 0.42) * 21)
    c.rotate(t * 0.19)
    line(c, p.mid, 4, -39, 0, 39, 0)
    for (let i = 0; i < 2; i++) {
      rect(c, p.far, 15, -9, 38, 17)
      for (let j = 0; j < 4; j++) rect(c, p.base, 17 + j * 9, -7, 7, 13)
      c.rotate(Math.PI)
    }
    circle(c, p.mid, 0, 0, 12)
    ring(c, p.sun, 2, 0, 0, 9)
    halo(c, 0, 0, 20, p.signal + 'b7')
    c.restore()
  }
}
