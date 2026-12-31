import React, { useEffect, useRef, useState } from 'react'
import {
  MousePointer2,
  CircleDot,
  Disc3,
  Footprints,
  Minus,
  Activity,
  MoveHorizontal,
  Undo2,
  Redo2,
  Grid2X2,
  ZoomIn,
  ZoomOut,
  Scan,
  Play,
  Save,
  Trash2,
  Waypoints,
  FolderOpen,
  FilePlus,
  ArrowLeft,
  FlipHorizontal2,
  ChevronRight,
  Lightbulb,
} from 'lucide-react'
import type { Body, Camera, Kind, LinkKind, Part, Link } from './core'
import { game as g } from './store'
import { bounds, clamp, colors, geometry, issue, kinds, removeNode, active } from './model'
import { drawCreature } from './art/creature'
import { context, pose, Scene, Sprite, usePlayback, Transport, Meters } from './view'
import { Lock, Range, Seg, Course } from './ui'
import { tracks } from './sim/tracks'
import { presets } from './sim/presets'
import { sfx } from './sound'
type Tool = Kind | LinkKind | 'pick' | 'delete'
type Hit = { i: number; type: 'node' | 'link' }
const tools = [
  ['pick', '选择', MousePointer2, '拖动节点改变形状，点选部件调整参数'],
  ['joint', '转轴', CircleDot, '放置自由转动的关节。三角形刚杆可以构成稳定机身'],
  ['grip', '抓地足', Footprints, '高摩擦足垫能在地面蹬踏发力'],
  ['wheel', '电机轮', Disc3, '放置驱动轮。设为零转速后随动滚行'],
  ['bone', '刚杆', Minus, '依次点两个节点，或直接拖出新骨架'],
  ['muscle', '活塞', MoveHorizontal, '依次点两个节点，装上周期伸缩的动力装置'],
  ['spring', '弹簧', Activity, '连接两点以吸收冲击和储存弹性能'],
  ['delete', '拆除', Trash2, '点选要移除的部件，删除节点会同时拆除相关连杆'],
] as const
const ns = ['joint', 'grip', 'wheel'] as Kind[],
  ls = ['bone', 'muscle', 'spring'] as LinkKind[]
