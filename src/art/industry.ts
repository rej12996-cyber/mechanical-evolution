import { type Pen, TAU, buffer, circle, halo, line, mix, mod, polygon, ramp, random, rect, ring } from './ink'
import { type Palette, W, massif } from './sky'
import { activity, landmarks } from './landmarks'

/** Latticework, rooftop ducts and gantries. All dimensions are in design pixels. */
function truss(c: Pen, x: number, y: number, w: number, h: number, paint: string) {
  const n = Math.max(1, Math.floor(h / w))
  for (let i = 1; i <= n; i++) {
    const a = y + ((i - 1) * h) / n,
      b = y + (i * h) / n
    line(c, paint, 1.7, x, a, x + w, b, x, b, x + w, a)
  }
  rect(c, paint, x - 1, y, 3, h)
  rect(c, paint, x + w - 2, y, 3, h)
}
function crane(c: Pen, x: number, y: number, s: number, p: Palette, paint: string) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  truss(c, -6, 0, 13, 165, paint)
  truss(c, -4, -45, 9, 44, paint)
  polygon(c, paint, -58, -4, 150, -4, 144, 4, -58, 4)
  polygon(c, paint, -10, -13, 23, -13, 23, 8, -10, 8)
  rect(c, paint, -56, -12, 33, 31)
  rect(c, p.sun, 12, -11, 8, 6)
  rect(c, paint, 97, -3, 10, 14)
  line(c, paint, 1.5, 98, 1, 98, 79, 103, 79, 103, 1)
  rect(c, paint, 94, 77, 14, 6)
  line(c, paint, 2, -52, -4, 0, -46, 82, -4)
  line(c, paint, 1.4, 0, -46, 141, -4)
  line(c, paint, 1.2, -44, -17, -30, -17, -30, -5)
  rect(c, p.signal, 0, -48, 3, 4)
  c.restore()
}

function spire(c: Pen, p: Palette, x: number, y: number, paint: string, w: number) {
  const lit = mix(p.glow, paint, 0.71),
    bright = mix(p.glow, paint, 0.46)
  c.save()
  c.translate(x, y)
  c.scale(w / 46, w / 46)
  polygon(c, paint, -23, 0, -16, -81, -20, -125, -14, -153, 10, -153, 18, -125, 15, -90, 24, 0)
  polygon(c, lit, 1, 0, -1, -125, 1, -149, 10, -149, 17, -125, 15, -90, 23, 0)
  polygon(c, bright, -20, -125, -14, -152, -8, -152, -13, -125)
  rect(c, paint, -24, -126, 46, 8)
  rect(c, paint, -18, -155, 31, 6)
  rect(c, paint, -1, -165, 2, 11)
  rect(c, p.signal, -2, -167, 4, 3)
  for (let i = 0; i < 5; i++) rect(c, paint, -24 + 2 * i, -130, 1.4, 7)
  line(c, paint, 1, -24, -131, 21, -131, 21, -125)
  for (let i = 0; i < 3; i++) rect(c, bright, -16, -116 + i * 12, 5, 7)
  rect(c, paint, -20, -81, 39, 4)
  rect(c, lit, -17, -72, 3, 55)
  rect(c, paint, 18, -63, 9, 63)
  c.restore()
}

