import type { Body, Pose, Result, Track } from '../core'
import { terrain, Terrain, RES, OFFSET } from './tracks'

/** SI units. Positive wheel rotation is clockwise. All callers (fitness, replay,
 * editor, racing) advance the exact same deterministic fixed step simulation. */
export const STEP = 1 / 120
const H = STEP,
  H2 = H * H,
  TAU = 2 * Math.PI
const F = (n: number) => new Float64Array(n)
const MOTOR_FORCE = 240,
  MOTOR_SPEED = 5.8,
  MAX_TORQUE = 4.2
const clamp = (x: number, delta: number) => (x < -delta ? -delta : x > delta ? delta : x)

/** Point masses with disc contacts and distance constraints. Rigid struts pin
 * endpoints but leave the joints free to rotate. Links lie in separate layers
 * and can cross. Endpoints collide even across unconnected subassemblies. */
export class Sim implements Pose {
  readonly x: Float64Array
  readonly y: Float64Array
  readonly angle: Float64Array
  readonly touch: Uint8Array
  cx = 0
  cy = 0
  time = 0
  private readonly n: number
  private readonly l: number
  private readonly track: Track
  private readonly road: Terrain
  private readonly m: Float64Array
  private readonly w: Float64Array
  private readonly r: Float64Array
  private readonly grip: Float64Array
  private readonly air: Float64Array
  readonly vx: Float64Array
  readonly vy: Float64Array
  private readonly px: Float64Array
  private readonly py: Float64Array
  readonly omega: Float64Array
  private readonly drive: Float64Array
  private readonly invI: Float64Array
  readonly nx: Float64Array
  readonly ny: Float64Array
  private readonly offset: Float64Array
  private readonly normal: Float64Array
  private readonly a: Int32Array
  private readonly b: Int32Array
  private readonly rest: Float64Array
  private readonly base: Float64Array
  private readonly minL: Float64Array
  private readonly amp: Float64Array
  private readonly phase: Float64Array
  private readonly feedback: Float64Array
  private readonly pressure: Float64Array
  private readonly rate: Float64Array
  private readonly delta: Float64Array
  private readonly softness: Float64Array
  private readonly damp: Float64Array
  private readonly scale: Float64Array
  private readonly impulse: Float64Array
  private readonly pairs: Int32Array
  private readonly stops: number[] = []
  private readonly total: number
  private takeoff: number | undefined
  private supported = false
  private readonly iterations: number
  private energy = 0
  private jump = 0
  private stable = true
  private steps = 0

