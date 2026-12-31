/** Tiny drawing primitives shared by the illustrated world and the machine shop. */
export type Pen = CanvasRenderingContext2D
export type Paint = string | CanvasGradient | CanvasPattern
export const TAU = 2 * Math.PI
export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
export const mod = (v: number, m: number) => ((v % m) + m) % m

export function random(seed: number) {
  return () => {
    let h = (seed += 0x6d2b79f5)
    h = Math.imul(h ^ (h >>> 15), h | 1)
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61)
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296
  }
}

export function mix(a: string, b: string, t: number) {
  const u = parseInt(a.slice(1), 16),
    v = parseInt(b.slice(1), 16)
  let rgb = 0
  for (let k = 0; k <= 16; k += 8) rgb |= Math.round(((u >> k) & 255) * (1 - t) + ((v >> k) & 255) * t) << k
  return '#' + rgb.toString(16).padStart(6, '0')
}

export function ramp(c: Pen, x: number, y: number, x1: number, y1: number, ...stops: string[]) {
  const p = c.createLinearGradient(x, y, x1, y1)
  for (let i = 0; i < stops.length; i++) p.addColorStop(i / (stops.length - 1), stops[i])
  return p
}
export function halo(c: Pen, x: number, y: number, r: number, col: string) {
  const p = c.createRadialGradient(x, y, 0, x, y, r)
  p.addColorStop(0, col)
  p.addColorStop(1, col.slice(0, 7) + '00')
  circle(c, p, x, y, r)
}

export function circle(c: Pen, p: Paint, x: number, y: number, r: number) {
  c.fillStyle = p
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
export function ring(c: Pen, p: Paint, w: number, x: number, y: number, r: number) {
  c.strokeStyle = p
  c.lineWidth = w
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.stroke()
}
export function path(c: Pen, pts: number[]) {
  c.beginPath()
  c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
}
export function polygon(c: Pen, p: Paint, ...pts: number[]) {
  path(c, pts)
  c.closePath()
  c.fillStyle = p
  c.fill()
}
export function line(c: Pen, p: Paint, w: number, ...pts: number[]) {
  path(c, pts)
  c.strokeStyle = p
  c.lineWidth = w
  c.stroke()
}
export function rect(c: Pen, p: Paint, x: number, y: number, w: number, h: number) {
  c.fillStyle = p
  c.fillRect(x, y, w, h)
}
export function buffer(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w)
  canvas.height = Math.ceil(h)
  return canvas.getContext('2d')!
}
