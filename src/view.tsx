import React, { useEffect, useRef, useLayoutEffect, useState } from 'react'
import type { Body, Camera, Pose, Track, Result } from './core'
import { Sim, STEP } from './sim/physics'
import { height } from './sim/tracks'
import { drawWorld, drawPanorama } from './art/world'
import { drawCreature } from './art/creature'
import { bounds, clamp, colors } from './model'
import { game as g } from './store'
import { impact } from './sound'
import { drawLanes } from './art/lanes'
import { Crosshair, Minus, Plus, Pause, Play, RotateCcw, StepForward, Scan, Focus } from 'lucide-react'

export type Painter = (c: CanvasRenderingContext2D, w: number, h: number) => void
export function context(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    d = Math.min(devicePixelRatio, g.save.quality)
  const a = Math.ceil(w * d),
    b = Math.ceil(h * d)
  if (canvas.width !== a || canvas.height !== b) {
    canvas.width = a
    canvas.height = b
  }
  const c = canvas.getContext('2d')!
  c.setTransform(d, 0, 0, d, 0, 0)
  return { c, w, h }
}
export function Picture({
  draw,
  ...attrs
}: { draw: Painter } & React.CanvasHTMLAttributes<HTMLCanvasElement>) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const paint = () => {
      const { c, w, h } = context(el)
      if (w && h) {
        c.clearRect(0, 0, w, h)
        draw(c, w, h)
      }
    }
    paint()
    const ro = new ResizeObserver(paint)
    ro.observe(el)
    return () => ro.disconnect()
  }, [draw])
  return <canvas {...attrs} ref={ref} />
}
export function pose(b: Body): Pose {
  return {
    x: b.nodes.map((n) => n.x),
    y: b.nodes.map((n) => n.y),
    cx: 0,
    cy: 0,
    touch: [],
    angle: [],
    time: 0,
  }
}
export const Sprite = React.memo(function Sprite({ b }: { b: Body }) {
  return (
    <Picture
      className="sprite"
      draw={(c, w, h) => {
        const box = bounds(b)
        drawCreature(
          c,
          { w, h, cx: box.cx, cy: box.cy, scale: Math.min((0.85 * w) / box.w, (0.82 * h) / box.h) },
          b,
          pose(b),
          1,
          false,
        )
      }}
    />
  )
})
export const Panorama = React.memo(function Panorama({ track }: { track: Track }) {
  return (
    <Picture
      className="land"
      draw={(c, w, h) =>
        drawPanorama(c, { w, h, scale: Math.max(12, w / 11), cx: 5, cy: (h * 0.23) / (w / 11) }, track, 3)
      }
    />
  )
})
export const raceColors = [colors[0], colors[1], colors[3], colors[4]]
export interface SceneProps {
  bodies: Body[]
  track: Track
  duration: number
  home?: boolean
  focus?: number
  grid?: boolean
  ghost?: boolean
  loop?: boolean
  paused?: boolean
  speed?: number
  zoom?: number
  analysis?: boolean
  lanes?: import('./core').Goal
  seek?: { t: number }
  tick?: (time: number, results: Result[], done: boolean) => void
  resetKey?: number | string
}
export function Scene(props: SceneProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const p = useRef(props)
  p.current = props
  const { track, duration, resetKey } = props
  useLayoutEffect(() => {
    const canvas = ref.current!
    let sims: Sim[] = [],
      paths: number[][][] = [],
      bodies: Body[] = []
    let counter = 0,
      goal = Math.round(duration / STEP),
      acc = 0,
      start = 0,
      last = 0,
      id = 0,
      lastUI = -1000,
      done = false,
      seek: SceneProps['seek']
    const reset = () => {
      bodies = p.current.bodies
      sims = bodies.map((b) => new Sim(b, track))
      paths = sims.map(() => [])
      counter = 0
      acc = 0
      start = 0
      done = false
    }
    reset()
    let cx = 0,
      cy = 0,
      scale = 0,
      lastTouch = 0,
      frozen = '',
      lastTick = 0,
      oldContact = 0
    function paint(now: number) {
      id = requestAnimationFrame(paint)
      const cfg = p.current
      if (now - last < 7.65 || !sims.length) return
      const dt = last ? clamp((now - last) / 1000, 0, 0.1) : 0
      last = now
      const state = [
        canvas.clientWidth,
        canvas.clientHeight,
        cfg.zoom,
        cfg.analysis,
        cfg.focus,
        cfg.lanes,
        g.save.quality,
      ].join(':')
      if (cfg.paused && cfg.seek === seek && frozen === state) return
      frozen = cfg.paused ? state : ''
      if (!cfg.paused) acc += dt * (cfg.speed || 1)
      if (cfg.loop && counter === goal && acc > 0.45) reset()
      let target = Math.min(goal, counter + Math.floor(acc / STEP))
      acc -= (target - counter) * STEP
      const moved = cfg.seek !== seek
      if (moved && cfg.seek) {
        seek = cfg.seek
        target = clamp(Math.round(seek.t / STEP), 0, goal)
        if (target < counter) reset()
        acc = 0
      }
      for (; counter < target; counter++) {
        sims.forEach((s, i) => {
          s.step()
          if (counter % 5 === 0) {
            const path = paths[i]
            path.push([s.cx, s.cy])
            if (path.length > 95) path.shift()
          }
        })
      }
      const { c, w, h } = context(canvas)
      if (!w || !h) return
      const idx = cfg.focus ?? -1,
        follow = idx >= 0 && sims[idx] ? [sims[idx]] : sims
      const multiple = follow.length > 1
      const left = Math.min(...follow.map((s) => (multiple ? Math.min(...s.x) : s.cx))),
        right = Math.max(...follow.map((s) => (multiple ? Math.max(...s.x) : s.cx)))
      const floor = height(track, (left + right) / 2)
      const box = bounds(bodies[Math.max(0, idx)] || bodies[0])
      const spread = Math.max(...follow.map((s) => Math.abs(s.cy - floor)))
      const highest = Math.max(...follow.map((s) => Math.max(...s.y))),
        lowest = Math.min(...follow.map((s) => Math.min(...s.y)))
      const size = cfg.home
        ? Math.min((w * 0.48) / box.w, (h * 0.47) / box.h)
        : Math.min(
            w / Math.max(6.2, 2.1 * box.w, right - left + 2.6),
            h / Math.max(3.2, box.h * 2.25, (highest - lowest + 1) * 1.55),
          ) * (cfg.zoom || 1)
      const tx = (left + right) / 2 + ((cfg.home ? -0.184 : multiple ? 0 : 0.073) * w) / size
      const ty = cfg.home
        ? floor + (0.25 * h) / size
        : clamp(
            floor + (0.211 * h) / size + Math.max(0, spread - (h * 0.27) / size) * 0.7,
            highest - (0.29 * h) / size,
            lowest + (0.36 * h) / size,
          )
      const k = !start || moved ? 1 : 1 - Math.exp(-dt * 6.7)
      cx += (tx - cx) * k
      cy += (ty - cy) * k
      scale += (size - scale) * k
      start = 1
      const cam: Camera = { w, h, scale, cx, cy }
      const time = counter * STEP
      const audible = sims[Math.max(0, idx)]
      const touch = audible.touch.reduce((v, t, j) => v | (t << j), 0)
      if (
        !cfg.paused &&
        !moved &&
        !cfg.home &&
        !cfg.grid &&
        !g.modal &&
        time > 0.14 &&
        (touch & ~oldContact) !== 0 &&
        now - lastTouch > 125
      ) {
        impact(Math.min(1, 0.33 + Math.abs(audible.result().speed) * 0.12))
        lastTouch = now
      }
      oldContact = touch
      if (cfg.lanes) {
        drawLanes(c, w, h, track, time, bodies, sims, cfg.lanes)
      } else if (cfg.grid) {
        const cols = sims.length > 4 ? 3 : 2,
          rows = Math.ceil(sims.length / cols)
        const u = w / cols,
          v = h / rows
        c.fillStyle = '#0c1821'
        c.fillRect(0, 0, w, h)
        sims.forEach((s, i) => {
          const a = bounds(bodies[i]),
            local = {
              w: u,
              h: v,
              scale: Math.min(u / (a.w * 1.65), v / (a.h * 2.35)),
              cx: s.cx + 0.1,
              cy: s.cy,
            }
          c.save()
          c.translate((i % cols) * u, Math.floor(i / cols) * v)
          c.beginPath()
          c.rect(1, 1, u - 2, v - 2)
          c.clip()
          c.fillStyle = '#142a34'
          c.fillRect(0, 0, u, v)
          c.fillStyle = '#28505a'
          c.beginPath()
          c.moveTo(0, v)
          for (let a = 0; a < u + 4; a += 3)
            c.lineTo(a, v / 2 + (s.cy - height(track, local.cx + (a - u / 2) / local.scale)) * local.scale)
          c.lineTo(u, v)
          c.fill()
          drawCreature(c, local, bodies[i], s)
          c.restore()
        })
      } else {
        drawWorld(c, cam, track, time, !cfg.home)
        const X = (x: number) => w / 2 + (x - cx) * scale,
          Y = (y: number) => h / 2 + (cy - y) * scale
        for (let i = sims.length - 1; i >= 0; i--) {
          const s = sims[i],
            body = bodies[i],
            ghost = i > 0 && cfg.ghost
          if (!s.result().stable) continue
          c.save()
          const color = body.color
          if (cfg.analysis) {
            c.strokeStyle = color
            c.lineWidth = 2
            c.setLineDash([3, 3])
            c.beginPath()
            paths[i].forEach(([x, y]) => c.lineTo(X(x), Y(y)))
            c.stroke()
            c.setLineDash([])
          }
          const dy = cfg.home ? 0 : Math.min(8, i * 2.7)
          c.translate(0, -dy)
          drawCreature(c, cam, body, s, ghost ? 0.39 : i > 0 ? 0.85 : 1)
          if (cfg.analysis) {
            body.nodes.forEach((n, j) => {
              if (s.touch[j]) {
                const x = X(s.x[j]),
                  y = Y(s.y[j] - n.r)
                c.fillStyle = '#66ffeb'
                c.fillRect(x - 9, y - 2, 18, 4)
              }
            })
            c.beginPath()
            c.arc(X(s.cx), Y(s.cy), 5, 0, Math.PI * 2)
            c.fillStyle = '#fff'
            c.fill()
            c.strokeStyle = '#123341'
            c.stroke()
          }
          if (sims.length > 1 && !cfg.home) {
            const x = clamp(X(s.cx), 17, w - 17),
              y = clamp(Y(Math.max(...s.y)) - 32 - i * 16, 32, h - 28)
            c.fillStyle = '#0c1722'
            c.beginPath()
            c.arc(x, y, 12, 0, Math.PI * 2)
            c.fill()
            c.font = 'bold 13px Bahnschrift'
            c.textAlign = 'center'
            c.fillStyle = ghost ? '#eee' : color
            c.fillText('' + (i + 1), x, y + 5)
          }
          c.restore()
        }
      }
      if (
        ((now - lastUI > 72 && counter !== lastTick) ||
          (counter === goal && !done) ||
          moved ||
          (counter === 0 && lastUI < 0)) &&
        cfg.tick
      ) {
        lastTick = counter
        lastUI = now
        cfg.tick(
          time,
          sims.map((s) => s.result()),
          !done && counter === goal,
        )
        if (counter === goal) done = true
      }
    }
    id = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(id)
  }, [track, duration, resetKey])
  return <canvas className="scene" ref={ref} />
}
export function usePlayback() {
  const [paused, pause] = useState(false),
    [speed, rate] = useState(1),
    [zoom, setZoom] = useState(1)
  const [analysis, inspect] = useState(false),
    [seek, to] = useState<{ t: number }>()
  const [frame, set] = useState<{ time: number; rs: Result[] }>({ time: 0, rs: [] })
  const tick = (time: number, rs: Result[]) => set({ time, rs })
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (g.modal || (e.target as Element)?.matches('input,textarea,select')) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (g.page === 'lab' && g.running) g.stop()
        pause((x) => !x)
      }
      if (e.key === 'ArrowRight' && paused) to({ t: frame.time + STEP })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [frame.time, paused])
  const restart = () => {
    to({ t: 0 })
    pause(false)
  }
  return {
    frame,
    pause,
    rate,
    setZoom,
    inspect,
    to,
    restart,
    scene: { paused, speed, zoom, analysis, seek, tick },
  }
}
export type Playback = ReturnType<typeof usePlayback>
export function Transport({
  pb,
  duration,
  noSeek = false,
  compact = false,
  onScrub,
}: {
  pb: Playback
  duration: number
  noSeek?: boolean
  compact?: boolean
  onScrub?: () => void
}) {
  const {
    frame: { time },
    scene: { paused, analysis, speed, zoom },
  } = pb
  return (
    <div className="transport flex">
      <button
        className="icon"
        title="从头回放"
        onClick={() => {
          onScrub?.()
          pb.restart()
        }}
      >
        <RotateCcw />
      </button>
      <button
        className="icon"
        title="暂停 / 播放  空格"
        onClick={() => {
          onScrub?.()
          if (paused && time === duration) pb.restart()
          else pb.pause(!paused)
        }}
      >
        {paused ? <Play /> : <Pause />}
      </button>
      <button
        className="icon"
        title="前进一帧"
        onClick={() => {
          onScrub?.()
          pb.pause(true)
          pb.to({ t: time + STEP })
        }}
      >
        <StepForward />
      </button>
      <button className="speed" onClick={() => pb.rate(speed === 4 ? 0.25 : speed * 2)}>
        {speed}×
      </button>
      <small className="digits">
        {time.toFixed(2)} / {duration}s
      </small>
      {!noSeek ? (
        <input
          aria-label="时间轴"
          className="grow"
          type="range"
          min="0"
          step={STEP}
          max={duration}
          value={time}
          onInput={(e) => {
            onScrub?.()
            pb.pause(true)
            pb.to({ t: +e.currentTarget.value })
          }}
          onChange={() => {}}
        />
      ) : (
        <div className="grow" />
      )}
      {!compact && (
        <>
          <button
            className={'icon ' + (analysis ? 'on' : '')}
            title="质心轨迹与触地点"
            onClick={() => pb.inspect(!analysis)}
          >
            <Crosshair />
          </button>
          <button className="icon" title="拉远" onClick={() => pb.setZoom(clamp(zoom / 1.2, 0.4, 3))}>
            <Minus />
          </button>
          <button className="icon" title="还原视角" onClick={() => pb.setZoom(1)}>
            {zoom === 1 ? <Scan /> : <Focus />}
          </button>
          <button className="icon" title="拉近" onClick={() => pb.setZoom(clamp(zoom * 1.2, 0.4, 3))}>
            <Plus />
          </button>
        </>
      )}
    </div>
  )
}
export function Meters({ result: r }: { result?: Result }) {
  return (
    <div className="meters">
      {[
        ['位移', r?.distance, 'm'],
        ['均速', r?.speed, 'm/s'],
        ['腾跃', r?.jump, 'm'],
        ['做功', r?.energy, 'J'],
      ].map(([label, value, u], i) => (
        <div key={i}>
          <small>{label}</small>
          <b>{Number(value || 0).toFixed(i === 3 ? 0 : 2)}</b>
          <small>{u}</small>
        </div>
      ))}
    </div>
  )
}
