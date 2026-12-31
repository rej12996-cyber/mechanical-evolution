import type { Body, Config, Generation, Track } from './core'
import {
  type Race,
  type Save,
  type Family,
  type Mission,
  type Model,
  type Page,
  seed,
  uid,
  issue,
  active,
  restriction,
  missionId,
  medal,
} from './model'
import { presets } from './sim/presets'
import { tracks } from './sim/tracks'
import { blueprints } from './sim/blueprints'
import { missions } from './model'
import { score } from './sim/evolution'
import * as db from './db'
import { sfx, mix } from './sound'

declare global {
  interface Window {
    desktop?: { quit(): void; fullscreen(): void }
  }
}
export type Dialog =
  | { type: 'settings' | 'guide' | 'families' | 'ancestry' | 'import' | 'reel' | 'lesson' }
  | { type: 'validation'; watch: (t: Track) => void }
  | { type: 'confirm'; title: string; message: string; accept: () => void }
  | { type: 'save'; body: Body; from?: string }
  | { type: 'share'; body: Body }
  | { type: 'body'; title: string; choose: (b: Body) => void }
  | { type: 'course'; choose: (t: Track) => void; current: Track }
  | { type: 'rename'; family: Family }
const key = 'mech.evo.save.1'
function load(): Save {
  const save: Save = { draft: presets[0], models: [], records: {}, music: 0.26, fx: 0.48, quality: 1.5 }
  try {
    return { ...save, ...JSON.parse(localStorage.getItem(key) || '{}') }
  } catch {
    return save
  }
}
class Store {
  save = load()
  page: Page = 'home'
  modal?: Dialog
  message = ''
  alertTimer = 0
  revision = 0
  listeners = new Set<() => void>()
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  notify = () => {
    this.revision++
    this.listeners.forEach((fn) => fn())
  }
  update = (p: Partial<Save> = {}) => {
    Object.assign(this.save, p)
    try {
      localStorage.setItem(key, JSON.stringify(this.save))
    } catch {
      this.toast('存档空间不足，请先导出作品再清理机库')
    }
    this.notify()
  }
  toast = (message: string) => {
    this.message = message
    clearTimeout(this.alertTimer)
    this.alertTimer = window.setTimeout(() => {
      this.message = ''
      this.notify()
    }, 2850)
    this.notify()
  }
  open = (d: Dialog) => {
    this.modal = d
    this.notify()
  }
  close = () => {
    this.modal = undefined
    this.notify()
  }
  go = (p: Page) => {
    if (this.page === 'lab' && p !== 'lab') this.stop()
    this.page = p
    this.close()
  }
  pick = (choose: (b: Body) => void, title = '选择机械') => this.open({ type: 'body', title, choose })
  course = (current: Track, choose: (t: Track) => void) => this.open({ type: 'course', current, choose })
  dialog = (type: 'guide' | 'families' | 'settings' | 'import' | 'ancestry' | 'reel' | 'lesson') =>
    this.open({ type })
  confirm = (title: string, message: string, accept: () => void) =>
    this.open({ type: 'confirm', title, message, accept })
  editorRevision = 0
  edit = (body: Body) => {
    this.editorRevision++
    this.update({ draft: structuredClone(body) })
    this.go('workshop')
  }
  saveAs = (body: Body, from?: string) => {
    const msg = issue(body)
    if (msg) return this.toast(msg)
    this.open({ type: 'save', body, from })
  }
  add = (body: Body, from?: string) => {
    this.update({ models: [{ id: uid(), body, from }, ...this.save.models] })
    sfx('success')
    this.toast('已将「' + body.name + '」存入机库')
  }
  remove = (m: Model) =>
    this.confirm('移除作品？', '将从机库中移除「' + m.body.name + '」。已开始的进化路线不受影响。', () => {
      this.update({ models: this.save.models.filter((item) => item.id !== m.id) })
    })
  get all(): Model[] {
    return [
      ...(issue(this.save.draft) ? [] : [{ id: 'draft', body: this.save.draft, from: '工坊草稿' }]),
      ...this.save.models,
      ...blueprints
        .filter((p) => p.need <= this.medals)
        .map((p) => ({ id: 'reward' + p.need, body: p.body, from: '远征图纸' })),
      ...this.families.flatMap((f) =>
        this.latest[f.id]
          ? [{ id: f.id, body: { ...this.latest[f.id], name: f.name + ' · G' + f.count }, from: '路线冠军' }]
          : [],
      ),
      ...presets.map((body, i) => ({ body, id: 'p' + i, from: '原型库' })),
    ]
  }
  get medals() {
    const all = missions()
    const regular = all
      .slice(0, 9)
      .reduce((sum, m) => sum + medal(m, this.save.records[missionId(m)]?.score ?? -1), 0)
    const daily = Math.max(
      0,
      ...Object.entries(this.save.records)
        .filter(([k]) => k.startsWith('wild-'))
        .map(([, v]) => medal(all[9], v.score)),
    )
    return regular + daily
  }
  // Only the active run lives in RAM. Each generation and its metadata commit together.
  families: Family[] = []
  latest: Record<string, Body> = {}
  family?: Family
  gens: Generation[] = []
  viewing = 0
  rank = 0
  parent?: Family['parent']
  body = presets[0]
  cfg: Config = {
    track: tracks[0],
    mode: 'brain',
    goal: 'distance',
    size: 24,
    mutation: 1,
    duration: 8,
    seed: seed(),
  }
  pace = 1
  running = false
  busy = false
  limit = 50
  watch = 'focus' as 'focus' | 'grid' | 'compare'
  private timer = 0
  private worker?: Worker
  private token = 0
  private fail = () => {
    this.stop()
    this.toast('无法写入进化档案，请检查磁盘空间并导出作品')
  }
  constructor() {
    mix(this.save.music, this.save.fx)
    db.list()
      .then(async (fs) => {
        this.families = fs.sort((a, b) => b.time - a.time)
        this.notify()
        await Promise.all(
          fs.map(async (f) => {
            const b = await db.latest(f.id, f.count)
            if (b) this.latest[f.id] = b.best.body
          }),
        )
        this.notify()
      })
      .catch(this.fail)
  }
  get gen() {
    return this.gens[this.viewing - 1]
  }
  get selected() {
    return this.gen?.population[this.rank]
  }
  get shown() {
    return this.selected?.body || this.body
  }
  configure = (body: Body, config?: Partial<Config>, parent?: Family['parent']) => {
    const msg = issue(body)
    if (msg) return this.toast(msg)
    this.stop()
    this.family = undefined
    this.gens = []
    this.body = body
    this.viewing = 0
    this.rank = 0
    this.parent = parent
    this.cfg = { ...this.cfg, seed: seed(), ...config }
    if (!active(body)) this.cfg.mode = 'both'
    this.watch = 'focus'
    this.go('lab')
  }
  branch = () =>
    this.configure(
      this.shown,
      {},
      this.family ? { id: this.family.id, gen: this.viewing, rank: this.rank } : undefined,
    )
  setConfig = (patch: Partial<Config>) => {
    if (this.running || this.gens.length) return
    this.cfg = { ...this.cfg, ...patch }
    this.notify()
  }
  stop = () => {
    this.token++
    this.worker?.terminate()
    this.worker = undefined
    clearTimeout(this.timer)
    this.running = this.busy = false
    this.notify()
  }
  start = (one = false) => {
    if (this.running || this.busy) return
    if (this.family && !this.family.count) this.family = undefined
    if (!active(this.body) && this.cfg.mode === 'brain')
      return this.toast('这台机械没有动力，请加装活塞、电机轮或选择协同进化')
    if (!active(this.body) && this.body.links.every((l) => l.locked))
      return this.toast('所有连杆均已锁定，且机体没有动力。请先解锁一根连杆或增加动力')
    if (this.gens.length >= 500) return this.toast('本路线已达 500 代，请从任意个体分支继续研究')
    if (!this.family) {
      const suffix = String(this.families.length + 1).padStart(2, '0')
      this.family = {
        id: uid(),
        name: this.body.name + ' / ' + suffix,
        time: Date.now(),
        config: structuredClone(this.cfg),
        body: this.body,
        count: 0,
        parent: this.parent,
      }
    }
    const f = this.family
    const worker = (this.worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' }))
    const until = Math.min(500, one ? this.gens.length + 1 : this.limit ? this.gens.length + this.limit : 500)
    const token = ++this.token
    this.running = true
    this.busy = true
    worker.onerror = () => {
      this.stop()
      this.toast('进化计算中断，可从上一代继续')
    }
    worker.onmessage = ({ data: g }: MessageEvent<Generation>) => {
      if (token !== this.token) return
      const previous = this.gens.at(-1)
      if (previous) delete previous.checkpoint
      this.gens.push(g)
      this.viewing = g.index
      this.rank = 0
      this.busy = false
      f.count = g.index
      f.best = g.best.fitness
      this.latest[f.id] = g.best.body
      if (g.index === 1) {
        this.families = [f, ...this.families]
        this.update({ last: f.id })
      }
      db.persist(f, g, previous).catch(this.fail)
      if (
        previous &&
        this.pace <= 1 &&
        g.best.fitness - previous.best.fitness > Math.max(0.05, Math.abs(previous.best.fitness) * 0.07)
      )
        sfx('success')
      if (g.index >= until) {
        this.stop()
        if (!one) {
          sfx('success')
          this.toast('训练完成 · 已保存 ' + g.index + ' 代的全部个体')
        }
      } else {
        this.timer = window.setTimeout(
          () => {
            if (this.running) {
              this.busy = true
              worker.postMessage({ type: 'next' })
              this.notify()
            }
          },
          [this.cfg.duration * 1000, 1550, 300, 16][this.pace],
        )
      }
      this.notify()
    }
    worker.postMessage({ type: 'start', body: this.body, config: this.cfg, resume: this.gens.at(-1) })
    this.notify()
  }
  select = (idx: number, rank = 0) => {
    if (!this.gens[idx - 1]?.population[rank]) return
    this.stop()
    this.viewing = idx
    this.rank = rank
    this.notify()
  }
  restore = async (f: Family, gen = f.count, rank = 0) => {
    this.stop()
    const ticket = this.token
    try {
      const gs = await db.history(f.id)
      if (ticket !== this.token) return
      if (!gs.length) return this.toast('未找到这条路线的数据')
      this.gens = gs
      this.family = f
      this.body = f.body
      this.cfg = f.config
      this.parent = f.parent
      this.viewing = Math.min(gen, gs.length)
      this.rank = rank
      this.watch = 'focus'
      this.update({ last: f.id })
      this.go('lab')
    } catch {
      this.toast('读取路线失败')
    }
  }
  rename = (family: Family, name: string) => {
    family.name = name
    db.persist(family).catch(this.fail)
    this.notify()
  }
  deleteFamily = (f: Family) =>
    this.confirm(
      '删除整条路线？',
      '将删除「' + f.name + '」的所有世代和回放。已经分出的路线和单独收藏的作品会保留。',
      () => {
        if (this.family === f) this.configure(f.body)
        db.persist(f, undefined, undefined, true).catch(this.fail)
        this.families = this.families.filter((t) => t !== f)
        if (this.save.last === f.id) this.update({ last: this.families[0]?.id })
        this.notify()
      },
    )
  arena: Race = {
    entries: [presets[0], presets[2]],
    goal: 'distance',
    track: tracks[1],
    duration: 10,
    returnTo: 'race',
  }
  playing!: Race
  contest?: Mission
  trialBody = presets[0]
  race = (b: Body, compare?: Body, track?: Track, goal?: Config['goal'], duration = this.arena.duration) => {
    this.arena = {
      ...this.arena,
      duration,
      entries: [b, compare || presets[1]],
      track: track || this.arena.track,
      goal: goal || 'distance',
    }
    this.go('race')
  }
  launch = (r: Race) => {
    if (r.mission && restriction(r.mission, r.entries[0])) return this.toast('当前机体不符合挑战条件')
    this.playing = r
    this.go('play')
  }
  trial = (m: Mission) => {
    this.contest = m
    const record = this.save.records[missionId(m)]
    this.launch({
      track: m.track,
      goal: m.goal,
      entries: [this.trialBody, ...(record ? [{ ...record.body, name: '纪录影像' }] : [])],
      mission: m,
      returnTo: 'trials',
      duration: m.duration,
    })
  }
  record = (m: Mission, result: import('./core').Result) => {
    const id = missionId(m),
      value = score(result, m.goal),
      before = this.save.records[id]
    if (result.stable && (!before || value > before.score)) {
      this.update({
        records: { ...this.save.records, [id]: { body: this.playing.entries[0], score: value, result } },
      })
      return !before || medal(m, value) > medal(m, before.score) ? '新纪录' : '个人最佳'
    }
    return ''
  }
}
export const game = new Store()