  constructor(body: Body, track: Track) {
    this.track = track
    this.road = terrain(track)
    const n = (this.n = body.nodes.length),
      l = (this.l = body.links.length)
    this.iterations = l > 2 * n ? 8 : 5
    this.m = F(n)
    this.w = F(n)
    this.r = F(n)
    this.grip = F(n)
    this.air = F(n)
    this.x = F(n)
    this.y = F(n)
    this.vx = F(n)
    this.vy = F(n)
    this.px = F(n)
    this.py = F(n)
    this.angle = F(n)
    this.omega = F(n)
    this.drive = F(n)
    this.invI = F(n)
    this.touch = new Uint8Array(n)
    this.nx = F(n)
    this.ny = F(n)
    this.offset = F(n)
    this.normal = F(n)
    let total = 0,
      sum = 0
    for (let i = 0; i < n; i++) {
      const p = body.nodes[i],
        r = (this.r[i] = p.r)
      const m = (this.m[i] = (0.45 + 23 * r * r) * (p.mass ?? 1))
      this.w[i] = 1 / m
      this.grip[i] = track.friction * (p.kind === 'grip' ? 1.49 : p.kind === 'wheel' ? 1.1 : 0.39)
      this.air[i] = (0.16 * r) / m
      if (p.kind === 'wheel') {
        this.drive[i] = ((p.rpm ?? 0) * TAU) / 60
        this.invI[i] = 2 / (m * r * r)
      }
      sum += p.x * m
      total += m
    }
    this.total = total
    if (!n) this.stable = false
    let floor = Infinity
    for (let i = 0; i < n; i++) {
      const p = body.nodes[i]
      this.x[i] = p.x - sum / total
      this.y[i] = p.y
      for (let j = 0; j < i; j++) {
        if (Math.hypot(this.x[i] - this.x[j], this.y[i] - this.y[j]) < p.r + this.r[j] - 1e-7)
          this.stable = false
      }
      // Spawn at rest without stored contact energy, including very wide
      // machines spanning a peak. Find each disc's exact clearance above
      // the polyline and the clearance of the links at the terrain vertices.
      const x = this.x[i]
      if (this.road.flat || x + p.r < 1.6) floor = Math.min(floor, p.y - p.r)
      else
        for (let c = Math.floor((x - p.r) * RES); c <= (x + p.r) * RES; c++) {
          const j = c + OFFSET,
            m = this.road.slopes[j]
          const q = Math.max(c / RES, Math.min((c + 1) / RES, x + p.r * m * this.road.ny[j]))
          const h = this.road.at(j) + (q - c / RES) * m
          floor = Math.min(floor, p.y - h - Math.sqrt(Math.max(0, p.r * p.r - (q - x) * (q - x))))
        }
    }
    if (!this.road.flat)
      for (const { a, b } of body.links) {
        const x = this.x[a],
          x2 = this.x[b]
        for (let c = Math.max(8, Math.floor(Math.min(x, x2) * RES) + 1); c < Math.max(x, x2) * RES; c++) {
          const y = this.y[a] + ((this.y[b] - this.y[a]) * (c / RES - x)) / (x2 - x)
          floor = Math.min(floor, y - this.road.at(c + OFFSET) - 0.024)
        }
      }
    for (let i = 0; i < n; i++) {
      this.y[i] += 0.018 - floor
      this.cy += (this.y[i] * this.m[i]) / total
    }
    this.a = new Int32Array(l)
    this.b = new Int32Array(l)
    this.rest = F(l)
    this.base = F(l)
    this.minL = F(l)
    this.amp = F(l)
    this.phase = F(l)
    this.rate = F(l)
    this.feedback = F(l)
    this.pressure = F(l)
    this.delta = F(l)
    this.softness = F(l)
    this.damp = F(l)
    this.scale = F(l)
    this.impulse = F(l)
    this.pairs = new Int32Array(n * (n - 1))
    for (let k = 0; k < l; k++) {
      const p = body.links[k]
      const a = (this.a[k] = p.a),
        b = (this.b[k] = p.b)
      const len = (this.base[k] = this.rest[k] = Math.hypot(this.x[a] - this.x[b], this.y[a] - this.y[b]))
      let stiffness = 180000,
        drag = 25
      if (p.kind === 'spring') {
        stiffness = 367
        drag = 6
      }
      if (p.kind === 'muscle') {
        stiffness = 2580
        drag = 19
        this.minL[k] = Math.min(len, this.r[a] + this.r[b])
        this.amp[k] = len * (p.amp ?? 0.2)
        this.phase[k] = p.phase ?? 0
        this.feedback[k] = (p.feedback ?? 0) * TAU
        this.rate[k] = TAU * body.hz * (p.freq ?? 1)
      }
      const alpha = (this.softness[k] = 1 / (stiffness * H2))
      const gamma = (this.damp[k] = drag / (stiffness * H))
      this.scale[k] = 1 / ((1 + gamma) * (this.w[a] + this.w[b]) + alpha)
    }
    // A triangular piston driving two bars has a mechanical dead centre.
    // Model the clevis stop before it can fold through and reverse the elbow.
    // Open chains (including complete revolutions) remain unconstrained.
    const bars: number[][] = Array.from({ length: n }, () => [])
    for (const { a, b, kind } of body.links)
      if (kind === 'bone') {
        bars[a].push(b)
        bars[b].push(a)
      }
    for (const { a: b, b: c, kind } of body.links)
      if (kind === 'muscle') {
        for (const a of bars[b])
          if (bars[c].includes(a)) {
            const ux = this.x[b] - this.x[a],
              uy = this.y[b] - this.y[a]
            const vx = this.x[c] - this.x[a],
              vy = this.y[c] - this.y[a]
            const area = ux * vy - uy * vx
            if (Math.abs(area) < 1e-6) continue
            const min = Math.min(Math.abs(area) * 0.9, Math.hypot(ux, uy) * Math.hypot(vx, vy) * 0.205)
            this.stops.push(a, b, c, Math.sign(area), min)
          }
      }
  }

