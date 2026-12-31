import type { Camera, Track } from '../core'
import { RES, terrain } from '../sim/tracks'
import { type Pen, buffer, circle, clamp, line, mix, mod, path, polygon, ramp, random, rect } from './ink'
import { type Palette, W, H, distantStrip, glider, horizon, palettes, patina, skyStrip } from './sky'
import { foregroundStrip, industryStrip, machines } from './industry'

const panelWidth = 864,
  panelHeight = 540
function panels(p: Palette, res: number) {
  const c = buffer(panelWidth * res, panelHeight * res)
  c.scale(res, res)
  const r = random(348937)
  const lit = mix(p.base, p.mid, 0.54),
    dark = mix(p.steel, '#000711', 0.62)
  rect(c, p.steel, 0, 0, panelWidth, panelHeight)
  for (let i = 0; i < 3; i++) {
    const y = i * 180
    for (let j = -1; j < 5; j++) {
      const x = j * 216 + (i % 2) * 91
      const base = mix(dark, p.steel, 0.5 + r() * 0.46)
      polygon(
        c,
        base,
        x + 2,
        y + 10,
        x + 10,
        y + 2,
        x + 204,
        y + 2,
        x + 214,
        y + 12,
        x + 214,
        y + 166,
        x + 202,
        y + 178,
        x + 12,
        y + 178,
        x + 2,
        y + 168,
      )
      line(c, p.base + '88', 1.5, x + 2, y + 10, x + 10, y + 2, x + 204, y + 2, x + 214, y + 12)
      for (let k = 0; k < 4; k++) {
        const a = x + 11 + (k % 2) * 193,
          b = y + 12 + Math.floor(k / 2) * 155
        circle(c, lit, a, b, 2.7)
        circle(c, dark, a, b - 1, 2.3)
      }
      if ((i + j) % 3 === 0) {
        for (let k = 0; k < 8; k++) {
          const a = x + 44 + k * 16
          polygon(c, dark, a, y + 74, a + 7, y + 74, a - 5, y + 106, a - 12, y + 106)
          line(c, p.base + '73', 1.5, a - 12, y + 108, a - 5, y + 108, a + 8, y + 74)
        }
      } else if ((i + j) % 2 === 0) {
        rect(c, dark, x + 42, y + 77, 121, 26)
        for (let k = 0; k < 7; k++) {
          const a = x + 53 + k * 15
          polygon(
            c,
            k < 2 ? p.signal + '7b' : p.base,
            a,
            y + 81,
            a + 10,
            y + 81,
            a + 2,
            y + 99,
            a - 8,
            y + 99,
          )
        }
      }
    }
  }
  for (let i = 0; i < 720; i++) {
    const x = r() * panelWidth,
      y = r() * panelHeight
    line(c, lit + '26', r() * 1.4, x, y, x + 9 * r(), y - 4 * r())
  }
  if (res === 1) patina(c)
  return c.canvas
}

// LRU prevents visiting every biome from retaining full-size canvases indefinitely.
function landscape(p: Palette, res = 1) {
  return {
    sky: skyStrip(p, res),
    far: distantStrip(p, res),
    factory: industryStrip(p, res),
    near: foregroundStrip(p, res),
    steel: panels(p, res),
    res,
  }
}
const cache = new Map<string, ReturnType<typeof landscape>>()
const smallCache = new Map<string, ReturnType<typeof landscape>>()
function stage(p: Palette) {
  let layers = cache.get(p.id)
  if (!layers) {
    if (cache.size >= 2) cache.delete(cache.keys().next().value!)
    layers = landscape(p)
  } else cache.delete(p.id)
  cache.set(p.id, layers)
  return layers
}

function backdrop(c: Pen, cam: Camera, p: Palette, t: number, b: ReturnType<typeof stage>) {
  const { w, h, cx } = cam
  // Wide course cards and ultrawide monitors crop the scenery around the ridge.
  // A uniform projection keeps the sun, satellites and turbines circular.
  const sx = Math.max(h / H, w / (W - 1))
  const left = (w - W * sx) / 2
  rect(c, p.steel, 0, 0, w, h)
  c.save()
  c.translate(left, (h - H * sx) * 0.36)
  c.scale(sx, sx)
  c.drawImage(b.sky, 0, 0, W, 820)
  if (p.id === 'flat' || p.id === 'climb' || p.id === 'wind' || p.id === 'wild') glider(c, p, t)
  // High layers drift slowly. The service-yard layer carries most of the motion.
  function layer(img: HTMLCanvasElement, rate: number, y: number, animated = false) {
    const offset = mod(cx * rate + W * 0.5, W) - W * 0.5
    for (let k = -1; k <= 1; k++) {
      const x = k * W - offset
      if (x + W < -left / sx || x > (w - left) / sx) continue
      c.drawImage(img, x, y, W + 0.45, img.height / b.res)
      if (animated) {
        c.save()
        c.translate(x, 0)
        machines(c, p, t)
        c.restore()
      }
    }
  }
  layer(b.far, 4.5, 0)
  layer(b.factory, 18, 0, true)
  layer(b.near, 51, 395)
  c.restore()
}