function station(c: Pen, p: Palette, x: number, y: number, scale: number, seed: number) {
  const r = random(seed),
    paint = mix(p.mid, p.base, 0.68),
    lit = mix(p.mid, p.glow, 0.26)
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  if (p.id !== 'moon') {
    spire(c, p, -33, 20, paint, 54)
    spire(c, p, -92, 4, paint, 31)
  } else {
    for (let i = 0; i < 3; i++) {
      const x = i * 64 - 90
      circle(c, paint, x, 0, 50)
      ring(c, lit, 1.5, x, 0, 44)
      rect(c, paint, x - 6, -89, 4, 52)
      rect(c, p.signal, x - 6, -89, 4, 5)
    }
  }
  crane(c, 79, -64, 0.8, p, paint)
  truss(c, 32, -93, 9, 120, paint)
  line(c, paint, 3, 37, -91, 37, -167)
  rect(c, p.signal, 35, -166, 4, 4)
  for (let i = 0; i < 14; i++) {
    const x = -170 + i * 24,
      w = 23 + r() * 56,
      h = r() * 55 + 14
    const base = mix(p.base, p.mid, r() * 0.74)
    rect(c, base, x, -h, w, h + 98)
    rect(c, lit, x, -h, w, 1.8)
    rect(c, paint, x, -h, w * 0.32, h + 98)
    rect(c, base, x + w * 0.5, -h - 9, w * 0.25, 10)
    for (let j = 0; j < 3; j++) {
      rect(c, r() < 0.45 ? p.glow : p.mid, x + 4 + 7 * j, -h + 5, 4, 2)
      if (r() < 0.42) rect(c, base, x + 3 + 8 * j, -h - 18 - r() * 23, 1.3, 44)
    }
  }
  c.restore()
}
function viaduct(c: Pen, p: Palette) {
  const dark = mix(p.base, p.mid, 0.29)
  for (let i = 0; i < W; i += 128) {
    polygon(
      c,
      dark,
      i,
      604,
      i + 44,
      604,
      i + 34,
      619,
      i + 29,
      619,
      i + 30,
      746,
      i + 12,
      746,
      i + 13,
      619,
      i + 9,
      619,
    )
    rect(c, p.mid, i + 26, 619, 3, 91)
    line(c, dark, 5, i + 26, 652, i + 61, 602)
    line(c, dark, 5, i + 144, 652, i + 115, 602)
    line(c, dark, 2, i + 3, 609, i + 3, 577, i + 23, 577)
    line(c, dark, 1.5, i + 3, 568, i + 22, 577)
    line(c, dark, 1, i + 19, 577, i + 77, 582, i + 148, 577)
    if (i % 384 === 0) rect(c, p.signal, i + 1, 567, 4, 3)
  }
  rect(c, dark, 0, 596, W, 13)
  rect(c, p.mid, 0, 600, W, 4)
  rect(c, dark, 0, 590, W, 2)
  for (let i = 0; i < W; i += 16) rect(c, dark, i, 592, 1.4, 6)
}

export function industryStrip(p: Palette, res = 1) {
  const c = buffer(W * res, 970 * res)
  const r = random(54326)
  c.scale(res, res)
  landmarks(c, p)
  // Low plains with a far shipping terminal and arrival crane.
  for (let i = 0; i < 100; i++) {
    const x = r() * W,
      w = 10 + r() * 39,
      h = 7 + (1 + Math.sin(x * 0.009)) * r() * 45
    const b = mix(p.mid, p.far, r() * 0.8)
    rect(c, b, x, 598 - h, w, h + 62)
    rect(c, b, x + 6, 585 - h, 8, 17)
    if (i % 4 === 0) rect(c, b, x + w * 0.3, 564 - h, 1.7, 41)
  }
  const sparse = ['dune', 'climb', 'moon', 'ridge', 'ice', 'vault'].includes(p.id)
  if (!sparse) {
    station(c, p, 216, 559, 0.46, 401)
    station(c, p, 1236, 561, 0.56, 38)
    station(c, p, 1650, 560, 0.34, 11)
    station(c, p, 1963, 553, 0.53, 610)
  }
  station(c, p, 604, 602, sparse ? 0.68 : 1.28, 81)
  station(c, p, 2213, 594, sparse ? 0.74 : 1.4, 77)
  viaduct(c, p)
  rect(c, ramp(c, 0, 489, 0, 697, p.glow + '00', p.glow + '5f'), 0, 489, W, 210)
  massif(
    c,
    p,
    [561, 626, 597, 555, 590, 651, 624, 676, 647, 666, 637, 643, 675, 632, 591, 588, 561],
    p.base,
    875,
    0.64,
    p.mid,
  )
  return c.canvas
}

