import { useState, useEffect, useRef, useMemo } from 'react'
import { game as g } from './store'
import { label, goals, missions, missionId, podium, medal, restriction, unit, type Mission } from './model'
import { score } from './sim/evolution'
import { BodyButton, Heading, Range, Seg, pad } from './ui'
import { Transport, usePlayback, Scene, Panorama, raceColors, Sprite } from './view'
import {
  Play,
  Plus,
  Trash2,
  Trophy,
  Flag,
  ChevronRight,
  ArrowLeft,
  RotateCcw,
  Eye,
  Medal,
  Waypoints,
  Save,
} from 'lucide-react'
import { sfx } from './sound'
import { blueprints } from './sim/blueprints'
import type { Result } from './core'
function Podium({ m }: { m: Mission }) {
  const record = g.save.records[missionId(m)]
  return (
    <div className="podium flex even">
      {m.limits.map((v, i) => (
        <div key={i} className={'medal m' + (i + 1) + ((record?.score ?? -1) >= v ? ' got' : '')}>
          <Medal />
          <small>{podium[i + 1]}</small>
          <b>
            {v} {unit(m.goal)}
          </b>
        </div>
      ))}
    </div>
  )
}
export function Trials() {
  const all = missions()
  const [index, choose] = useState(
    Math.max(
      0,
      all.findIndex((m) => m.track.id === g.contest?.track.id),
    ),
  )
  const m = all[index],
    record = g.save.records[missionId(m)]
  const sum = g.medals,
    next = blueprints.find((x) => x.need > sum)
  const bad = restriction(m, g.trialBody)
  return (
    <main className="workspace enter">
      <div className="scroll page grow">
        <Heading en="EXPEDITION / 01—10" title="远征挑战">
          <Trophy className="gold" />
          <b>{sum} / 30</b>
          <small>奖牌</small>
        </Heading>
        <div className="missions">
          {all.map((a, i) => {
            const best = g.save.records[missionId(a)]?.score ?? -1
            const level = medal(a, best)
            return (
              <button
                key={a.track.id}
                onClick={() => {
                  choose(i)
                  g.contest = a
                }}
                className={(index === i ? 'picked ' : '') + (i === 9 ? 'daily' : '')}
              >
                <Panorama track={a.track} />
                <span className="between">
                  <b>
                    {pad(i + 1)} / {a.title}
                  </b>
                  {level > 0 ? <Medal className={'m' + level} /> : <ChevronRight />}
                </span>
                <small>
                  {a.track.name} · {goals[a.goal]} {a.restriction ? ' / ' + a.restriction : ''}
                </small>
              </button>
            )
          })}
        </div>
      </div>
      <aside className="inspector col">
        <div className="scroll pad col">
          <div className="eyebrow">MISSION / {pad(index + 1)}</div>
          <h2>{m.title}</h2>
          <p>{m.hint}</p>
          <div className="between">
            <label>
              {goals[m.goal]} · {m.duration} s
            </label>
            <span className="tag">{m.restriction || '自由构型'}</span>
          </div>
          <Podium m={m} />
          {record ? (
            <>
              <div className="between">
                <b>个人纪录</b>
                <b className="gold">
                  {record.score.toFixed(2)} {unit(m.goal)}
                </b>
              </div>
              <small>再次挑战时，纪录影像将与你同场出发。</small>
            </>
          ) : (
            <small>首次挑战将自动保存纪录影像。</small>
          )}
          <hr />
          <label>出赛机械</label>
          <BodyButton
            body={g.trialBody}
            choose={(b) => {
              g.trialBody = b
              g.notify()
            }}
          />
          {bad && <span className="bad">请更换符合限制的机械</span>}
          <button
            onClick={() => {
              g.contest = m
              g.configure(g.trialBody, {
                track: m.track,
                goal: m.goal,
                secondary: undefined,
                duration: m.duration,
                mode: 'brain',
              })
            }}
          >
            <Waypoints />
            针对此关训练
          </button>
          <hr />
          <label>远征图纸</label>
          {next ? (
            <div className="reward flex">
              <Sprite b={next.body} />
              <div className="grow">
                <b>{next.body.name}</b>
                <small>再获 {next.need - sum} 枚奖牌解锁</small>
                <progress value={sum} max={next.need} />
              </div>
            </div>
          ) : (
            <span className="mint">已解锁全部 4 张图纸</span>
          )}
          <small>在机库查看奖励。每日远征按历次最高奖牌计入。</small>
        </div>
        <div className="actions col">
          <button className="primary tall" disabled={bad} onClick={() => g.trial(m)}>
            <Flag />
            出发
          </button>
        </div>
      </aside>
    </main>
  )
}
export function Arena() {
  const a = g.arena
  const set = (p: Partial<typeof a>) => {
    g.arena = { ...a, ...p }
    g.notify()
  }
  return (
    <main className="workspace enter">
      <div className="scroll grow page">
        <Heading title="自由竞技场" en="HEAD TO HEAD">
          <small>同场独立计时 · 互不碰撞</small>
        </Heading>
        <div className="arenaLand">
          <Panorama track={a.track} />
          <div className="overlay">
            <div className="between">
              <h2>{label(a.track)}</h2>
              <button onClick={() => g.course(a.track, (track) => set({ track }))}>
                更换赛道
                <ChevronRight />
              </button>
            </div>
            <p>{a.track.desc}</p>
          </div>
        </div>
        <h3>
          出场阵容 <small>{a.entries.length} / 4</small>
        </h3>
        <div className="entries">
          {a.entries.map((b, i) => (
            <div className="entry" key={i} style={{ borderTopColor: raceColors[i] }}>
              <div className="between">
                <b style={{ color: raceColors[i] }}>P{1 + i}</b>
                <button
                  className="icon danger"
                  title="移除选手"
                  disabled={a.entries.length <= 2}
                  onClick={() => set({ entries: a.entries.filter((_, x) => x !== i) })}
                >
                  <Trash2 />
                </button>
              </div>
              <button
                className="racer"
                onClick={() =>
                  g.pick(
                    (body) => set({ entries: a.entries.map((o, j) => (i === j ? body : o)) }),
                    '选择 P' + (i + 1),
                  )
                }
              >
                <Sprite b={{ ...b, color: raceColors[i] }} />
                <b>{b.name}</b>
                <small>更换选手</small>
              </button>
            </div>
          ))}
          {a.entries.length < 4 && (
            <button
              className="add"
              onClick={() => g.pick((b) => set({ entries: [...a.entries, b] }), '增加出赛机械')}
            >
              <Plus />
              增加选手
            </button>
          )}
        </div>
      </div>
      <aside className="col inspector">
        <div className="pad scroll col">
          <div className="eyebrow">RACE / 赛制</div>
          <h3>计分目标</h3>
          <Seg
            options={[
              ['distance', '前进'],
              ['jump', '腾跃'],
              ['efficiency', '能效'],
            ]}
            value={a.goal}
            set={(goal) => set({ goal })}
          />
          <p>
            {a.goal === 'jump'
              ? '完全腾空后，比较重心从离地瞬间上升的最大高度。'
              : a.goal === 'distance'
                ? '在相同时间内，比较重心沿水平方向前进的净距离。'
                : '前进距离除以 1 + 做功 / 200。以更少能量走得更远。'}
          </p>
          <Range
            label="比赛时长"
            value={a.duration}
            min={3}
            max={60}
            step={1}
            set={(duration) => set({ duration })}
            format={(v) => v + ' s'}
          />
          <hr />
          <h3>环境参数</h3>
          <div className="readout">
            <div>
              重力 <b>{a.track.gravity} m/s²</b>
            </div>
            <div>
              摩擦 <b>{a.track.friction}×</b>
            </div>
            <div>
              风速 <b>{a.track.wind} m/s</b>
            </div>
            <div>
              种子 <b>{a.track.seed}</b>
            </div>
          </div>
          <small>本场涂装仅用于辨认选手，不影响原作品。可从机库和各进化路线的末代冠军中选取对手。</small>
        </div>
        <div className="actions col">
          <button className="primary tall" onClick={() => g.launch(a)}>
            <Play />
            开始比赛
          </button>
        </div>
      </aside>
    </main>
  )
}
export function PlayRace() {
  const r = g.playing,
    m = r.mission
  const [lanes, split] = useState(r.entries.length >= 3)
  const [before, setBefore] = useState(g.medals)
  const unlocked = m ? blueprints.filter((b) => b.need > before && b.need <= g.medals) : []
  const [take, retry] = useState(0),
    [count, down] = useState(3),
    [focus, follow] = useState(-1),
    [end, finish] = useState(false),
    [badge, setBadge] = useState('')
  const pb = usePlayback(),
    complete = useRef(false)
  const bodies = useMemo(
    () => r.entries.map((b, i) => ({ ...b, color: m ? (i === 0 ? b.color : '#BFD7EB') : raceColors[i] })),
    [r],
  )
  useEffect(() => {
    if (count < 0) return
    sfx(count ? 'tick' : 'go')
    const t = setTimeout(() => down((v) => v - 1), 650)
    return () => clearTimeout(t)
  }, [count])
  const { rs, time } = pb.frame
  const ranking = bodies
    .map((b, i) => ({ b, i, score: rs[i] ? score(rs[i], r.goal) : 0 }))
    .sort((a, b) => b.score - a.score)
  const again = () => {
    complete.current = false
    finish(false)
    down(3)
    setBefore(g.medals)
    pb.to(undefined)
    pb.pause(false)
    setBadge('')
    retry(take + 1)
  }
  const tick = (t: number, res: Result[], done: boolean) => {
    pb.scene.tick(t, res)
    if (!done) return
    if (complete.current) {
      finish(true)
      return
    }
    complete.current = true
    finish(true)
    sfx('success')
    if (m) setBadge(g.record(m, res[0]))
  }
  const value = rs[0] ? score(rs[0], r.goal) : 0
  return (
    <main className="raceplay col enter">
      <div className="bar flex">
        <button onClick={() => g.go(r.returnTo)}>
          <ArrowLeft />
          返回
        </button>
        <strong>{m?.title || label(r.track)}</strong>
        <small>
          {goals[r.goal]} · {r.duration}s
        </small>
        <div className="grow" />
        {bodies.length > 1 && (
          <button
            className={lanes ? 'on' : ''}
            onClick={() => {
              split(true)
              follow(-1)
            }}
          >
            分道
          </button>
        )}
        <button
          className={focus === -1 && !lanes ? 'on' : ''}
          onClick={() => {
            follow(-1)
            split(false)
          }}
        >
          <Eye />
          全景
        </button>
        {bodies.map((b, i) => (
          <button
            key={i}
            style={{ color: b.color }}
            className={focus === i ? 'on' : ''}
            title={'跟随' + b.name}
            onClick={() => {
              follow(i)
              split(false)
            }}
          >
            P{i + 1}
          </button>
        ))}
        <button onClick={again}>
          <RotateCcw />
          重赛
        </button>
      </div>
      <div className="stage grow">
        <Scene
          {...pb.scene}
          tick={tick}
          resetKey={take}
          lanes={lanes ? r.goal : undefined}
          paused={count > 0 || pb.scene.paused || end || !!g.modal}
          bodies={bodies}
          track={r.track}
          duration={r.duration}
          focus={focus}
          ghost={!!m}
        />
        {!lanes && (
          <div className="rankings col">
            {ranking.map(({ b, i, score: v }, place) => (
              <div className="flex" key={i}>
                <small>{place + 1}</small>
                <b style={{ color: b.color }}>P{i + 1}</b>
                <span>{b.name}</span>
                <div className="grow" />
                <b>
                  {v.toFixed(2)} {unit(r.goal)}
                </b>
              </div>
            ))}
          </div>
        )}
        <div className="countdown">
          {(r.duration - time).toFixed(2)}
          <small> s</small>
        </div>
        {m && (
          <div className="badge holdout">
            目标　{m.limits.join(' / ')} {unit(r.goal)}
          </div>
        )}
        {count >= 0 && (
          <div className="ready" key={count}>
            {count || '出发'}
          </div>
        )}
        {end && (
          <div className="finish cover">
            <div className="popup result col">
              <div className="eyebrow">{m ? m.title : label(r.track)} / 比赛结果</div>
              <h2>
                <Trophy className="gold" />
                {m
                  ? podium[medal(m, value)] + '　' + badge
                  : ranking[0].score === ranking[1].score
                    ? '并列第一'
                    : ranking[0].b.name + ' 获胜'}
              </h2>
              {m && <Podium m={m} />}
              {unlocked.map((p) => (
                <button className="reward" key={p.need} onClick={() => g.edit(p.body)}>
                  <Sprite b={p.body} />
                  已解锁「{p.body.name}」· 去改装
                  <ChevronRight />
                </button>
              ))}
              {ranking.map(({ b, i, score: v }) => (
                <div className="finrow flex" key={i}>
                  <strong style={{ color: b.color }}>P{i + 1}</strong>
                  <Sprite b={b} />
                  <div className="grow">
                    <b>{b.name}</b>
                    <small>
                      {rs[i].distance.toFixed(2)} m　{rs[i].jump.toFixed(2)} m 腾跃　{rs[i].energy.toFixed(1)}{' '}
                      J
                    </small>
                  </div>
                  <strong>
                    {v.toFixed(2)} {unit(r.goal)}
                  </strong>
                  <button className="icon" title="收藏原始涂装" onClick={() => g.saveAs(r.entries[i])}>
                    <Save />
                  </button>
                </div>
              ))}
              <div className="flex even">
                <button onClick={() => g.go(r.returnTo)}>
                  <ArrowLeft />
                  返回
                </button>
                <button
                  onClick={() => {
                    finish(false)
                    pb.restart()
                  }}
                >
                  <Play />
                  回放
                </button>
                <button className="primary" onClick={again}>
                  <RotateCcw />
                  再来一局
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {count > 0 || end ? (
        <div className="transport flex">
          <div className="grow" />
          <small>{count > 0 ? '选手就位' : '已完成'}</small>
          <div className="grow" />
        </div>
      ) : (
        <Transport pb={pb} duration={r.duration} compact={lanes} />
      )}
    </main>
  )
}
