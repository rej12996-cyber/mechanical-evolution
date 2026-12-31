import { useEffect, useMemo, useState } from 'react'
import { Check, Dices, Play, RotateCcw, ShieldCheck, Weight } from 'lucide-react'
import type { Track } from './core'
import type { Observation, Reading, ValidationJob } from './sim/validationWorker'
import { terrain, wild } from './sim/tracks'
import { game as g } from './store'
import { goals, seed, unit } from './model'
import './validation.css'

const count = 5
const digits = (v: number) => String(v).padStart(2, '0')
const value = (n: Reading | undefined, sign = false) =>
  n == null
    ? n === null
      ? '失稳'
      : '—'
    : (sign && n >= 0.005 ? '+' : '') + (Math.abs(n) < 0.005 ? 0 : n).toFixed(2)
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined)
const num = (n: Reading): n is number => n !== null

function unknownCourses(first: number) {
  const exclude = new Set<number>()
  const seen = new Set<string>()
  // Filter primary and secondary training tracks, including known parent
  // routes. Reopening a report on another rank gives a paired comparison.
  let cfg: typeof g.cfg | undefined = g.cfg,
    source = g.parent
  while (cfg) {
    for (const t of [cfg.track, cfg.secondary]) if (t?.id === 'wild') exclude.add(t.seed)
    if (!source || seen.has(source.id)) break
    seen.add(source.id)
    const f = g.families.find((item) => item.id === source?.id)
    cfg = f?.config
    source = f?.parent
  }
  const courses: Track[] = []
  for (let i = 0; courses.length < count; i++) {
    const id = (first + 104729 * i) >>> 0
    if (!exclude.has(id)) courses.push(wild(id))
  }
  return courses
}