const empty: Body = { name: '初号机', nodes: [], links: [], color: colors[0], hz: 1.5 }
const part = (x: number, y: number, kind: Kind): Part => ({
  kind,
  x,
  y,
  r: kind === 'wheel' ? 0.24 : kind === 'grip' ? 0.14 : 0.11,
  ...(kind === 'wheel' ? { rpm: 70 } : {}),
})
const attributes = (kind: LinkKind) => (kind === 'muscle' ? { amp: 0.21, freq: 1, phase: 0 } : {})
export function Workshop() {
  const b = g.save.draft
  const [tool, setTool] = useState<Tool>('pick'),
    [hit, select] = useState<Hit>(),
    [first, from] = useState<number>(),
    [snap, toggle] = useState(true)
  const [run, test] = useState(false),
    [track, setTrack] = useState(tracks[0])
  const [past, undoList] = useState<Body[]>([]),
    [future, redoList] = useState<Body[]>([])
  const modifying = useRef<'start' | 'moving' | undefined>(undefined)
  const [view, pan] = useState(() => ({ ...bounds(b), z: 1 })),
    [size, resize] = useState([0, 0])
  const canvas = useRef<HTMLCanvasElement>(null),
    pointer = useRef({ x: -1, y: 0 }),
    drag = useRef<
      { x: number; y: number; node?: number; preview?: Body; cam?: typeof view; origin?: number } | undefined
    >(undefined)
  const reset = () => {
    select(undefined)
    from(undefined)
  }
  const choose = (t: Tool) => {
    setTool(t)
    reset()
  }
  const commit = (body: Body, record = true) => {
    const error = geometry(body)
    if (error) {
      g.toast(error)
      sfx('error')
      return false
    }
    if (record && modifying.current !== 'moving') {
      undoList([...past.slice(-79), b])
      redoList([])
    }
    if (modifying.current === 'start') modifying.current = 'moving'
    g.update({ draft: body })
    return true
  }
  const change = (fn: (copy: Body) => void) => {
    const n = structuredClone(b)
    fn(n)
    return commit(n)
  }
  const zoom = (n: number) => pan({ ...view, z: clamp(view.z * n, 0.3, 4) })
  const fit = (body = b) => pan({ ...bounds(body), z: 1 })
  const load = (body: Body) => {
    if (commit(structuredClone(body))) {
      fit(body)
      choose(body.nodes.length ? 'pick' : 'joint')
    }
  }
  const undo = (redo = false) => {
    const list = redo ? future : past
    if (!list.length) return
    if (redo) {
      redoList(future.slice(0, -1))
      undoList([...past, b])
    } else {
      undoList(past.slice(0, -1))
      redoList([...future, b])
    }
    const value = list.at(-1)!
    commit(value, false)
    reset()
    fit(value)
  }
  const erase = (target = hit) => {
    if (!target) return
    change((body) => (target.type === 'node' ? removeNode(body, target.i) : body.links.splice(target.i, 1)))
    reset()
    sfx('bolt')
  }
  const check = (next: () => void) => {
    const text = issue(b)
    if (text) return g.toast(text)
    next()
  }
  const trial = () =>
    check(() => {
      test(true)
      reset()
    })
  useEffect(() => {
    const finish = () => {
      modifying.current = undefined
    }
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('blur', finish)
    return () => {
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('blur', finish)
    }
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (g.modal || (e.target as Element).matches('input,select,textarea')) return
      if (e.key === 'Escape' && (run || tool !== 'pick' || hit)) {
        e.preventDefault()
        test(false)
        choose('pick')
        return
      }
      if (run) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        erase()
      }
      if (e.ctrlKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault()
          undo(e.shiftKey)
        }
        if (e.key.toLowerCase() === 'y') {
          e.preventDefault()
          undo(true)
        }
        if (e.key === 's') {
          e.preventDefault()
          g.saveAs(b)
        }
      } else if (+e.key >= 1 && +e.key <= 8) choose(tools[+e.key - 1][0])
      if (e.code === 'Space') {
        e.preventDefault()
        trial()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const ro = new ResizeObserver(() => resize([el.clientWidth, el.clientHeight]))
    ro.observe(el)
    return () => ro.disconnect()
  }, [run])
  const [w, h] = size
  const scale = Math.max(
    1,
    Math.min(w / Math.max(3.7, view.w * 1.45), h / Math.max(2.45, view.h * 1.8)) * view.z,
  )
  const cam: Camera = { w, h, cx: view.cx, cy: view.cy, scale }
  const X = (x: number) => w / 2 + (x - cam.cx) * scale,
    Y = (y: number) => h / 2 + (cam.cy - y) * scale
  const loc = (x: number, y: number) => {
    const r = (v: number) => (snap ? Math.round(v * 10) / 10 : v)
    return { x: r((x - w / 2) / scale + cam.cx), y: r((h / 2 - y) / scale + cam.cy) }
  }
  function find(x: number, y: number): Hit | undefined {
    for (let i = b.nodes.length - 1; i >= 0; i--) {
      const n = b.nodes[i]
      if (Math.hypot(x - X(n.x), y - Y(n.y)) < Math.max(n.r * scale + 5, 10)) return { i, type: 'node' }
    }
    for (let i = b.links.length - 1; i >= 0; i--) {
      const l = b.links[i],
        a = b.nodes[l.a],
        z = b.nodes[l.b],
        u = x - X(a.x),
        v = y - Y(a.y),
        dx = X(z.x) - X(a.x),
        dy = Y(z.y) - Y(a.y)
      const t = clamp((u * dx + v * dy) / (dx * dx + dy * dy), 0, 1)
      if (Math.hypot(u - dx * t, v - dy * t) < Math.max(8, scale * 0.075)) return { i, type: 'link' }
    }
  }
  const paint = () => {
    if (!canvas.current || !w || !h) return
    const { c } = context(canvas.current),
      m = pointer.current
    const body = drag.current?.preview || b,
      hover = find(m.x, m.y)
    c.clearRect(0, 0, w, h)
    function line(x: number, y: number, u: number, v: number, color: string, thickness = 1) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.strokeStyle = color
      c.lineWidth = thickness
      c.stroke()
    }
    const step = scale < 70 ? 0.5 : 0.1
    for (let i = Math.floor((cam.cx - (0.5 * w) / scale) / step); X(i * step) < w; i++) {
      const a = X(i * step)
      line(a, 0, a, h, i % 5 ? '#b5f7ff0c' : '#b5f7ff20')
    }
    for (let i = Math.floor((cam.cy - (0.5 * h) / scale) / step); Y(i * step) > 0; i++) {
      const a = Y(i * step)
      line(0, a, w, a, i % 5 ? '#b5f7ff0c' : '#b5f7ff20')
    }
    if (body.nodes.length) {
      const base = Y(Math.min(...body.nodes.map((n) => n.y - n.r)))
      c.setLineDash([6, 6])
      line(0, base, w, base, '#71e4d680')
      c.setLineDash([])
      c.fillStyle = '#77abbb'
      c.font = '11px Microsoft YaHei'
      c.fillText('接地线', 14, base - 6)
    }
    const lit = (target?: Hit, ink = '#60eed2') => {
      if (!target) return
      const i = target.i
      if (target.type === 'node') {
        const n = body.nodes[i]
        if (!n) return
        c.beginPath()
        c.arc(X(n.x), Y(n.y), n.r * scale + 5, 0, Math.PI * 2)
        c.lineWidth = 2.5
        c.strokeStyle = ink
        c.stroke()
      } else {
        const l = body.links[i]
        if (!l) return
        const a = body.nodes[l.a],
          z = body.nodes[l.b]
        line(X(a.x), Y(a.y), X(z.x), Y(z.y), ink, scale * 0.18 + 6)
      }
    }
    lit(hit)
    lit(hover, tool === 'delete' ? '#ff614c' : '#ffffff99')
    if (first !== undefined && b.nodes[first]) {
      const n = b.nodes[first]
      lit({ type: 'node', i: first }, '#ffc449')
      c.setLineDash([8, 5])
      line(X(n.x), Y(n.y), m.x, m.y, '#ffc449', 3)
      c.setLineDash([])
    }
    drawCreature(c, cam, body, pose(body), 1, false)
    if (!hover && m.x > 0 && ns.includes(tool as Kind)) {
      const p = loc(m.x, m.y),
        n = part(p.x, p.y, tool as Kind),
        preview = { ...b, nodes: [n], links: [] }
      drawCreature(c, cam, preview, pose(preview), 0.52, false)
    }
    function lock(x: number, y: number) {
      c.fillStyle = '#ffbf39'
      c.fillRect(x - 6, y - 4, 12, 9)
      c.beginPath()
      c.arc(x, y - 4, 4, Math.PI, Math.PI * 2)
      c.strokeStyle = '#ffbf39'
      c.lineWidth = 2
      c.stroke()
    }
    body.nodes.forEach((n) => {
      if (n.locked) lock(X(n.x) + n.r * scale, Y(n.y) - n.r * scale)
    })
    body.links.forEach((l) => {
      if (l.locked) {
        const a = body.nodes[l.a],
          z = body.nodes[l.b]
        lock(X((a.x + z.x) / 2), Y((a.y + z.y) / 2))
      }
    })
    const ruler = scale > 175 ? 0.5 : scale < 50 ? 2 : 1
    line(18, h - 20, 18 + scale * ruler, h - 20, '#85acb9', 2)
    c.font = '12px Bahnschrift'
    c.fillStyle = '#a4ced8'
    c.fillText(ruler + ' m', 18, h - 26)
  }
  useEffect(paint)
  function connect(a: number, target: Hit | undefined, x: number, y: number) {
    const n = structuredClone(b),
      p = loc(x, y)
    const i = target?.type === 'node' ? target.i : n.nodes.push(part(p.x, p.y, 'joint')) - 1
    if (i === a) {
      from(undefined)
      return
    }
    const idx = n.links.findIndex((l) => (l.a === a && l.b === i) || (l.a === i && l.b === a))
    const kind = tool as LinkKind,
      l = { a, b: i, kind, ...attributes(kind) }
    if (idx >= 0) n.links[idx] = l
    else n.links.push(l)
    if (commit(n)) {
      from(undefined)
      select({ type: 'link', i: idx >= 0 ? idx : n.links.length - 1 })
      sfx('bolt')
    }
  }
  function point(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect()
    return (pointer.current = { x: e.clientX - r.left, y: e.clientY - r.top })
  }
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    const { x, y } = point(e),
      target = find(x, y),
      p = loc(x, y)
    if (e.button === 2) {
      choose('pick')
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    if (e.button === 1 || e.altKey) {
      drag.current = { x, y, cam: view }
      return
    }
    if (tool === 'pick') {
      select(target)
      if (target?.type === 'node') drag.current = { x, y, node: target.i }
      else if (!target) drag.current = { x, y, cam: view }
    } else if (tool === 'delete') erase(target)
    else if (ns.includes(tool as Kind)) {
      if (target?.type === 'node') {
        select(target)
        return
      }
      if (change((n) => n.nodes.push(part(p.x, p.y, tool as Kind)))) {
        select({ type: 'node', i: b.nodes.length })
        sfx('bolt')
      }
    } else if (first !== undefined) connect(first, target, x, y)
    else {
      let a = target?.type === 'node' ? target.i : b.nodes.length
      if (a === b.nodes.length && !change((n) => n.nodes.push(part(p.x, p.y, 'joint')))) return
      from(a)
      select(undefined)
      drag.current = { x, y, origin: a }
    }
  }
  function move(e: React.PointerEvent) {
    const { x, y } = point(e),
      d = drag.current
    if (d?.cam) pan({ ...d.cam, cx: d.cam.cx - (x - d.x) / scale, cy: d.cam.cy + (y - d.y) / scale })
    else if (d?.node !== undefined && Math.hypot(d.x - x, d.y - y) > 3) {
      const n = (d.preview = structuredClone(b))
      Object.assign(n.nodes[d.node], loc(x, y))
    }
    paint()
  }
  function up(e: React.PointerEvent) {
    const { x, y } = point(e),
      d = drag.current
    drag.current = undefined
    if (d?.preview) {
      if (commit(d.preview)) sfx('bolt')
    }
    if (d?.origin !== undefined && Math.hypot(d.x - x, d.y - y) > 10) connect(d.origin, find(x, y), x, y)
    paint()
  }
  const n = hit?.type === 'node' ? b.nodes[hit.i] : undefined,
    l = hit?.type === 'link' ? b.links[hit.i] : undefined
  const node = (patch: Partial<Part>) => change((v) => Object.assign(v.nodes[hit!.i], patch))
  const link = (patch: Partial<Link>) => change((v) => Object.assign(v.links[hit!.i], patch))
  const invalid = issue(b)
  const learn = (
    <button className="primary tall" onClick={() => check(() => g.configure(b, { track }))}>
      <Waypoints />
      进入进化实验室
      <ChevronRight />
    </button>
  )
  return (
    <main className="workspace enter">
      <div className="studio col">
        <div className="bar flex">
          {run ? (
            <>
              <button onClick={() => test(false)}>
                <ArrowLeft />
                返回编辑
              </button>
              <strong>试跑 / {b.name}</strong>
              <div className="grow" />
              <Course t={track} set={setTrack} />
            </>
          ) : (
            <>
              <button title="新建空白机械" onClick={() => load(empty)}>
                <FilePlus />
                新建
              </button>
              <button title="打开原型或收藏" onClick={() => g.pick(load)}>
                <FolderOpen />
                打开
              </button>
              <button className="icon" title="撤销 Ctrl+Z" disabled={!past.length} onClick={() => undo()}>
                <Undo2 />
              </button>
              <button
                className="icon"
                title="重做 Ctrl+Y"
                disabled={!future.length}
                onClick={() => undo(true)}
              >
                <Redo2 />
              </button>
              <div className="grow" />
              <button
                className={'icon ' + (snap ? 'on' : '')}
                title="吸附到 0.1 米网格"
                onClick={() => toggle(!snap)}
              >
                <Grid2X2 />
              </button>
              <button
                className="icon"
                title="水平翻转"
                onClick={() => change((v) => v.nodes.forEach((n) => (n.x = 2 * bounds(b).cx - n.x)))}
              >
                <FlipHorizontal2 />
              </button>
              <button title="保存 Ctrl+S" onClick={() => g.saveAs(b)}>
                <Save />
                收藏
              </button>
              <button className="primary" onClick={trial}>
                <Play />
                试跑
              </button>
            </>
          )}
        </div>
        {run ? (
          <TestRun b={b} track={track} />
        ) : (
          <>
            <div className="editarea grow">
              <div className="toolbox col">
                {tools.map(([k, name, Icon, hint], i) => (
                  <button
                    key={k}
                    className={tool === k ? 'on' : ''}
                    title={hint + ' [' + (i + 1) + ']'}
                    onClick={() => choose(k)}
                  >
                    <Icon />
                    {name}
                  </button>
                ))}
              </div>
              <div className="blueprintCanvas">
                <canvas
                  ref={canvas}
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={down}
                  onPointerUp={up}
                  onPointerMove={move}
                  onPointerCancel={() => {
                    drag.current = undefined
                    paint()
                  }}
                  onPointerLeave={() => {
                    pointer.current.x = -1
                    paint()
                  }}
                  onWheel={(e) => zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1)}
                  style={{ cursor: tool === 'pick' ? 'grab' : 'crosshair' }}
                />
                <div className="toolhint">
                  {first !== undefined ? '选择终点 · 右键取消' : tools.find((t) => t[0] === tool)?.[3]}
                </div>
                <div className="zoom flex">
                  <button title="缩小" onClick={() => zoom(0.8)}>
                    <ZoomOut />
                  </button>
                  <button title="适应画布" onClick={() => fit()}>
                    <Scan />
                  </button>
                  <button title="放大" onClick={() => zoom(1.25)}>
                    <ZoomIn />
                  </button>
                </div>
                {!b.nodes.length && (
                  <div className="emptyHint">
                    点击放置第一个关节
                    <br />
                    <small>试试用刚杆和活塞连接三个节点</small>
                  </div>
                )}
              </div>
            </div>
            <div className="rack">
              <span>原型库</span>
              {presets.map((p) => (
                <button key={p.name} title={'载入' + p.name} onClick={() => load(p)}>
                  <Sprite b={p} />
                  <small>{p.name}</small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <aside
        className="inspector col"
        onPointerDownCapture={(e) => {
          modifying.current = (e.target as Element).matches('input[type=range]') ? 'start' : undefined
        }}
      >
        <div className="scroll pad col">
          <div className="between">
            <span className="eyebrow">CHASSIS / 机体</span>
            <small>
              {b.nodes.length} 节点 · {b.links.length} 连杆
            </small>
          </div>
          <input
            aria-label="机械名称"
            className="name"
            maxLength={18}
            value={b.name}
            placeholder="输入机械名称"
            onChange={(e) => commit({ ...b, name: e.target.value })}
            onBlur={() => {
              if (!b.name.trim()) commit({ ...b, name: '无名机械' })
            }}
          />
          <div className="palette">
            {colors.map((color) => (
              <button
                key={color}
                aria-label={'涂装 ' + color}
                style={{ background: color }}
                className={b.color === color ? 'painted' : ''}
                onClick={() => commit({ ...b, color })}
              />
            ))}
          </div>
          <Range
            label="全局节律"
            value={b.hz}
            min={0.35}
            max={4}
            step={0.05}
            format={(v) => v.toFixed(2) + ' Hz'}
            set={(hz) => commit({ ...b, hz })}
          />
          <hr />
          {hit && (n || l) ? (
            <>
              <div className="between">
                <h3>
                  {kinds[(n || l)!.kind]} <small>#{hit.i + 1}</small>
                </h3>
                <button className="icon danger" onClick={() => erase()} title="删除部件">
                  <Trash2 />
                </button>
              </div>
              {n && (
                <>
                  <Seg
                    options={ns.map((k) => [k, kinds[k]])}
                    value={n.kind}
                    set={(kind) => node({ kind, rpm: kind === 'wheel' ? (n.rpm ?? 70) : undefined })}
                  />
                  <Range
                    label="半径"
                    min={0.06}
                    max={0.36}
                    step={0.01}
                    value={n.r}
                    format={(v) => (v * 100).toFixed(0) + ' cm'}
                    set={(r) => node({ r })}
                  />
                  <Range
                    label="质量系数"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={n.mass ?? 1}
                    format={(v) => v.toFixed(2) + ' ×'}
                    set={(mass) => node({ mass })}
                  />
                  {n.kind === 'wheel' && (
                    <Range
                      label="转速 · 0 为随动"
                      min={-120}
                      max={120}
                      value={n.rpm ?? 0}
                      format={(v) => v.toFixed(0) + ' rpm'}
                      set={(rpm) => node({ rpm })}
                    />
                  )}
                  <Lock locked={n.locked} toggle={() => node({ locked: !n.locked })} />
                </>
              )}
              {l && (
                <>
                  <Seg options={ls.map((k) => [k, kinds[k]])} value={l.kind} set={(kind) => link({ kind })} />
                  {l.kind === 'muscle' && (
                    <>
                      <Range
                        label="伸缩幅度"
                        min={0.02}
                        max={0.42}
                        step={0.01}
                        value={l.amp ?? 0.2}
                        format={(v) => (v * 100).toFixed(0) + ' %'}
                        set={(amp) => link({ amp })}
                      />
                      <Range
                        label="初相位"
                        min={0}
                        max={360}
                        value={
                          l.phase === Math.PI * 2
                            ? 360
                            : (((((l.phase || 0) * 180) / Math.PI) % 360) + 360) % 360
                        }
                        format={(v) => v.toFixed(0) + '°'}
                        set={(t) => link({ phase: (t * Math.PI) / 180 })}
                      />
                      <Range
                        label="节律倍率"
                        min={0.5}
                        max={2}
                        step={0.05}
                        value={l.freq ?? 1}
                        format={(v) => v.toFixed(2) + ' ×'}
                        set={(freq) => link({ freq })}
                      />
                      <Range
                        label="触地时相位偏移"
                        min={-0.5}
                        max={0.5}
                        step={0.01}
                        value={l.feedback ?? 0}
                        format={(v) => (v * 360).toFixed(0) + '°'}
                        set={(feedback) => link({ feedback })}
                      />
                    </>
                  )}
                  <Lock locked={l.locked} toggle={() => link({ locked: !l.locked })} />
                </>
              )}
              <small>结构锁只影响协同进化，节律和转速仍可学习。</small>
            </>
          ) : (
            <>
              <h3>
                <Lightbulb /> {run ? '运动观察' : '改造提示'}
              </h3>
              <p>
                {run
                  ? '切换赛道比较步态。打开准星显示质心轨迹和接地点，暂停后可逐帧检查。'
                  : '选中部件可调整属性，拖动节点改变姿态。选用活塞，依次点击两个节点，就能给它装上动力。'}
              </p>
              {!run && (
                <button className="on" onClick={() => g.dialog('lesson')}>
                  十步装配课 · 跟做一台
                  <ChevronRight />
                </button>
              )}
              {!run && (
                <button onClick={() => g.dialog('guide')}>
                  查看操作手册
                  <ChevronRight />
                </button>
              )}
            </>
          )}
        </div>
        <div className="actions col">
          <small>
            {invalid || (!active(b) ? '尚无动力，协同进化可尝试长出新部件' : '草稿已自动保存 · 可随时试跑')}
          </small>
          {learn}
        </div>
      </aside>
    </main>
  )
}
function TestRun({ b, track }: { b: Body; track: (typeof tracks)[number] }) {
  const pb = usePlayback()
  return (
    <>
      <div className="stage grow">
        <Scene {...pb.scene} bodies={[b]} resetKey={b.color + b.hz} track={track} duration={12} loop />
        <Meters result={pb.frame.rs[0]} />
      </div>
      <Transport pb={pb} duration={12} />
    </>
  )
}
