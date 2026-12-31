import { useEffect, useState, useMemo } from 'react'
import { game as g } from './store'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Flag,
  GitBranch,
  GitFork,
  History,
  Pause,
  Play,
  Plus,
  Save,
  Settings2,
  StepForward,
  Trophy,
  Wrench,
  Dices,
  ArrowUpRight,
  FlaskConical,
  Target,
} from 'lucide-react'
import { goals, label, unit, seed } from './model'
import { tracks, wild } from './sim/tracks'
import { score } from './sim/evolution'
import { Scene, Meters, Transport, usePlayback, Picture } from './view'
import { BodyButton, Course, Range, Seg, pad } from './ui'
import { Film, Download } from 'lucide-react'
import { csv, mutationSummary } from './reel'
import type { Track } from './core'

function Configurator() {
  const [more, expand] = useState(false)
  const c = g.cfg
  return (
    <>
      <div className="pad col scroll" inert={g.running}>
        <div className="between">
          <h3>{g.parent ? '分支实验' : '新实验'}</h3>
          <button onClick={() => g.dialog('families')}>
            <History />
            路线 {g.families.length}
          </button>
        </div>
        {g.parent && (
          <small>
            继承自第 {g.parent.gen} 代 · 个体 #{pad(g.parent.rank + 1)}
          </small>
        )}
        <BodyButton body={g.body} choose={(b) => g.configure(b)} />
        <label>进化范围</label>
        <Seg
          options={[
            ['brain', '只学控制'],
            ['both', '协同进化'],
          ]}
          value={c.mode}
          set={(mode) => g.setConfig({ mode })}
        />
        <small>
          {c.mode === 'brain'
            ? '固定结构，学习活塞节律、触地反应和轮速。'
            : '允许改造未锁定的结构、增减部件并学习控制。'}
        </small>
        <label>选择目标</label>
        <Seg
          value={c.goal}
          options={[
            ['distance', '前进'],
            ['jump', '腾跃'],
            ['efficiency', '能效'],
          ]}
          set={(goal) => g.setConfig({ goal })}
        />
        <div className="between">
          <label>训练场地</label>
          <button
            className="link"
            onClick={() =>
              g.setConfig({ secondary: c.secondary ? undefined : tracks[c.track.id === 'dune' ? 0 : 1] })
            }
          >
            {c.secondary ? '移除第二场地' : '+ 联合训练'}
          </button>
        </div>
        <Course t={c.track} set={(track) => g.setConfig({ track })} />
        {c.secondary && (
          <>
            <Course t={c.secondary} set={(secondary) => g.setConfig({ secondary })} />
            <small>采用两场得分中较低值的 70% 加较高值的 30%。</small>
          </>
        )}
        <button className="between" onClick={() => expand(!more)}>
          <Settings2 />
          实验参数{' '}
          <small>
            {c.size} 个体 · {c.duration}s
          </small>
          <ChevronRight />
        </button>
        {more && (
          <>
            <label>种群规模</label>
            <Seg
              value={c.size}
              options={([12, 24, 48, 96] as const).map((i) => [i, i])}
              set={(size) => g.setConfig({ size })}
            />
            <Range
              label="变异强度"
              min={0.2}
              max={2.5}
              step={0.1}
              value={c.mutation}
              format={(v) => v.toFixed(1) + '×'}
              set={(mutation) => g.setConfig({ mutation })}
            />
            <Range
              label="每次测试时长"
              min={3}
              max={25}
              value={c.duration}
              format={(v) => v + ' s'}
              set={(duration) => g.setConfig({ duration })}
            />
            <label className="flex">
              随机种子
              <input
                className="grow"
                type="number"
                aria-label="随机种子"
                value={c.seed}
                onChange={(e) => g.setConfig({ seed: +e.target.value >>> 0 })}
              />
              <button title="随机" onClick={() => g.setConfig({ seed: seed() })}>
                <Dices />
              </button>
            </label>
          </>
        )}
      </div>
      <div className="actions col">
        <button className="primary tall" disabled={g.running} onClick={() => g.start()}>
          <Play />
          {g.running ? '正在评估…' : '开始进化'}
        </button>
      </div>
    </>
  )
}
function Panel() {
  const c = g.cfg,
    gen = g.gen,
    cand = g.selected,
    f = g.family!
  const baseline = g.gens[0]?.baseline?.fitness ?? 0
  const delta = cand.fitness - baseline
  return (
    <>
      <div className="scroll pad col">
        <div className="between">
          <button className="link ellipsis" onClick={() => g.open({ type: 'rename', family: f })}>
            {f.name}
          </button>
          <button
            onClick={() => {
              g.stop()
              g.dialog('families')
            }}
          >
            <History />
            路线 {g.families.length}
          </button>
        </div>
        <div className="between">
          <h2 className="digits">G{String(gen.index).padStart(3, '0')}</h2>
          <div className={'tag ' + (g.running ? 'live' : '')}>
            {g.running ? '进化中' : gen.index === f.count ? '已暂停' : '历史回放'}
          </div>
        </div>
        <div className="between">
          <label>
            {g.rank ? '个体 #' + pad(g.rank + 1) : '本代冠军'} · {goals[c.goal]}
          </label>
          <small>{cand.origin}</small>
        </div>
        <div className="scoreline flex">
          <strong>{cand.fitness.toFixed(2)}</strong>
          <b>{unit(c.goal)}</b>
          <div className="grow" />
          <div>
            <small>对比原型</small>
            <div className={delta >= 0 ? 'mint' : 'bad'}>
              {delta >= 0 ? '+' : ''}
              {delta.toFixed(2)}
            </div>
          </div>
        </div>
        <div className="readout">
          <div>
            原型分 <b>{baseline.toFixed(2)}</b>
          </div>
          <div>
            均分 <b>{gen.mean.toFixed(2)}</b>
          </div>
          <div>
            多样性 <b>{(gen.diversity * 100).toFixed(0)}%</b>
          </div>
          <div>
            节点 / 杆{' '}
            <b>
              {cand.body.nodes.length} / {cand.body.links.length}
            </b>
          </div>
        </div>
        {cand.secondary && (
          <small>
            {c.track.name} {score(cand.result, c.goal).toFixed(2)} · {c.secondary?.name}{' '}
            {score(cand.secondary, c.goal).toFixed(2)}
          </small>
        )}
        <small>
          {c.mode === 'brain' ? '固定结构' : '协同进化'} · 每代 {c.size} 台 · {c.duration}s · 种子 {c.seed}
        </small>
        <small className="change">
          {mutationSummary(
            cand.body,
            cand.ancestor ? g.gens[cand.ancestor[0] - 1].population[cand.ancestor[1]].body : g.body,
          )}
        </small>
        <div className="flex even">
          <button
            onClick={() => {
              g.stop()
              g.dialog('ancestry')
            }}
          >
            <GitFork />
            追溯亲缘
          </button>
          <button
            onClick={() => {
              g.stop()
              g.saveAs(cand.body, f.name + ' · G' + gen.index)
            }}
          >
            <Save />
            收藏
          </button>
        </div>
        <div className="flex even">
          <button onClick={g.branch}>
            <GitBranch />
            从此分支
          </button>
          <button onClick={() => g.edit(cand.body)}>
            <Wrench />
            改装
          </button>
        </div>
        <button onClick={() => g.race(cand.body, g.body, c.track, c.goal, c.duration)}>
          <Trophy />
          对战原型
        </button>
        <button
          onClick={() => {
            g.trialBody = cand.body
            g.go('trials')
          }}
        >
          <Flag />
          参加远征
        </button>
        <button className="link" onClick={() => g.configure(g.body)}>
          <Plus />
          重新设置实验
        </button>
      </div>
      <div className="actions col">
        <div className="between">
          <label>观察节奏</label>
          <select
            aria-label="训练代数"
            value={g.limit}
            disabled={g.running}
            onChange={(e) => {
              g.limit = +e.target.value
              g.notify()
            }}
          >
            {[10, 25, 50, 100, 0].map((n) => (
              <option key={n} value={n}>
                {n ? n + ' 代' : '直到 500 代'}
              </option>
            ))}
          </select>
        </div>
        <Seg
          options={[
            [0, '全程'],
            [1, '巡览'],
            [2, '快进'],
            [3, '极速'],
          ]}
          value={g.pace}
          set={(i) => {
            g.pace = i
            g.notify()
          }}
        />
        <div className="flex">
          <button className="primary tall grow" onClick={() => (g.running ? g.stop() : g.start())}>
            {g.running ? (
              <>
                <Pause />
                暂停进化
              </>
            ) : (
              <>
                <Play />
                {g.viewing !== f.count ? '从末代继续' : '继续进化'}
              </>
            )}
          </button>
          <button title="从末代进化一代" disabled={g.running} onClick={() => g.start(true)} className="tall">
            <StepForward />
          </button>
        </div>
      </div>
    </>
  )
}
function Chart() {
  const gens = g.gens,
    n = gens.length
  const [hover, show] = useState(0)
  const pos = (x: number, el: HTMLElement) =>
    Math.min(
      n,
      Math.max(1, 1 + Math.round(((n - 1) * (x - el.getBoundingClientRect().left)) / el.clientWidth)),
    )
  const focus = gens[hover - 1]
  return (
    <div className="chart">
      <div className="between">
        <div className="flex">
          <b>进化轨迹</b>
          <small className="gold">— 冠军</small>
          <small className="mint">— 均值</small>
          <button
            className="link"
            onClick={() => {
              g.stop()
              g.dialog('reel')
            }}
          >
            <Film />
            进化纪实
          </button>
          <button className="icon" title="导出本路线数据 CSV" onClick={csv}>
            <Download />
          </button>
        </div>
        <div className="flex">
          {focus && (
            <small>
              G{hover} · {focus.best.fitness.toFixed(2)}
            </small>
          )}
          <button
            className="icon"
            title="上一代"
            disabled={g.viewing === 1}
            onClick={() => g.select(g.viewing - 1)}
          >
            <ChevronLeft />
          </button>
          <b className="digits">
            {g.viewing} / {n}
          </b>
          <button
            className="icon"
            title="下一代"
            disabled={g.viewing === n}
            onClick={() => g.select(g.viewing + 1)}
          >
            <ChevronRight />
          </button>
          <button className="icon" title="末代" onClick={() => g.select(n)}>
            <ChevronsRight />
          </button>
        </div>
      </div>
      <Picture
        onPointerMove={(e) => {
          const i = pos(e.clientX, e.currentTarget)
          show(i)
          if (e.buttons === 1) g.select(i)
        }}
        onPointerLeave={() => show(0)}
        onPointerDown={(e) => g.select(pos(e.clientX, e.currentTarget))}
        draw={(c, w, h) => {
          const best = gens.map((a) => a.best.fitness),
            avg = gens.map((a) => a.mean)
          const max = Math.max(...best, 0.1),
            min = Math.min(...avg, 0)
          const X = (i: number) => 4 + ((w - 8) * i) / Math.max(1, n - 1),
            Y = (v: number) => h - 9 - ((v - min) / (max - min)) * (h - 19)
          c.lineWidth = 1
          c.strokeStyle = '#ffffff12'
          for (let i = 0; i <= 3; i++) {
            c.beginPath()
            c.moveTo(0, 9 + (i * (h - 18)) / 3)
            c.lineTo(w, 9 + (i * (h - 18)) / 3)
            c.stroke()
          }
          for (const values of [best, avg]) {
            c.lineWidth = 2
            c.strokeStyle = values === best ? '#ffbd43' : '#63e2c2'
            c.beginPath()
            values.forEach((v, i) => c.lineTo(X(i), Y(v)))
            c.stroke()
            if (values === best) {
              const a = c.createLinearGradient(0, 0, 0, h)
              a.addColorStop(0, '#ffbf3933')
              a.addColorStop(1, '#ffbf3900')
              c.fillStyle = a
              c.lineTo(X(n - 1), h)
              c.lineTo(X(0), h)
              c.fill()
            }
          }
          for (const i of [hover, g.viewing])
            if (i > 0 && i <= n) {
              c.fillStyle = '#f4fafb'
              c.fillRect(X(i - 1), 0, 1, h)
              c.beginPath()
              c.arc(X(i - 1), Y(best[i - 1]), 4, 0, Math.PI * 2)
              c.fill()
            }
        }}
      />
    </div>
  )
}
export function Lab() {
  const { cfg: c, gen, watch } = g
  const [page, setPage] = useState(0),
    [holdout, inspect] = useState<Track>()
  const pb = usePlayback(),
    life = useMemo(() => crypto.randomUUID(), [g.body])
  const grid = !!gen && watch === 'grid',
    compare = !!gen && watch === 'compare'
  const at = gen ? Math.min(page, Math.ceil(c.size / 6) - 1) : 0
  const pop = grid ? Array.from({ length: 6 }, (_, i) => at * 6 + i) : []
  const t = holdout || c.track
  const gain = gen
    ? gen.best.fitness - (g.gens[gen.index - 2]?.best.fitness ?? gen.baseline?.fitness ?? 0)
    : 0
  useEffect(() => {
    if (!gen) {
      setPage(0)
      inspect(undefined)
    }
  }, [gen, g.body])
  useEffect(() => {
    if (g.running) {
      pb.pause(false)
      pb.to(undefined)
      inspect(undefined)
    }
  }, [g.running])
  useEffect(() => {
    inspect(undefined)
    setPage(0)
    pb.restart()
  }, [g.family?.id])
  const select = (i: number) => {
    g.select(g.viewing, i)
    g.watch = 'focus'
    g.notify()
  }
  const watching = grid
    ? pop.map((i) => gen.population[i].body)
    : compare
      ? [g.shown, { ...g.body, color: '#B7D5ED' }]
      : [g.shown]
  return (
    <main className="workspace enter">
      <div className="col studio">
        <div className="bar flex">
          {gen ? (
            <Seg
              options={[
                ['focus', '单体'],
                ['grid', '群体'],
                ['compare', '原型对照'],
              ]}
              value={watch}
              set={(w) => {
                g.watch = w
                g.notify()
              }}
            />
          ) : (
            <b>原型试跑</b>
          )}
          <div className="grow" />
          {gen && (
            <button
              onClick={() => {
                g.stop()
                g.open({
                  type: 'validation',
                  watch: (t) => {
                    g.watch = 'focus'
                    inspect(t)
                    pb.restart()
                    g.close()
                  },
                })
              }}
            >
              <Target />
              跨地形验证
            </button>
          )}
          {gen && (
            <button
              title="换陌生地形复测，不计入训练成绩"
              onClick={() => {
                g.stop()
                inspect(wild(seed()))
              }}
            >
              <Dices />
              盲测
            </button>
          )}
          {holdout ? (
            <button className="on" onClick={() => inspect(undefined)}>
              返回训练场
            </button>
          ) : gen ? (
            <button
              onClick={() => {
                g.stop()
                g.course(t, inspect)
              }}
            >
              {label(t)}
            </button>
          ) : (
            <small>{label(t)}</small>
          )}
        </div>
        <div className="stage grow">
          <Scene
            {...pb.scene}
            paused={pb.scene.paused || !!g.modal}
            bodies={watching}
            track={t}
            duration={c.duration}
            grid={grid}
            loop
            ghost={compare}
            resetKey={[g.family?.id, g.viewing, g.rank, watch, at, life].join('-')}
          />
          {grid ? (
            <div className="gridLabels">
              {pop.map((i) => (
                <button key={i} onClick={() => select(i)}>
                  <b>#{pad(i + 1)}</b>
                  <span>
                    {gen.population[i].fitness.toFixed(2)} {unit(c.goal)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <Meters result={pb.frame.rs[0]} />
              {compare && (
                <div className="badge compare">② 原型 · {pb.frame.rs[1]?.distance.toFixed(2)} m</div>
              )}
              {gen && g.rank === 0 && !holdout && !compare && gain > 0.025 && g.pace < 2 && (
                <div className="breakthrough badge" key={gen.index}>
                  <ArrowUpRight /> {gen.index === 1 ? '首代优胜' : '成绩突破'}　+{gain.toFixed(2)}{' '}
                  {unit(c.goal)}
                </div>
              )}
              {holdout && <div className="badge holdout">复测中 · {label(t)} · 不参与训练</div>}
              {!gen && (
                <div className="labnote">
                  <FlaskConical />
                  <div>
                    <b>它现在会怎么走？</b>
                    <p>
                      开始进化，让 {c.size} 台机械各试 {c.duration} 秒。胜出的个体会留下后代。
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        <Transport
          pb={pb}
          duration={c.duration}
          compact={grid}
          onScrub={() => {
            if (g.running) g.stop()
          }}
        />
        {gen && (
          <>
            <div className="population flex">
              <button className="icon" title="前六名" disabled={!at} onClick={() => setPage(at - 1)}>
                <ChevronLeft />
              </button>
              {Array.from({ length: 6 }, (_, j) => j + at * 6).map((i) => (
                <button className={i === g.rank ? 'on' : ''} onClick={() => select(i)} key={i}>
                  <small>#{pad(i + 1)}</small>
                  <b>{gen.population[i].fitness.toFixed(2)}</b>
                </button>
              ))}
              <button
                className="icon"
                title="后六名"
                disabled={(at + 1) * 6 >= c.size}
                onClick={() => setPage(at + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            <Chart />
          </>
        )}
      </div>
      <aside className="inspector col">{gen ? <Panel /> : <Configurator />}</aside>
    </main>
  )
}
