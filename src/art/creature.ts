import type { Body, Camera, Kind, Pose } from '../core'
import { type Pen, TAU, buffer, circle, clamp, halo, line, mix, mod, polygon, ramp, rect, ring } from './ink'

const ink = '#09151f',
  carbon = '#233340',
  black = '#040d15',
  shine = '#faffef',
  glow = '#55fff5'
function paint(hex: string) {
  const hot = parseInt(hex.slice(1, 3), 16) - parseInt(hex.slice(5, 7), 16) > 62
  return {
    hex,
    flare: mix(hex, '#ffffea', 0.73),
    light: mix(hex, '#ffffe6', 0.34),
    shade: mix(hex, hot ? '#701f09' : '#122944', 0.39),
    deep: mix(hex, hot ? '#441901' : '#0a2145', 0.6),
  }
}
type Livery = ReturnType<typeof paint>

// Joint sprites are much denser than links. Paint at print resolution once per livery.
const sprites = new Map<string, HTMLCanvasElement>()
const R = 90,
  size = 256
function partSprite(p: Livery, kind: Kind | 'head', motor: boolean) {
  const key = p.hex + kind + motor
  let sprite = sprites.get(key)
  if (sprite) return sprite
  if (sprites.size > 60) sprites.clear()
  const c = buffer(size, size)
  c.translate(size / 2, size / 2)
  const alloy = ramp(c, -14, -70, 14, 70, '#abc5ca', '#506b7c', carbon, ink, '#4f6571')
  const enamel = ramp(c, 0, -76, 0, 64, p.flare, p.light, p.hex, p.hex, p.shade, p.deep)
  const metal = ramp(c, 0, -18, 0, 23, '#effffe', '#92b6c4', '#526e7b')
  const rubber = kind === 'wheel' || kind === 'grip'
  const head = kind === 'head'
  circle(c, black, 1, 3, R + 1)
  circle(c, alloy, 0, 0, R - 3)
  circle(c, ink, 0, 0, R - 10)
  if (rubber) {
    ring(c, black, 29, 0, 0, 75)
    const n = kind === 'wheel' ? 24 : 12
    c.save()
    for (let i = 0; i < n; i++) {
      c.rotate(TAU / n)
      const w = 201 / n
      polygon(c, '#344452', -w, -89, w - 1, -89, w + 1, -77, w - 3, -66, -w, -67, -w + 3, -77)
      polygon(c, '#1c2934', -w, -85, w - 1, -85, w - 4, -68, -w, -67, -w + 3, -77)
      line(c, '#6b7a85', 2, -w, -87, w - 2, -87)
      if (kind === 'grip') line(c, i % 3 === 0 ? p.hex : '#809094', 3, -w + 3, -76, w - 4, -76)
    }
    c.restore()
  }
  if (kind === 'wheel') {
    circle(c, alloy, 0, 0, 61)
    circle(c, black, 0, 0, 53)
    ring(c, p.hex, 4, 0, 0, 59)
    c.save()
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6)
      polygon(c, alloy, -8, -18, -14, -54, 3, -54, 10, -21)
      polygon(c, i === 0 ? p.light : p.hex, -6, -20, -10, -53, -4, -54, 6, -20)
      circle(c, ink, -3, -45, 3)
    }
    c.restore()
    line(c, p.light, 5, 0, -50, 0, -82)
  } else {
    const r = rubber ? 56 : 79
    circle(c, black, 0, 2, r)
    circle(c, enamel, 0, -3, r - 3)
    c.save()
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6)
      if (!head || i % 3 === 2) {
        circle(c, p.flare, 0, -r + 14, 4)
        circle(c, ink, 0, -r + 12, 4.5)
      }
      if ((!head || i !== 0) && !rubber) line(c, p.deep, 2, 13, -r + 4, 12, -r + 17, 17, -r + 22)
    }
    c.restore()
    if (head) {
      // Clipped ceramic fairing, recessed camera housing and rubber surround.
      polygon(c, ink, -77, -35, -60, -55, 14, -67, 75, -43, 89, -26, 91, 17, 59, 58, -52, 53, -78, 22)
      polygon(c, enamel, -71, -32, -56, -49, 19, -61, 72, -39, 84, -24, 85, 16, 57, 51, -48, 47, -72, 15)
      polygon(c, p.flare, -57, -48, 19, -61, 58, -45, 11, -51, -62, -36)
      polygon(c, p.deep, -59, -15, -39, -30, 68, -28, 80, -18, 80, 20, 58, 40, -43, 35, -59, 18)
      polygon(c, carbon, -59, -18, -39, -33, 68, -31, 80, -21, 80, 17, 58, 34, -43, 32, -59, 15)
      polygon(c, black, -50, -13, -36, -25, 66, -24, 73, -16, 73, 11, 53, 27, -40, 24, -50, 11)
      polygon(c, '#376a76', -40, -20, 56, -21, -42, -11)
      line(c, p.flare, 3, -39, 35, 56, 37, 80, 18)
      for (let i = 0; i < 3; i++) line(c, ink, 6, -24 + i * 14, 66, -20 + i * 14, 54)
      circle(c, '#a24b1c', -68, -2, 9)
      circle(c, '#ff744c', -68, -4, 5)
      polygon(c, p.deep, -37, -61, -30, -68, -32, -55)
      line(c, p.flare, 1.65, 26, -51, 38, -45)
      line(c, p.light, 1.55, -15, -68, -8, -62)
    } else {
      circle(c, black, 0, 0, rubber ? 37 : 54)
      circle(c, alloy, 0, -1, rubber ? 33 : 49)
      if (!rubber) {
        ring(c, black, 5, 0, 0, 42)
        c.strokeStyle = glow
        c.beginPath()
        c.arc(0, 0, 42, -1.45, -0.34)
        c.stroke()
      }
    }
  }
  if (!head) {
    circle(c, ink, 0, 0, 28)
    circle(c, metal, 0, 0, 22)
    polygon(c, black, -13, 0, -6, -11, 7, -11, 13, 0, 6, 11, -6, 11)
    if (motor) {
      circle(c, glow, 0, 0, 8)
      halo(c, 0, 0, 33, '#67ffec9a')
    } else line(c, '#658998', 3, -5, -7, 7, -3)
  }
  sprite = c.canvas
  sprites.set(key, sprite)
  return sprite
}

