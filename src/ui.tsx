import { type ReactNode } from 'react'
import { ChevronDown, ChevronRight, LockKeyhole, LockKeyholeOpen } from 'lucide-react'
import { game as g } from './store'
import type { Body, Track } from './core'
import { label } from './model'
import { Sprite } from './view'
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 52 44" fill="none">
      <path fill="currentColor" d="M2 35 15 5h8l3 13L37 5h13L37 35H26l7-16-11 12-3-13-7 17Z" />
      <path d="M13 40h24" stroke="currentColor" strokeWidth="2" />
      <circle cx="43" cy="36" r="3" fill="currentColor" />
    </svg>
  )
}
export function Seg<T extends number | string>({
  options,
  value,
  set,
}: {
  options: readonly (readonly [T, ReactNode])[]
  value: T
  set: (t: T) => void
}) {
  return (
    <div className="seg">
      {options.map(([k, name]) => (
        <button key={k} className={value === k ? 'on' : ''} onClick={() => set(k)}>
          {name}
        </button>
      ))}
    </div>
  )
}
export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  set,
  format,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  set: (v: number) => void
  format?: (v: number) => string
}) {
  return (
    <label className="range">
      <span className="between">
        {label}
        <b className="digits">{format ? format(value) : value}</b>
      </span>
      <input
        type="range"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  )
}
export const Lock = ({ locked, toggle }: { locked?: boolean; toggle: () => void }) => (
  <button title="协同进化时保留此结构，控制参数仍可学习" onClick={toggle} className={locked ? 'on' : ''}>
    {locked ? <LockKeyhole /> : <LockKeyholeOpen />}
    {locked ? '结构已锁定' : '锁定结构'}
  </button>
)
export function Course({ t, set }: { t: Track; set: (t: Track) => void }) {
  return (
    <button className="between course" onClick={() => g.course(t, set)}>
      <b>{label(t)}</b>
      <ChevronDown />
    </button>
  )
}
export function BodyButton({
  body,
  choose,
  title,
}: {
  body: Body
  choose: (b: Body) => void
  title?: string
}) {
  return (
    <button className="bodybtn flex" onClick={() => g.pick(choose, title)}>
      <Sprite b={body} />
      <div className="grow">
        <b>{body.name}</b>
        <small>
          {body.nodes.length} 节点 · {body.links.length} 连杆
        </small>
      </div>
      <ChevronRight />
    </button>
  )
}
export const pad = (i: number) => String(i).padStart(2, '0')
export function Heading({ en, title, children }: { en: string; title: string; children?: ReactNode }) {
  return (
    <div className="heading between">
      <div>
        <div className="eyebrow">{en}</div>
        <h2>{title}</h2>
      </div>
      <div className="flex">{children}</div>
    </div>
  )
}
export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.download = name.replace(/[\\/:*?"<>|]/g, '_')
  a.href = url
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