function weather(c: Pen, cam: Camera, p: Palette, t: number) {
  const { w, h, cx } = cam,
    s = clamp(h / H, 0.32, 2)
  const snow = p.id === 'ice',
    fire = p.id === 'vault',
    wind = p.id === 'wind'
  if (p.id === 'moon') return
  const r = random(7442)
  const count = snow || fire ? 163 : wind ? 117 : 48
  const drift = wind ? -850 : snow ? -47 : fire ? 34 : -21
  const tint = snow ? '#e3fffdcc' : fire ? '#ff943fc0' : wind ? '#eefffb6b' : '#fff9dd9c'
  for (let i = 0; i < count; i++) {
    const speed = 0.46 + r() * 0.87
    const x = mod(r() * w + s * speed * (drift * t - cx * 113), w)
    const fall = wind ? 38 : snow ? 117 : fire ? -86 : -15
    const y = mod(r() * h * 0.83 + s * fall * t * speed, h * 0.83)
    const r1 = (1 + r() * 1.6) * s
    if (wind) line(c, tint, r1 * 0.56, x, y, x - 58 * s * speed, y + 1.7 * s)
    else if (fire) line(c, tint, r1, x, y, x + 3 * s, y - 8 * s)
    else circle(c, tint, x, y, r1)
  }
}