// Local link coordinates: x from first to second joint, y up to +/- 1.
function strut(c: Pen, L: number, p: Livery, detailed: boolean) {
  polygon(
    c,
    black,
    0,
    -0.99,
    L * 0.35,
    -1.23,
    L * 0.81,
    -1,
    L,
    -0.82,
    L,
    0.91,
    L * 0.63,
    0.95,
    L * 0.28,
    1.16,
    0,
    1.11,
  )
  polygon(
    c,
    p.deep,
    0,
    -0.79,
    L * 0.36,
    -1.01,
    L * 0.82,
    -0.79,
    L,
    -0.65,
    L,
    0.73,
    L * 0.52,
    0.68,
    L * 0.25,
    0.96,
    0,
    0.85,
  )
  polygon(
    c,
    p.hex,
    0,
    -0.79,
    L * 0.36,
    -1.01,
    L * 0.82,
    -0.79,
    L,
    -0.65,
    L,
    0.21,
    L * 0.62,
    0.32,
    L * 0.29,
    0.59,
    0,
    0.46,
  )
  polygon(
    c,
    p.flare,
    0,
    -0.82,
    L * 0.36,
    -1.03,
    L * 0.82,
    -0.82,
    L,
    -0.7,
    L * 0.71,
    -0.56,
    L * 0.39,
    -0.72,
    0,
    -0.56,
  )
  polygon(c, p.shade, 0, 0.08, L * 0.46, 0.35, L * 0.61, 0.32, L * 0.28, 0.67, 0, 0.56)
  if (L < 4) return
  polygon(c, p.shade, L * 0.39, -0.5, L * 0.75, -0.3, L * 0.72, 0.27, L * 0.31, 0.42)
  polygon(c, ink, L * 0.42, -0.39, L * 0.74, -0.19, L * 0.71, 0.14, L * 0.33, 0.28)
  line(c, '#577181', 0.11, L * 0.41, 0.08, L * 0.68, 0.04)
  if (!detailed) return
  line(c, p.deep, 0.068, L * 0.25, -0.9, L * 0.28, -0.46, L * 0.2, 0.2, L * 0.22, 0.86)
  line(c, p.light, 0.068, L * 0.25 + 0.07, -0.9, L * 0.28 + 0.07, -0.46, L * 0.2 + 0.07, 0.2)
  for (let i = 0; i < 3; i++) line(c, ink, 0.14, L * 0.31 - i * 0.29, -0.59, L * 0.29 - i * 0.29, -0.26)
  circle(c, ink, L * 0.8, -0.19, 0.1)
  line(c, p.flare, 0.09, L * 0.31, 0.54, L * 0.56, 0.32)
  if (L > 7) {
    polygon(c, ink, L * 0.26, -0.77, L * 0.29, -0.83, L * 0.252, -0.61)
    polygon(c, p.flare, L * 0.81, 0.02, L * 0.84, 0.04, L * 0.82, 0.21)
    line(c, p.light, 0.06, L * 0.61, -0.47, L * 0.71, -0.39)
    line(c, p.deep, 0.05, L * 0.55, 0.48, L * 0.61, 0.38)
    line(c, p.deep, 0.055, L * 0.54, 0.55, L * 0.6, 0.46)
  }
}