function rotor(c: Pen, p: Palette, x: number, y: number, s: number, t: number, phase: number) {
  const dark = mix(p.mid, p.base, 0.66),
    lit = mix(p.mid, p.glow, 0.48)
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  polygon(c, dark, -4, 0, 4, 0, 12, 295, -10, 295)
  polygon(c, lit, 2, 0, 4, 0, 12, 295, 3, 295)
  rect(c, dark, -7, 88, 14, 6)
  rect(c, dark, -9, 201, 18, 4)
  rect(c, dark, -20, -7, 26, 14)
  rect(c, lit, -20, -8, 24, 2)
  const omega = p.id === 'wind' ? 1.5 : 0.37
  c.rotate(t * omega + phase)
  for (let i = 0; i < 3; i++) {
    c.rotate(TAU / 3)
    polygon(c, dark, 1, 1, -4, -18, -7, -49, 4, -146, 7, -148, 5, -58, 6, -29, 4, -17, 4, 0)
    polygon(c, lit, -6, -46, 4, -146, 1, -69, -3, -31)
    polygon(c, p.signal, 2, -126, 7, -126, 7, -114, 1, -114)
  }
  circle(c, dark, 0, 0, 11)
  circle(c, lit, 0, -1, 6)
  c.restore()
}
function aerial(c: Pen, p: Palette, x: number, y: number, s: number, t: number) {
  const dark = mix(p.base, p.mid, 0.38)
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  truss(c, -8, -154, 16, 154, dark)
  for (let i = 0; i < 4; i++) {
    const y = -154 + i * 34
    rect(c, dark, -19, y, 38, 6)
    rect(c, dark, -12, y - 4, 24, 4)
    line(c, dark, 1.6, -14, y + 4, -8, y + 14)
  }
  line(c, dark, 4, 0, -154, 0, -226)
  rect(c, dark, -8, -192, 16, 21)
  c.save()
  c.translate(0, -158)
  c.rotate(Math.sin(t * 0.41) * 0.43)
  polygon(c, dark, -22, -39, 6, -23, 25, 15, 8, 9, -8, -3, -18, -15)
  line(c, dark, 2, -17, -36, 27, -57, 21, 7)
  circle(c, dark, 27, -57, 4)
  c.restore()
  if (Math.sin(t * 5) > 0.2) {
    halo(c, 0, -225, 21, '#ff7138ce')
    circle(c, '#fff696', 0, -225, 3)
  }
  c.restore()
}

export function machines(c: Pen, p: Palette, time: number) {
  activity(c, p, time)
  if (['flat', 'wind', 'climb'].includes(p.id)) {
    rotor(c, p, 818, 488, 0.62, time, 1.7)
    rotor(c, p, 951, 415, 0.92, time, 3.1)
    rotor(c, p, 1820, 486, 0.57, time, 0.8)
    rotor(c, p, 1994, 407, 0.91, time, 1.4)
    if (p.id === 'wind' || p.id === 'climb') {
      rotor(c, p, 1410, 452, 0.89, time, 0.1)
      rotor(c, p, 1587, 497, 0.48, time, 2.4)
    }
  } else if (p.id === 'stairs' || p.id === 'vault') {
    crane(c, 954, 511, 0.96, p, p.mid)
    aerial(c, p, 1860, 680, 1.19, time)
  }
  if (p.id !== 'climb' && p.id !== 'ridge' && p.id !== 'dune') {
    aerial(c, p, 394, 646, 1.27, time)
    aerial(c, p, 2310, 646, 1.21, time)
  }
  c.save()
  c.translate(mod(1250 + time * 78, W + 210) - 210, 594)
  for (let i = 0; i < 3; i++) {
    const x = i * 61
    polygon(c, p.base, x, 2, x, -8, x + 4, -13, x + 49, -13, x + 59, -6, x + 59, 2)
    rect(c, p.mid, x + 3, -3, 55, 2)
    for (let j = 0; j < 6; j++) rect(c, p.glow, x + 6 + j * 7, -9, 5, 3)
  }
  halo(c, 180, -3, 16, p.sun + 'bc')
  c.restore()
}