function ground(c: Pen, cam: Camera, track: Track, p: Palette, steel: HTMLCanvasElement, meters: boolean) {
  const { w, h, scale: s, cx, cy } = cam
  const profile = terrain(track)
  const first = Math.floor((cx - (w * 0.5) / s) * RES) - 1,
    last = Math.ceil((cx + (w * 0.5) / s) * RES) + 1
  const left = w * 0.5 - cx * s,
    base = h * 0.5 + cy * s
  const top: number[] = []
  let min = h,
    max = 0
  for (let i = first; i <= last; i++) {
    const x = i / RES,
      y = base - profile.height(x) * s
    min = Math.min(min, y)
    max = Math.max(max, y)
    top.push(left + x * s, y)
  }
  const u = clamp(Math.sqrt(s / 155), 0.6, 1.65)
  const ox = mod(left, panelWidth * u) - panelWidth * u
  const oy = mod(base + 35 * u, panelHeight * u) - panelHeight * u
  c.save()
  polygon(c, p.steel, ...top, top[top.length - 2], h + 5, top[0], h + 5)
  c.clip()
  for (let x = ox; x < w; x += panelWidth * u) {
    for (let y = oy; y < h; y += panelHeight * u) {
      if (y + panelHeight * u >= min) c.drawImage(steel, x, y, panelWidth * u + 0.5, panelHeight * u + 0.5)
    }
  }
  const dark = mix(p.steel, '#040912', 0.68),
    lit = mix(p.base, p.mid, 0.39)
  const snow = p.id === 'ice',
    lava = p.id === 'vault',
    sand = p.id === 'dune'
  rect(
    c,
    ramp(c, 0, min, 0, Math.max(min + 2, max + 167 * u), p.base + '75', p.steel + '2d', dark + '96'),
    0,
    min,
    w,
    h - min,
  )
  c.lineJoin = 'round'
  path(c, top)
  function band(y: number, paint: string) {
    c.strokeStyle = paint
    c.lineWidth = y * 2 * u
    c.stroke()
  }
  band(39, dark)
  band(35, lit)
  band(34, p.steel)
  band(22, dark)
  band(18, p.base)
  band(15, p.steel)
  band(8, snow ? '#73d4f8' : lava ? '#a63a25' : sand ? '#b36643' : lit)
  band(6, snow ? '#bef5ff' : lava ? '#ff5b2c' : sand ? '#e6975c' : p.base)
  band(2.5, snow ? '#f3ffff' : p.sun)
  // Frost, heat fins and warning plates sit below the calibrated running surface.
  if (s > 42)
    for (let i = first; i < last; i++) {
      const x = left + (i / RES) * s,
        y = base - profile.height(i / RES) * s
      if (y + 35 * u > h) continue
      const v = mod(i * 157 + 53, 61) / 61
      if (snow) {
        polygon(c, '#96deff7a', x - 4 * u, y + 35 * u, x, y + (43 + 24 * v) * u, x + 5 * u, y + 35 * u)
        line(c, '#e6fbffbb', 1, x - 2 * u, y + 36 * u, x, y + (41 + 21 * v) * u)
      } else if (lava) {
        const a = y + 41 * u
        rect(c, p.signal + '44', x - 3 * u, a, 6 * u, (4 + v * 9) * u)
        rect(c, p.signal + 'a9', x - u, a, 2 * u, (4 + v * 8) * u)
      } else if (p.id === 'stairs') {
        polygon(
          c,
          p.signal + 'a1',
          x - 8 * u,
          y + 40 * u,
          x,
          y + 40 * u,
          x + 8 * u,
          y + 51 * u,
          x,
          y + 51 * u,
        )
      } else if (sand || p.id === 'moon') {
        const a = y + (39 + 12 * v) * u
        polygon(c, p.base, x - 11 * u, a, x + 3 * u, a - 4 * u, x + 7 * u, a + 2 * u, x - 7 * u, a + 2 * u)
        line(c, lit, 1.3, x - 7 * u, a, x + 3 * u, a - 4 * u)
      }
    }
  c.restore()
  c.save()
  c.font = '700 ' + Math.max(9, 12 * u) + 'px Consolas,monospace'
  c.textBaseline = 'top'
  c.textAlign = 'center'
  const spacing = s > 65 ? 1 : s > 28 ? 2 : 5
  for (let i = first; i <= last; i++) {
    const mx = i / RES,
      x = left + mx * s,
      y = base - profile.height(mx) * s
    if (y > h || y < -60 * u || x < -28 || x > w + 28) continue
    if (i % (RES * spacing) === 0) {
      const major = i % (RES * spacing * 5) === 0
      const color = major ? p.signal : mix(p.mid, p.sun, 0.48)
      rect(c, color, x - u, y + 6 * u, 2 * u, 8 * u)
      if (meters) {
        c.fillStyle = color
        c.fillText(mx + ' m', x, y + 21 * u)
      }
      if (major && s > 75) {
        for (let k = -2; k < 2; k++) {
          const a = x + k * 7 * u
          polygon(
            c,
            p.signal,
            a - 1 * u,
            y + 16 * u,
            a + 3 * u,
            y + 16 * u,
            a + 5 * u,
            y + 12 * u,
            a + 1 * u,
            y + 12 * u,
          )
        }
      }
    } else if (s > 70) {
      rect(c, lit, x, y + 9 * u, 1.15 * u, 5 * u)
      circle(c, dark, x, y + 27 * u, 2.1 * u)
      circle(c, lit, x, y + 26 * u, 1.35 * u)
    }
  }
  c.restore()
}

/** Call before painting creatures. The caller supplies a canvas already scaled for DPI. */
export function drawWorld(c: Pen, cam: Camera, track: Track, time: number, meters = true) {
  if (cam.w <= 0 || cam.h <= 0 || cam.scale <= 0) return
  const p = palettes[track.id] ?? palettes.wild
  draw(c, cam, track, time, p, stage(p), meters)
}

/** Campaign card thumbnails use separate quarter-resolution sheets. */
export function drawPanorama(c: Pen, cam: Camera, track: Track, time: number, meters = false) {
  if (cam.w <= 0 || cam.h <= 0 || cam.scale <= 0) return
  const p = palettes[track.id] ?? palettes.wild
  let b = smallCache.get(p.id)
  if (!b) {
    b = landscape(p, 0.25)
    smallCache.set(p.id, b)
  }
  draw(c, cam, track, time, p, b, meters)
}

function draw(
  c: Pen,
  cam: Camera,
  track: Track,
  time: number,
  p: Palette,
  b: ReturnType<typeof landscape>,
  meters: boolean,
) {
  c.save()
  c.beginPath()
  c.rect(0, 0, cam.w, cam.h)
  c.clip()
  backdrop(c, cam, p, time, b)
  weather(c, cam, p, time)
  ground(c, cam, track, p, b.steel, meters)
  const h = cam.h
  rect(c, ramp(c, 0, 0, 0, h * 0.24, '#09192940', '#09192900'), 0, 0, cam.w, h * 0.24)
  rect(c, ramp(c, 0, (h * horizon) / H, 0, h, '#07132300', '#07132346'), 0, (h * horizon) / H, cam.w, h)
  c.restore()
}