  /** Tangent plane to the nearest point of the piecewise-linear course. At
   * convex corners this yields a radial contact instead of snapping normals. */
  private contact(i: number) {
    const x = this.x[i],
      y = this.y[i],
      r = this.r[i]
    const t = this.road
    if (t.flat || x + r + 0.07 < 1.6) {
      this.nx[i] = 0
      this.ny[i] = 1
      this.offset[i] = r
      return
    }
    const cell = Math.floor(x * RES) + OFFSET
    if (y - r > 0.07 + t.ceiling[cell]) {
      this.ny[i] = 0
      return
    }
    const span = r + 0.075,
      midY = t.height(x)
    let best = span * span,
      nx = 0,
      ny = 0,
      off = 0
    const last = Math.floor((x + span) * RES) + OFFSET
    for (let j = Math.floor((x - span) * RES) + OFFSET; j <= last; j++) {
      const hx = (j - OFFSET) / RES,
        hy = t.at(j)
      const m = t.slopes[j] ?? (t.at(j + 1) - hy) * RES
      const cosine = t.ny[j] ?? 1 / Math.sqrt(1 + m * m)
      const u = (x - hx + (y - hy) * m) * cosine * cosine
      const edge = u < 0 || u > 1 / RES,
        f = edge ? (u < 0 ? 0 : 1 / RES) : u
      const qx = hx + f,
        qy = hy + f * m,
        dx = x - qx,
        dy = y - qy,
        dist = dx * dx + dy * dy
      if (dist < best || (y < midY && j === cell)) {
        best = dist
        if (edge && dy > 1e-6 && y > midY) {
          const len = Math.sqrt(dist)
          nx = dx / len
          ny = dy / len
        } else {
          nx = -m * cosine
          ny = cosine
        }
        off = nx * qx + ny * qy + r
        if (y < midY && j === cell) break
      }
    }
    this.nx[i] = nx
    this.ny[i] = ny
    this.offset[i] = off
  }

  /** A low strut can bridge a sharp ridge. Project the strut at terrain
   * vertices, distributing reaction to its two endpoint masses. Endpoints,
   * not the smooth strut interior, provide traction. */
  private strut(k: number) {
    const a = this.a[k],
      b = this.b[k],
      x = this.x,
      y = this.y,
      w = this.w,
      t = this.road
    let i = a,
      j = b
    if (x[i] > x[j]) {
      i = b
      j = a
    }
    if (x[j] < 1.6 || x[j] - x[i] < 0.15) return
    const dx = x[j] - x[i],
      dy = y[j] - y[i]
    const cell = Math.floor(x[i] * RES)
    if (dx <= 8 && Math.min(y[i], y[j]) > t.bridge[cell + OFFSET] + 0.025) return
    let deepest = 0,
      at = 0
    for (let c = cell + 1; c < x[j] * RES; c++) {
      const u = (c / RES - x[i]) / dx
      const depth = t.at(c + OFFSET) + 0.024 - (y[i] + u * dy)
      if (depth > deepest) {
        deepest = depth
        at = u
      }
    }
    if (deepest > 0) {
      this.supported = true
      const m = dy / dx
      const z = deepest / ((1 + m * m) * ((1 - at) * (1 - at) * w[i] + at * at * w[j]))
      const p = (1 - at) * w[i] * z,
        q = at * w[j] * z
      y[i] += p
      y[j] += q
      x[i] -= p * m
      x[j] -= q * m
    }
  }