function actuator(c: Pen, L: number, p: Livery, drive: number, detailed: boolean) {
  const barrel = L * 0.53
  const signal = drive < 0 ? '#ff7049' : glow
  if (detailed && L > 5) {
    c.beginPath()
    c.moveTo(0.5, 0.38)
    c.bezierCurveTo(1.8, 1.7 - drive * 0.22, L - 1.4, 1.55 - drive * 0.3, L - 0.6, 0.14)
    c.strokeStyle = ink
    c.lineWidth = 0.27
    c.stroke()
    c.strokeStyle = '#577180'
    c.lineWidth = 0.065
    c.stroke()
  }
  rect(c, black, 0, -0.53, L, 1.11)
  rect(c, '#7792a1', barrel, -0.37, L - barrel, 0.75)
  rect(c, '#ecffff', barrel, -0.29, L - barrel, 0.22)
  rect(c, '#426073', barrel, 0.11, L - barrel, 0.21)
  rect(c, black, L - 1.75, -0.67, 1.75, 1.4)
  rect(c, p.hex, L - 1.55, -0.55, 1.55, 0.82)
  rect(c, black, 0, -0.86, barrel, 0.86 * 2)
  rect(c, '#687d8b', 0, -0.67, barrel, 1.3)
  rect(c, carbon, 0, -0.43, barrel, 0.91)
  rect(c, black, 0, -0.25, barrel, 0.54)
  rect(c, signal, 0.86, -0.17, Math.max(0, barrel - 1.2) * (0.65 + 0.35 * drive), 0.29)
  rect(c, ink, barrel - 0.35, -0.89, 0.66, 1.78)
  rect(c, p.hex, barrel - 0.19, -0.71, 0.34, 1.39)
  rect(c, p.flare, barrel - 0.19, -0.68, 0.34, 0.31)
  if (!detailed || L < 6) return
  for (let i = 0.9; i < barrel - 0.7; i += 0.38) rect(c, '#0a192374', i, -0.24, 0.084, 0.52)
  rect(c, ink, 0, -0.77, 1.54, 1.56)
  rect(c, p.hex, 0, -0.6, 1.31, 1.1)
  line(c, shine, 0.08, 1.64, -0.56, barrel - 0.5, -0.56)
}
function spring(c: Pen, L: number, p: Livery) {
  const coils = Math.round(clamp(L * 0.72, 3, 14)),
    k = L / (coils + 1)
  rect(c, black, 0, -0.38, L, 0.76)
  rect(c, '#94abba', 0, -0.24, L, 0.19)
  for (let i = 0; i < coils; i++) {
    const x = (i + 0.6) * k
    line(c, ink, 0.5, x, -0.74, x + k * 0.62, 0.73)
    line(c, p.light, 0.26, x, -0.74, x + k * 0.62, 0.73)
    line(c, shine, 0.12, x + k * 0.1, -0.57, x + k * 0.24, -0.25)
  }
}

function casing(c: Pen, p: Livery, x: number, y: number, u: number, v: number, q: number, r: number) {
  polygon(c, ink, x, y, u, v, q, r)
  c.save()
  c.translate((x + u + q) / 3, (y + v + r) / 3)
  c.scale(0.81, 0.81)
  c.translate(-(x + u + q) / 3, -(y + v + r) / 3)
  polygon(c, ramp(c, 0, Math.min(y, v, r), 0, Math.max(y, v, r), p.light, p.hex, p.shade), x, y, u, v, q, r)
  polygon(c, p.deep, x, y, (x + q) / 2, (y + r) / 2, u, v)
  polygon(c, '#fff0b970', x, y, (x + q) / 2, (y + r) / 2, (u + q + x) / 3, (y + v + r) / 3)
  c.restore()
  const a = Math.hypot(u - q, v - r),
    b = Math.hypot(x - q, y - r),
    d = Math.hypot(u - x, v - y)
  const perimeter = a + b + d
  const rad = Math.abs((u - x) * (r - y) - (v - y) * (q - x)) / perimeter
  if (rad < 13) return
  c.save()
  c.translate((x * a + u * b + q * d) / perimeter, (y * a + v * b + r * d) / perimeter)
  c.rotate(Math.atan2(y - v, x - u))
  c.scale(rad, rad)
  for (let i = 0; i < 3; i++) {
    const k = i * 0.215 - 0.305
    line(c, p.flare, 0.13, k + 0.064, 0.12, k + 0.17, -0.08)
    line(c, carbon, 0.129, k, 0.09, k + 0.16, -0.14)
  }
  c.restore()
}

