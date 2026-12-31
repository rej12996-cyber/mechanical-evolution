import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Play, Pause, RotateCcw, Trophy, ArrowUpRight } from 'lucide-react'
import type { Body, Candidate } from './core'
import { game as g } from './store'
import { goals, kinds, unit } from './model'
import { Scene } from './view'
import { download, pad } from './ui'
import { score } from './sim/evolution'
import { sfx } from './sound'

export function mutationSummary(cur: Body, prior: Body) {
  const diff = (n: number) => (n > 0 ? '+' + n : n.toString())
  const a = cur.nodes.length - prior.nodes.length,
    b = cur.links.length - prior.links.length
  if (a || b) return [a ? '节点 ' + diff(a) : '', b ? '连杆 ' + diff(b) : ''].filter(Boolean).join('　')
  const changes: { weight: number; text: string }[] = []
  const note = (weight: number, text: string) => changes.push({ weight: Math.abs(weight), text })
  const hz = cur.hz - prior.hz
  note(hz / 3, '节律 ' + prior.hz.toFixed(2) + ' → ' + cur.hz.toFixed(2) + ' Hz')
  cur.nodes.forEach((n, i) => {
    const p = prior.nodes[i],
      j = '#' + (i + 1) + ' '
    if (n.kind !== p.kind) note(2, '节点 ' + j + kinds[p.kind] + ' → ' + kinds[n.kind])
    note(
      ((n.rpm ?? 0) - (p.rpm ?? 0)) / 180,
      '轮组 ' + j + Math.round(p.rpm || 0) + ' → ' + Math.round(n.rpm || 0) + ' rpm',
    )
    note(n.r - p.r, '节点 ' + j + '半径 ' + (n.r * 100).toFixed(1) + ' cm')
    const d = Math.hypot(n.x - p.x, n.y - p.y)
    note(d * 2, '节点 ' + j + '移动 ' + (d * 100).toFixed(1) + ' cm')
    note((n.mass || 1) - (p.mass || 1), '节点 ' + j + '配重 ' + (n.mass || 1).toFixed(2) + '×')
  })
  cur.links.forEach((n, i) => {
    const p = prior.links[i],
      j = '#' + (i + 1) + ' '
    if (n.kind !== p.kind) note(2, '连杆 ' + j + kinds[p.kind] + ' → ' + kinds[n.kind])
    if (n.kind !== 'muscle') return
    const raw = (n.phase || 0) - (p.phase || 0),
      angle = Math.atan2(Math.sin(raw), Math.cos(raw))
    note(angle / Math.PI, '活塞 ' + j + '相位 ' + diff(Math.round((angle * 180) / Math.PI)) + '°')
    note((n.amp ?? 0.2) - (p.amp ?? 0.2), '活塞 ' + j + '幅度 ' + Math.round((n.amp ?? 0.2) * 100) + '%')
    note((n.freq || 1) - (p.freq || 1), '活塞 ' + j + '倍率 ' + (n.freq || 1).toFixed(2) + '×')
    note(
      (n.feedback || 0) - (p.feedback || 0),
      '活塞 ' + j + '触地偏移 ' + Math.round((n.feedback || 0) * 360) + '°',
    )
  })
  const first = changes.sort((a, b) => b.weight - a.weight)[0]
  return !first || first.weight < 0.001 ? '保持上一代的参数' : first.text
}
type Moment = { index: number; rank: number; title: string; c: Candidate; change: string }
function moments() {
  const base = g.gens[0].baseline!,
    last = g.gens.at(-1)!
  const result: Moment[] = [
    {
      index: 1,
      rank: g.gens[0].population.findIndex((p) => p.origin === '原始设计'),
      title: '最初的设计',
      c: base,
      change: base.body.name + ' · 原始参数',
    },
  ]
  const first = g.gens[0],
    low = first.population.at(-1)!
  if (low.fitness < base.fitness - 0.01 && low.result.stable)
    result.push({
      index: 1,
      rank: first.population.length - 1,
      title: '一次失败的尝试',
      c: low,
      change: mutationSummary(low.body, base.body),
    })
  const record = g.gens
    .map((t, i) => ({ i, delta: t.best.fitness - (g.gens[i - 1]?.best || base).fitness }))
    .filter(({ i, delta }) => delta > 0.005 && i < last.index - 1)
  record.sort((a, b) => b.delta - a.delta)
  const peaks = record.slice(0, 4).sort((a, b) => a.i - b.i)
  for (const i of [...peaks.map((t) => t.i), last.index - 1]) {
    const c = g.gens[i].best
    const parent = c.ancestor ? g.gens[c.ancestor[0] - 1].population[c.ancestor[1]] : base
    result.push({
      index: i + 1,
      rank: 0,
      title: i === last.index - 1 ? '末代冠军' : i === 0 ? '首代优胜' : '成绩突破',
      c,
      change: mutationSummary(c.body, parent.body),
    })
  }
  return result
}
export function csv() {
  const rows = [
    '代数,冠军分,均分,多样性,原型分,主场位移_m,腾跃_m,做功_J,副场分,节点数,连杆数,节律_Hz,来源,主亲本代,主亲本名次,交叉亲本代,交叉亲本名次',
  ]
  for (const gen of g.gens) {
    const c = gen.best,
      r = c.result
    rows.push(
      [
        gen.index,
        c.fitness,
        gen.mean,
        gen.diversity,
        g.gens[0].baseline?.fitness,
        r.distance,
        r.jump,
        r.energy,
        c.secondary && score(c.secondary, g.cfg.goal),
        c.body.nodes.length,
        c.body.links.length,
        c.body.hz,
        c.origin,
        c.ancestor?.[0],
        c.ancestor && c.ancestor[1] + 1,
        c.donor?.[0],
        c.donor && c.donor[1] + 1,
      ].join(','),
    )
  }
  download(
    g.family!.name + '-实验记录.csv',
    new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  )
}
export function Reel() {
  const steps = useMemo(moments, [])
  const [index, pick] = useState(0),
    [paused, pause] = useState(false),
    [time, seek] = useState(0),
    [take, go] = useState(0)
  const m = steps[index],
    last = index === steps.length - 1
  const change = (i: number) => {
    sfx('bolt')
    go(take + 1)
    seek(0)
    pick(i)
    pause(false)
  }
  const c = g.cfg
  const race = () => {
    const rivals = [
      steps[0],
      ...steps
        .slice(1)
        .filter((m) => m.rank === 0)
        .slice(-3),
    ]
    g.arena = {
      entries: rivals.map((m) => ({
        ...m.c.body,
        name: m === rivals[0] ? '原始设计' : '第 ' + m.index + ' 代',
      })),
      goal: c.goal,
      track: c.track,
      duration: c.duration,
      returnTo: 'race',
    }
    g.go('race')
  }
  return (
    <div className="reel col">
      <div className="stage">
        <Scene
          bodies={[m.c.body]}
          track={c.track}
          resetKey={take}
          speed={Math.max(1, c.duration / 5)}
          duration={c.duration}
          paused={paused}
          tick={(t, _v, done) => {
            seek(t)
            if (done) {
              if (!last) change(index + 1)
              else pause(true)
            }
          }}
        />
        <div className="reelTitle" key={take}>
          <div className="eyebrow">
            G{pad(m.index)} / #{pad(Math.max(0, m.rank) + 1)}
          </div>
          <h2>{m.title}</h2>
          <span>{m.change}</span>
        </div>
        <div className="reelScore">
          <small>{c.secondary ? '双场综合' : goals[c.goal]}</small>
          <strong>
            {m.c.fitness.toFixed(2)} {unit(c.goal)}
          </strong>
        </div>
      </div>
      <div className="parts flex">
        {steps.map((s, i) => (
          <button key={i} className={i === index ? 'on' : ''} onClick={() => change(i)}>
            <i style={{ width: (i === index ? time / c.duration : i < index ? 1 : 0) * 100 + '%' }} />
            {!i ? '原型' : s.rank > 0 ? '失利' : 'G' + s.index}
          </button>
        ))}
      </div>
      <div className="between">
        <div className="flex">
          <button className="icon" disabled={!index} title="上一段" onClick={() => change(index - 1)}>
            <ChevronLeft />
          </button>
          <button
            className="icon"
            title="暂停 / 继续"
            onClick={() => (last && time >= c.duration ? change(0) : pause(!paused))}
          >
            {last && time >= c.duration ? <RotateCcw /> : paused ? <Play /> : <Pause />}
          </button>
          <button className="icon" title="下一段" disabled={last} onClick={() => change(index + 1)}>
            <ChevronRight />
          </button>
        </div>
        <small>主场回放 · {Math.max(1, c.duration / 5).toFixed(1)}×</small>
        <div className="flex">
          <button onClick={race}>
            <Trophy />
            历代对决
          </button>
          <button
            className="primary"
            onClick={() => {
              g.watch = 'focus'
              g.select(m.index, Math.max(0, m.rank))
              g.close()
            }}
          >
            查看此个体
            <ArrowUpRight />
          </button>
        </div>
      </div>
    </div>
  )
}