function post(c: Pen, p: Palette, x: number, y: number, h: number) {
  const dark = mix(p.base, p.steel, 0.61),
    warm = mix(p.signal, p.base, 0.35)
  rect(c, dark, x - 5, y, 12, h)
  rect(c, p.base, x + 1, y, 4, h)
  rect(c, dark, x - 18, y + 6, 35, 8)
  rect(c, dark, x - 24, y + 38, 50, 6)
  rect(c, dark, x - 16, y - 6, 4, 14)
  rect(c, dark, x + 12, y - 6, 4, 14)
  rect(c, warm, x - 4, y + 11, 6, 13)
  line(c, dark, 4, x - 17, y + 7, x, y + 26, x + 17, y + 7)
  for (let i = 0; i < 5; i++) rect(c, dark, x - 9, y + 51 + i * 9, 14, 3)
  rect(c, dark, x - 14, y + 48, 6, 45)
  rect(c, dark, x - 10, y + h - 56, 18, 77)
}

export function foregroundStrip(p: Palette, res = 1) {
  const c = buffer(W * res, 690 * res),
    r = random(11881)
  c.scale(res, res)
  c.translate(0, -395)
  const dark = mix(p.base, p.steel, 0.61)
  const pillars = ['dune', 'moon', 'climb', 'ridge', 'ice', 'wild'].includes(p.id)
    ? [
        [0, 609],
        [632, 549],
        [1430, 637],
        [2090, 572],
        [W, 609],
      ]
    : [
        [0, 530],
        [478, 432],
        [1083, 548],
        [1615, 583],
        [2124, 441],
        [W, 530],
      ]
  for (let i = 1; i < pillars.length; i++) {
    const [x, y] = pillars[i - 1],
      [a, b] = pillars[i]
    post(c, p, x, y, 320)
    for (let j = 0; j < 3; j++) {
      c.strokeStyle = dark
      c.lineWidth = j === 0 ? 2 : 1
      c.beginPath()
      c.moveTo(x, y + j * 15)
      c.quadraticCurveTo((x + a) / 2, (y + b) / 2 + 74 + j * 27, a, b + j * 15)
      c.stroke()
    }
  }
  post(c, p, W, 530, 320)
  // Service yard, concrete barriers, stacked containers and rim-lit rocks.
  for (let i = 0; i < 8; i++) {
    const x = i * 320
    const y = 710 - r() * 36
    for (let j = 0; j < 4; j++) {
      const u = x + j * 74,
        v = y + r() * 28
      const b = mix(p.steel, p.base, 0.49 + r() * 0.41)
      rect(c, b, u, v, 73, 54)
      rect(c, p.mid, u + 2, v, 69, 2)
      for (let k = 1; k < 9; k++) rect(c, dark, u + k * 7 + 1, v + 5, 2, 29)
      rect(c, j === 1 ? p.signal : p.mid, u + 56, v + 7, 10, 3)
    }
    line(c, dark, 3, x, 690, x + 320, 690)
    line(c, dark, 2, x, 707, x + 320, 707)
    for (let j = 0; j < 8; j++) rect(c, dark, x + j * 40, 687, 4, 81)
  }
  const rock: number[] = []
  for (let x = 0; x <= W; x += 8) rock.push(x, 721 + r() * 10 + Math.sin(x * 0.042) * 4)
  polygon(c, dark, ...rock, W, 1085, 0, 1085)
  rect(
    c,
    ramp(c, 0, 420, 0, 906, p.glow + '00', p.glow + '1c', p.glow + '35', p.glow + '13', p.glow + '00'),
    0,
    420,
    W,
    486,
  )
  return c.canvas
}