type ContactPose = Pose & Partial<Record<'nx' | 'ny' | 'vx' | 'vy' | 'omega', ArrayLike<number>>>

function skid(c: Pen, x: number, y: number, r: number, pose: ContactPose, index: number, radius: number) {
  if (r < 5) return
  const nx = pose.nx?.[index] ?? 0,
    ny = pose.ny?.[index] ?? 1
  const speed = (pose.vx?.[index] ?? 0) * ny - (pose.vy?.[index] ?? 0) * nx
  const slip = speed - (pose.omega?.[index] ?? 0) * radius
  const intensity = clamp(Math.abs(slip) * 1.3 + Math.abs(speed) * 0.29, 0, 1)
  c.save()
  c.translate(x - nx * r, y + ny * r)
  c.rotate(Math.atan2(-nx, ny))
  c.scale(r, r)
  c.save()
  c.scale(2.25, 0.25)
  halo(c, 0, 0, 1, '#040811eb')
  c.restore()
  if ((Math.abs(slip) > 0.23 ? slip : -speed) > 0) c.scale(-1, 1)
  if (pose.time > 0 && intensity > 0.08)
    for (let j = 0; j < 6; j++) {
      const u = mod(pose.time * 3.6 + index * 0.432 + j * 0.237, 1)
      const f = Math.sin(u * Math.PI) * intensity
      const distance = u * (1.3 + j * 0.32) * (0.7 + 0.5 * intensity)
      const h = f * (0.18 + (j % 3) * 0.26) + 0.04
      if (j % 2 === 0 && Math.abs(slip) > 0.26)
        line(c, '#ffe18add', 0.061 * f, -distance, -h, -distance - 0.27, -h - 0.08)
      else circle(c, '#fff5ce45', -distance, -h, 0.17 * f)
    }
  c.restore()
}

let ghost: Pen | undefined

/** Composite a whole ghost once. Per-path opacity would turn its many overlapping
 * metal layers almost opaque, obscuring other racers in the same lane. */
function ghostLayer(c: Pen, cam: Camera, body: Body, pose: Pose, alpha: number, effects: boolean) {
  const { w, h, cx, cy, scale } = cam
  const dpr = clamp(Math.abs(c.getTransform().a), 0.5, 2)
  let l = w,
    t = h,
    r = 0,
    b = 0
  for (let i = 0; i < body.nodes.length; i++) {
    const x = w * 0.5 + (pose.x[i] - cx) * scale,
      y = h * 0.5 + (cy - pose.y[i]) * scale
    const d = Math.max(10, (pose.touch[i] ? 4 : 2) * body.nodes[i].r * scale)
    l = Math.min(l, x - d)
    t = Math.min(t, y - d)
    r = Math.max(r, x + d)
    b = Math.max(b, y + d)
  }
  l = Math.floor(Math.max(-8, l) * dpr)
  t = Math.floor(Math.max(-8, t) * dpr)
  const width = Math.ceil(Math.min(w + 8, r) * dpr) - l,
    height = Math.ceil(Math.min(h + 8, b) * dpr) - t
  if (!(width > 0 && height > 0)) return
  if (!ghost || ghost.canvas.width < width || ghost.canvas.height < height) {
    ghost = buffer(
      Math.max(ghost?.canvas.width ?? 0, Math.ceil(width / 256) * 256),
      Math.max(ghost?.canvas.height ?? 0, Math.ceil(height / 256) * 256),
    )
  }
  ghost.setTransform(1, 0, 0, 1, 0, 0)
  ghost.clearRect(0, 0, width, height)
  ghost.setTransform(dpr, 0, 0, dpr, -l, -t)
  drawCreature(ghost, cam, body, pose, 1, effects)
  c.save()
  c.globalAlpha *= alpha
  c.drawImage(ghost.canvas, 0, 0, width, height, l / dpr, t / dpr, width / dpr, height / dpr)
  c.restore()
}

