import type { Body, Camera, Goal, Pose, Result, Track } from '../core'
import type { Sim } from '../sim/physics'
import { score } from '../sim/evolution'
import { height } from '../sim/tracks'
import { bounds, unit } from '../model'
import { type Pen, clamp, line, mod, polygon, ramp, rect } from './ink'
import { drawCreature } from './creature'
import { drawWorld } from './world'

const sans = 'Bahnschrift, "Microsoft YaHei", sans-serif'
const dark = '#06121d'

function label(
  c: Pen,
  body: Body,
  index: number,
  result: Result,
  w: number,
  h: number,
  low: number,
  high: number,
  goal: Goal,
) {
  const u = clamp(Math.min(w / 1120, h / 142), 0.74, 1.6)
  const accent = body.color
  // Keep the race number, name, units and telemetry readable over any sky.
  c.save()
  c.scale(u, u)
  const H = h / u,
    W = w / u
  rect(c, ramp(c, 0, 0, 312, 0, '#06131efc', '#071824eb', '#081a28b8', '#06152400'), 0, 0, 319, H)
  rect(c, accent, 0, H * 0.5 - 52, 4, 104)
  c.translate(24, H * 0.5)
  polygon(c, accent, 0, -50, 47, -50, 41, -24, 0, -24)
  c.font = 'bold 17px ' + sans
  c.fillStyle = dark
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('P' + (index + 1), 21, -36)
  c.fillStyle = '#f4fbff'
  c.textAlign = 'left'
  let name = body.name
  if (c.measureText(name).width > 144) {
    while (name.length && c.measureText(name + '…').width > 144) name = name.slice(0, -1)
    name += '…'
  }
  c.fillText(name, 56, -36)
  if (!result.stable) {
    c.fillStyle = '#ff966f'
    c.fillText('仿真中止', 0, 12)
    c.restore()
    return
  }
  const distance = Math.abs(result.distance) < 0.005 ? 0 : result.distance
  const stat = goal === 'distance' ? result.speed : score(result, goal)
  c.textBaseline = 'alphabetic'
  c.font = 'bold 34px ' + sans
  c.fillStyle = '#f9fdff'
  const value = distance.toFixed(2)
  c.fillText(value, 0, 13)
  const right = c.measureText(value).width
  c.font = 'bold 16px ' + sans
  c.fillStyle = accent
  c.fillText('m', right + 5, 13)
  c.font = '600 14px ' + sans
  c.fillStyle = '#c4d5df'
  c.fillText(goal === 'distance' ? '均速' : goal === 'jump' ? '腾跃' : '能效', 0, 35)
  c.fillStyle = goal === 'distance' ? '#f5fdff' : accent
  c.fillText(
    (Math.abs(stat) < 0.005 ? 0 : stat).toFixed(2) + ' ' + (goal === 'distance' ? 'm/s' : unit(goal)),
    38,
    35,
  )
  // All strips use one moving distance scale, including the region behind zero.
  const gauge = Math.min(189, W * 0.19)
  const origin = (-low / (high - low)) * gauge
  const end = clamp(((distance - low) / (high - low)) * gauge, 0, gauge)
  rect(c, '#7596a55c', 0, 48, gauge, 3)
  rect(c, accent, origin, 48, end - origin, 3)
  rect(c, '#c8d5df', origin, 46, 1, 7)
  const direction = distance < 0 ? -1 : 1
  polygon(c, accent, end - direction, 45, end + 5 * direction, 49.5, end - direction, 54)
  c.restore()
}

function streaks(c: Pen, w: number, h: number, pose: Pose, scale: number) {
  const speed = pose.time ? Math.abs(pose.cx / pose.time) : 0
  if (speed < 0.35) return
  const length = Math.min(speed * 14, 58)
  const offset = pose.cx * scale
  for (let j = 0; j < 12; j++) {
    const x = mod(j * 327 - offset * (0.48 + j * 0.029), w + 76) - 38
    const y = h * (0.07 + mod(j * 137, 67) * 0.009)
    line(c, '#fff8d633', 1, x, y, x + length * (0.45 + (j % 5) * 0.17), y)
  }
}

/**
 * A common scale makes body size comparable in every strip. At a close start
 * everyone moves in one camera. As the gap widens, tanh gently hands each
 * racer its own horizontal tracking camera without changing lanes or zoom.
 */
export function drawLanes(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  track: Track,
  time: number,
  bodies: Body[],
  sims: Sim[],
  goal: Goal = 'distance',
) {
  const n = Math.min(bodies.length, sims.length)
  if (n === 0 || w <= 0 || h <= 0) return
  c.save()
  rect(c, dark, 0, 0, w, h)
  const gap = Math.max(3, Math.round(h * 0.006))
  const field = (h - (n - 1) * gap) / n
  const boxes = bodies.map(bounds)
  const width = Math.max(0.8, ...boxes.map((a) => a.w))
  // Allow for rotations, especially during long low-gravity flights. This
  // stays constant throughout a race, so a tumble cannot zoom every camera.
  const turn = track.gravity < 4 ? 0.835 : track.id === 'vault' || track.id === 'wild' ? 0.62 : 0.49
  const depth = Math.max(
    0.72,
    width * turn,
    ...boxes.map((a) => Math.max(a.h, Math.min(0.84 * a.w, 1.13 * a.h))),
  )
  const scale = Math.min((0.315 * w) / width, (0.685 * field) / depth)
  const travel = Math.max(w * 0.115, w * 0.277 - width * scale * 0.5)
  const xs = sims.map((s) => (Number.isFinite(s.cx) ? s.cx : 0))
  const lo = Math.min(...xs),
    hi = Math.max(...xs),
    middle = (lo + hi) * 0.5
  const high = Math.max(5, hi * 1.055),
    low = Math.min(0, lo * 1.055)
  for (let i = 0; i < n; i++) {
    const top = Math.round((field + gap) * i)
    const H = Math.round((field + gap) * (i + 1)) - gap - top
    const s = sims[i],
      body = bodies[i]
    const result = s.result(),
      stable = Number.isFinite(s.cx + s.cy) && result.stable
    const x = xs[i]
    const position = w * 0.545 + travel * Math.tanh(((x - middle) * scale) / travel)
    const radius = boxes[i].w * 0.27
    const floor = (height(track, x - radius) + 2 * height(track, x) + height(track, x + radius)) * 0.25
    let cy = floor + (0.281 * H) / scale
    if (stable) {
      let head = -Infinity,
        foot = Infinity
      for (let j = 0; j < body.nodes.length; j++) {
        head = Math.max(head, s.y[j] + body.nodes[j].r)
        foot = Math.min(foot, s.y[j] - body.nodes[j].r)
      }
      const min = head - (0.43 * H) / scale,
        max = foot + (0.435 * H) / scale
      cy = min < max ? clamp(cy, min, max) : (foot + head) * 0.5
    }
    const cam: Camera = { w, h: H, scale, cx: x + (w * 0.5 - position) / scale, cy }
    c.save()
    c.translate(0, top)
    c.beginPath()
    c.rect(0, 0, w, H)
    c.clip()
    drawWorld(c, cam, track, time, true)
    if (stable) {
      streaks(c, w, H, s, scale)
      drawCreature(c, cam, body, s)
    }
    rect(c, ramp(c, w * 0.85, 0, w, 0, '#07131c00', '#0513205e'), w * 0.85, 0, w * 0.15, H)
    label(c, body, i, result, w, H, low, high, goal)
    rect(c, '#9ac9d927', 0, 0, w, 1)
    rect(c, '#071321a8', 0, H - 1, w, 1)
    c.restore()
  }
  c.restore()
}