function Profile({ track }: { track: Track }) {
  const road = terrain(track)
  const y = Array.from({ length: 76 }, (_, i) => road.height(i / 5))
  const scale = 12 / Math.max(0.35, ...y.map(Math.abs))
  const d = y.map((v, i) => (i ? 'L' : 'M') + i + ' ' + (14 - v * scale).toFixed(2)).join(' ')
  return (
    <svg className="val-profile" aria-hidden="true" viewBox="0 0 75 29" preserveAspectRatio="none">
      <path d={d + 'L75 29H0Z'} fill="currentColor" opacity=".16" />
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Validation({ onWatch }: { onWatch: (t: Track) => void }) {
  const [first, setFirst] = useState(391255)
  const [editing, edit] = useState(String(first))
  const [perturb, change] = useState(false)
  const [retry, restart] = useState(0)
  const [report, setReport] = useState<{ job: ValidationJob; rows: Observation[]; failed?: boolean }>()
  const current = g.shown,
    original = g.body,
    { duration, goal } = g.cfg
  const before = current.nodes[0].mass ?? 1
  const mass = before >= 2 ? 1.6 : Math.min(2, before * 1.25)
  const job = useMemo<ValidationJob>(
    () => ({ current, original, mass, goal, duration, courses: unknownCourses(first) }),
    [first, current, original, mass, goal, duration, retry],
  )
  useEffect(() => {
    let worker: Worker | undefined
    let active = true
    const rows: Observation[] = []
    const failed = () => {
      if (active) setReport({ job, rows: [], failed: true })
    }
    try {
      worker = new Worker(new URL('./sim/validationWorker.ts', import.meta.url), { type: 'module' })
      worker.onerror = failed
      worker.onmessageerror = failed
      worker.onmessage = ({ data }: MessageEvent<Observation>) => {
        if (!active) return
        rows.push(data)
        setReport({ job, rows: [...rows] })
        if (rows.length === count) worker?.terminate()
      }
      worker.postMessage(job)
    } catch {
      failed()
    }
    return () => {
      active = false
      worker?.terminate()
    }
  }, [job])
  const rows = job === report?.job ? report.rows : []
  const failure = job === report?.job && report.failed
  const ready = rows.length === count
  const matched = rows.filter(
    (r): r is Observation & { current: number; original: number } => num(r.current) && num(r.original),
  )
  const wins = matched.filter((r) => r.current > r.original).length
  const a = avg(matched.map((r) => r.current)),
    b = avg(matched.map((r) => r.original))
  const changed = matched.map((r) => r.altered).filter(num)
  const values = rows.flatMap((r) => [r.current, r.original, ...(perturb ? [r.altered] : [])]).filter(num)
  const lo = Math.min(0, ...values),
    hi = Math.max(0, ...values)
  const span = Math.max(hi - lo, 1e-8)
  const zero = (-lo / span) * 100
  const bar = (n: Reading | undefined, cls: string) => (
    <i
      className={cls}
      style={{
        left: zero + (Math.min(0, n ?? 0) / span) * 100 + '%',
        width: (Math.abs(n ?? 0) / span) * 100 + '%',
      }}
    />
  )
  const u = unit(goal)
  const shown = (n: number | undefined, signed = false) => (ready ? value(n, signed) : '—')
  function setSeed(n: number) {
    const s = Math.max(0, Math.min(4294967295, n)) >>> 0
    edit(String(s))
    setFirst(s)
  }
  return (
    <div className={'validation' + (perturb ? ' val-extra' : '')} aria-busy={!ready && !failure}>
      <div className="val-top">
        <div>
          <b className="val-identity" title={current.name}>
            {current.name}
          </b>
          <span className="digits">
            G{g.viewing} · #{digits(g.rank + 1)}
          </span>
          <span>
            {goals[goal]} · {duration} 秒
          </span>
        </div>
        <label>
          地形组种子
          <input
            className="digits"
            aria-label="地形组种子"
            inputMode="numeric"
            maxLength={10}
            value={editing}
            onChange={(e) => edit(e.target.value.replace(/\D/g, ''))}
            onBlur={() => setSeed(editing === '' ? first : Number(editing))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
        </label>
        <button onClick={() => setSeed(seed())} title="随机生成另一组五条地形">
          <Dices />
          换一组
        </button>
      </div>
      <div className="val-summary" aria-live="polite">
        <div>
          <small>当前均值</small>
          <strong className="digits gold">{shown(a)}</strong> {u}
        </div>
        <div>
          <small>原型均值</small>
          <strong className="digits">{shown(b)}</strong> {u}
        </div>
        <div>
          <small>胜过原型</small>
          <strong className="digits">{ready ? wins : '—'}</strong> / {ready ? matched.length : count} 场
        </div>
        <div>
          {perturb ? (
            <>
              <small>改配重后均值</small>
              <strong className="digits mint">{shown(avg(changed))}</strong> {u}
            </>
          ) : (
            <>
              <small>平均差值</small>
              <strong className={'digits ' + (a != null && b != null && a < b ? 'bad' : 'mint')}>
                {shown(a != null && b != null ? a - b : undefined, true)}
              </strong>{' '}
              {u}
            </>
          )}
        </div>
      </div>
      <div className="val-table">
        <div className="val-row val-header">
          <span>陌生地形</span>
          <span>成绩对照 · {u}</span>
          <span className="gold">当前</span>
          <span>原型</span>
          {perturb && <span className="mint">改配重</span>}
          <span>差值</span>
          <span />
        </div>
        {job.courses.map((t, i) => {
          const r = rows[i]
          const diff = r && num(r.current) && num(r.original) ? r.current - r.original : undefined
          return (
            <button
              key={t.seed}
              className="val-row val-course"
              onClick={() => onWatch(t)}
              aria-label={'回看地形 ' + t.seed}
              aria-description={
                '当前 ' +
                value(r?.current) +
                '，原型 ' +
                value(r?.original) +
                (perturb ? '，改配重 ' + value(r?.altered) : '')
              }
              title={
                '回看 #' +
                t.seed +
                '　重力 ' +
                t.gravity +
                ' m/s²　摩擦 ×' +
                t.friction +
                '　风速 ' +
                t.wind +
                ' m/s'
              }
            >
              <span className="val-id digits">
                <Profile track={t} />#{t.seed}
              </span>
              <span className="val-bars" aria-hidden="true">
                <i className="val-zero" style={{ left: zero + '%' }} />
                {bar(r?.current, 'val-current')}
                {bar(r?.original, 'val-original')}
                {perturb && bar(r?.altered, 'val-altered')}
              </span>
              <span className="digits gold">{value(r?.current)}</span>
              <span className="digits">{value(r?.original)}</span>
              {perturb && <span className="digits mint">{value(r?.altered)}</span>}
              <span
                className={
                  'digits ' + (diff == null || Math.abs(diff) < 0.005 ? '' : diff < 0 ? 'bad' : 'mint')
                }
              >
                {value(diff, true)}
              </span>
              <Play />
            </button>
          )
        })}
      </div>
      <div className="val-option">
        <button aria-pressed={perturb} className={perturb ? 'on' : ''} onClick={() => change(!perturb)}>
          {perturb ? <Check /> : <Weight />}配重扰动
        </button>
        <small>
          仅在验证中调整当前个体的 1 号节点{' '}
          <b className="digits">
            {before.toFixed(2)}× → {mass.toFixed(2)}×
          </b>
        </small>
        <span className="val-status" role="status">
          {failure ? (
            <button className="link" onClick={() => restart(retry + 1)}>
              <RotateCcw />
              计算失败，重试
            </button>
          ) : ready ? (
            <>
              <ShieldCheck />
              不计入训练
            </>
          ) : (
            '计算中 ' + rows.length + ' / ' + count
          )}
        </span>
      </div>
      <small>差值和胜场按未舍入的成绩计算。点选任一行，在该地形回看未改配重的个体。</small>
      {ready && (matched.length < count || (perturb && changed.length < count)) && (
        <small className="bad">失稳场次不参与相应统计。</small>
      )}
    </div>
  )
}