  step() {
    if (!this.stable) return
    this.time = ++this.steps * H
    this.supported = false
    const n = this.n,
      l = this.l,
      wind = this.track.wind
    const { x, y, vx, vy, w, px, py, r, normal, nx, ny, offset, pairs } = this
    let rough = false
    for (let i = 0; i < n; i++) {
      const rel = wind - vx[i]
      vx[i] += H * (this.air[i] * rel * Math.abs(rel) - 0.022 * vx[i])
      vy[i] -= H * (this.track.gravity + this.air[i] * vy[i] * Math.abs(vy[i]) + 0.022 * vy[i])
      px[i] = x[i]
      py[i] = y[i]
      x[i] += vx[i] * H
      y[i] += vy[i] * H
      if (this.invI[i]) {
        const old = this.omega[i] * (1 - 0.16 * H)
        if (this.drive[i]) {
          const d = clamp(this.drive[i] - old, MAX_TORQUE * H * this.invI[i])
          this.energy += Math.abs(d * (old + 0.5 * d)) / this.invI[i]
          this.omega[i] = old + d
        } else this.omega[i] = old
      }
      if (!this.road.flat && x[i] > 1.6) rough = true
      normal[i] = 0
      this.contact(i)
    }

    // Broad phase: only nearby pairs can collide during position iterations.
    let count = 0
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const d = r[i] + r[j] + 0.1
        if (Math.abs(x[i] - x[j]) < d && Math.abs(y[i] - y[j]) < d) {
          pairs[count++] = i
          pairs[count++] = j
        }
      }

    const { rest, delta, impulse, amp } = this
    const warm = Math.min(1, this.time * 4)
    for (let k = 0; k < l; k++) {
      impulse[k] = 0
      if (!amp[k]) continue
      let phase = this.rate[k] * this.time + this.phase[k]
      if (this.feedback[k]) {
        // Contact reflex with finite response time. No lookahead, and no
        // access to goal, score or terrain beyond the two endpoint sensors.
        const touching = this.touch[this.a[k]] || this.touch[this.b[k]]
        this.pressure[k] += ((touching - this.pressure[k]) * H) / (touching ? 0.08 : 0.15)
        phase += this.feedback[k] * this.pressure[k]
      }
      const ideal = this.base[k] + warm * amp[k] * Math.sin(phase)
      const step = (delta[k] = clamp(Math.max(this.minL[k], ideal) - rest[k], MOTOR_SPEED * H))
      rest[k] += step
    }