export function drawCreature(c: Pen, cam: Camera, body: Body, pose: Pose, alpha = 1, effects = true) {
  if (!body.nodes.length || cam.scale <= 0 || alpha <= 0) return
  if (alpha < 1 && cam.w > 0 && cam.h > 0) {
    ghostLayer(c, cam, body, pose, alpha, effects)
    return
  }
  const { nodes, links } = body
  const p = paint(body.color)
  const { w, h, scale, cx, cy } = cam
  const X = nodes.map((_, i) => w * 0.5 + (pose.x[i] - cx) * scale)
  const Y = nodes.map((_, i) => h * 0.5 + (cy - pose.y[i]) * scale)
  const large = scale > 60
  c.save()
  c.globalAlpha *= clamp(alpha, 0, 1)
  if (effects)
    for (let i = 0; i < nodes.length; i++)
      if (pose.touch[i]) {
        skid(c, X[i], Y[i], nodes[i].r * scale, pose, i, nodes[i].r)
      }
  // Only rigid triangles receive a shell, so hinges always read as moving parts.
  if (nodes.length <= 40) {
    const pins = nodes.map(() => [] as number[])
    for (const { a, b, kind } of links) if (kind === 'bone') pins[Math.min(a, b)].push(Math.max(a, b))
    for (let a = 0; a < nodes.length; a++)
      for (const b of pins[a])
        for (const d of pins[b])
          if (pins[a].includes(d)) {
            casing(c, p, X[a], Y[a], X[b], Y[b], X[d], Y[d])
          }
  }
  for (const kind of ['spring', 'muscle', 'bone']) {
    for (const l of links) {
      if (l.kind !== kind) continue
      const { a, b } = l
      const dx = X[b] - X[a],
        dy = Y[b] - Y[a]
      const length = Math.hypot(dx, dy)
      if (length < 0.25) continue
      const rad = Math.max(0.86, scale * clamp((nodes[a].r + nodes[b].r) * 0.285, 0.05, 0.093))
      const L = length / rad
      c.save()
      c.translate(X[a], Y[a])
      c.rotate(Math.atan2(dy, dx))
      c.scale(rad, rad)
      if (kind === 'bone') strut(c, L, p, large)
      else if (kind === 'muscle') {
        const rest = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y) * scale
        actuator(c, L, p, clamp((length / Math.max(0.1, rest) - 1) * 4, -1, 1), large)
      } else spring(c, L, p)
      c.restore()
    }
  }
  const face = nodes.findIndex((n) => n.kind === 'joint')
  c.imageSmoothingQuality = 'medium'
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i]
    const r = Math.max(1.6, n.r * scale)
    const head = i === face
    const img = partSprite(p, head ? 'head' : n.kind, n.kind === 'wheel' && !!n.rpm)
    c.save()
    c.translate(X[i], Y[i])
    if (head) {
      let dot = 0,
        cross = 0
      for (const l of links) {
        const j = l.a === i ? l.b : l.b === i ? l.a : -1
        if (j < 0) continue
        const dx = nodes[j].x - n.x,
          dy = n.y - nodes[j].y,
          rx = X[j] - X[i],
          ry = Y[j] - Y[i]
        dot += dx * rx + dy * ry
        cross += dx * ry - dy * rx
      }
      c.rotate(Math.atan2(cross, dot))
    } else if (n.kind === 'wheel') c.rotate(pose.angle[i] || 0)
    c.scale(r / R, r / R)
    c.drawImage(img, -size / 2, -size / 2)
    if (head) {
      const t = effects ? pose.time : 0
      const wink = clamp(Math.abs(mod(t + 0.25, 3.75) - 3.56) * 14, 0.1, 1)
      const look = 5 * Math.sin(t * 2)
      if (r > 14) {
        const q = 7 * Math.sin(4.3 * t)
        line(c, ink, 5, -37, -73, -55 + q, -102)
        line(c, '#a3b7bf', 1.6, -35, -77, -53 + q, -100)
        circle(c, ink, -55 + q, -102, 9)
        circle(c, t % 1.25 > 0.83 ? glow : p.hex, -55 + q, -102, 5)
        halo(c, -55 + q, -102, 19, t % 1.25 > 0.83 ? '#68ffff81' : p.hex + '75')
      }
      c.scale(1, wink)
      halo(c, 26, 0, 53, '#35fff575')
      for (let j = 0; j < 2; j++) {
        const u = j * 39 - 1 + look
        rect(c, glow, u, -13, 12, 25)
        rect(c, shine, u + 2, -11, 8, 18)
      }
    }
    c.restore()
  }
  c.restore()
}