    // Damped XPBD. Reverse sweep direction each iteration to reduce ordering
    // bias. A finite force cap prevents a blocked piston from injecting a kick.
    for (let iter = 0; iter < this.iterations; iter++) {
      for (let j = 0; j < l; j++) {
        const k = iter & 1 ? l - 1 - j : j
        const a = this.a[k],
          b = this.b[k]
        const dx = x[b] - x[a],
          dy = y[b] - y[a]
        const len = Math.sqrt(dx * dx + dy * dy)
        if (len < 1e-8) continue
        const dl = len - (dx * (px[b] - px[a]) + dy * (py[b] - py[a])) / len - delta[k]
        const corr = (rest[k] - len - this.softness[k] * impulse[k] - this.damp[k] * dl) * this.scale[k]
        const next = amp[k] ? clamp(impulse[k] + corr, MOTOR_FORCE * H2) : impulse[k] + corr
        const s = (next - impulse[k]) / len
        impulse[k] = next
        x[a] -= s * w[a] * dx
        y[a] -= s * w[a] * dy
        x[b] += s * w[b] * dx
        y[b] += s * w[b] * dy
      }
      const stops = this.stops
      for (let k = 0; k < stops.length; k += 5) {
        const a = stops[k],
          b = stops[k + 1],
          c = stops[k + 2],
          side = stops[k + 3]
        const ux = x[b] - x[a],
          uy = y[b] - y[a],
          vx = x[c] - x[a],
          vy = y[c] - y[a]
        const error = stops[k + 4] - side * (ux * vy - uy * vx)
        if (error <= 0) continue
        const ax = uy - vy,
          ay = vx - ux
        const invMass = w[a] * (ax * ax + ay * ay) + w[b] * (vx * vx + vy * vy) + w[c] * (ux * ux + uy * uy)
        const s = (side * error) / (invMass + 1e-8)
        x[a] += s * w[a] * ax
        y[a] += s * w[a] * ay
        x[b] += s * w[b] * vy
        y[b] -= s * w[b] * vx
        x[c] -= s * w[c] * uy
        y[c] += s * w[c] * ux
      }
      for (let k = 0; k < count; k += 2) {
        const a = pairs[k],
          b = pairs[k + 1]
        const dx = x[b] - x[a],
          dy = y[b] - y[a]
        const min = r[a] + r[b],
          d = dx * dx + dy * dy
        if (d < min * min && d > 1e-16) {
          const s = (min / Math.sqrt(d) - 1) / (w[a] + w[b])
          x[a] -= s * w[a] * dx
          y[a] -= s * w[a] * dy
          x[b] += s * w[b] * dx
          y[b] += s * w[b] * dy
        }
      }
      if (rough && !(iter & 1)) for (let k = 0; k < l; k++) this.strut(k)
      for (let i = 0; i < n; i++) {
        if (!ny[i]) continue
        const penetration = offset[i] - nx[i] * x[i] - ny[i] * y[i]
        if (penetration > 0) {
          normal[i] += penetration
          x[i] += penetration * nx[i]
          y[i] += penetration * ny[i]
        }
      }
    }
    for (let k = 0; k < l; k++)
      if (amp[k]) {
        const work = (impulse[k] * delta[k]) / H2
        this.energy += work > 0 ? work : -0.1 * work
      }
    let cx = 0,
      cy = 0
    for (let i = 0; i < n; i++) {
      vx[i] = (x[i] - px[i]) / H
      vy[i] = (y[i] - py[i]) / H
      this.touch[i] = 0
      if (normal[i] > 0) {
        this.supported = true
        this.touch[i] = 1
        const dv = nx[i] * vx[i] + ny[i] * vy[i]
        if (dv < 0) {
          vx[i] -= dv * nx[i]
          vy[i] -= dv * ny[i]
        }
        // Coulomb friction: rolling discs carry angular momentum; contact
        // impulses oppose slip, bounded by the actual support impulse.
        const slip = vx[i] * ny[i] - vy[i] * nx[i] - this.omega[i] * r[i]
        const friction = clamp(
          -slip / (w[i] + this.invI[i] * r[i] * r[i]),
          (this.grip[i] * normal[i]) / (w[i] * H),
        )
        vx[i] += friction * ny[i] * w[i]
        vy[i] -= friction * nx[i] * w[i]
        this.omega[i] -= friction * r[i] * this.invI[i]
      }
      this.angle[i] += this.omega[i] * H
      if (!(vx[i] * vx[i] + vy[i] * vy[i] < 55 * 55)) {
        this.stable = false
        return
      }
      cx += x[i] * this.m[i]
      cy += y[i] * this.m[i]
    }
    this.cx = cx / this.total
    this.cy = cy / this.total
    // Neither a deep depression nor a tall vehicle can score a free jump.
    // Only gain in mass-centre altitude after complete liftoff counts.
    if (this.supported) this.takeoff = this.cy
    else if (this.takeoff != null) this.jump = Math.max(this.jump, this.cy - this.takeoff)
  }

  result(): Result {
    return {
      distance: this.cx,
      energy: this.energy,
      jump: this.jump,
      speed: this.time ? this.cx / this.time : 0,
      stable: this.stable,
    }
  }
}

export function simulate(body: Body, track: Track, duration: number): Result {
  const sim = new Sim(body, track)
  const steps = Math.round(duration / STEP)
  for (let i = 0; i < steps; i++) sim.step()
  return sim.result()
}
