import { useState, useMemo, type ReactNode } from 'react'
import {
  ArrowDownToLine,
  Check,
  ChevronRight,
  Copy,
  Dices,
  FileJson,
  GitBranch,
  ImageDown,
  PenLine,
  Share2,
  Trash2,
  Trophy,
  Waypoints,
  Wrench,
  X,
  Flag,
  ArrowRight,
} from 'lucide-react'
import { game as g } from './store'
import { mix } from './sound'
import { label, seed, unit, goals, share, parseBody } from './model'
import { poster, readPNG, renderPoster } from './share'
import { wild, tracks } from './sim/tracks'
import type { Body, Track } from './core'
import { Sprite, Panorama, Picture } from './view'
import { Range, Seg, Heading, pad, download } from './ui'
import { Validation } from './validation'
import { Reel } from './reel'
import { Lesson } from './lesson'
import { blueprints } from './sim/blueprints'
function FamilyList() {
  return (
    <div className="families col">
      {!g.families.length && (
        <div className="empty">
          完成一次进化后，所有世代都会自动保存到这里。
          <button onClick={() => g.go('lab')}>
            <Waypoints />
            开始实验
          </button>
        </div>
      )}
      {g.families.map((f) => {
        const parent = g.families.find((m) => m.id === f.parent?.id)
        return (
          <div className="family flex" key={f.id}>
            <Sprite b={g.latest[f.id] || f.body} />
            <div className="grow">
              <div className="flex">
                <b>{f.name}</b>
                <small>G{f.count}</small>
                <strong className="gold">
                  {f.best?.toFixed(2)} {unit(f.config.goal)}
                </strong>
              </div>
              <small>
                {label(f.config.track)} · {goals[f.config.goal]} ·{' '}
                {f.config.mode === 'brain' ? '控制' : '协同'} · {new Date(f.time).toLocaleDateString()}
              </small>
              {f.parent && (
                <button
                  disabled={!parent}
                  className="link"
                  onClick={() => g.restore(parent!, f.parent!.gen, f.parent!.rank)}
                >
                  <GitBranch />
                  源自 {parent?.name || '已删除路线'} / G{f.parent.gen} #{f.parent.rank + 1}
                </button>
              )}
            </div>
            <button title="重命名" className="icon" onClick={() => g.open({ type: 'rename', family: f })}>
              <PenLine />
            </button>
            <button className="icon danger" title="删除路线" onClick={() => g.deleteFamily(f)}>
              <Trash2 />
            </button>
            <button onClick={() => g.restore(f)}>
              查看
              <ChevronRight />
            </button>
          </div>
        )
      })}
    </div>
  )
}
function Ancestry() {
  const rows = []
  let idx = g.viewing,
    rank = g.rank
  const go = (i: number, r: number) => {
    g.select(i, r)
    g.close()
  }
  while (idx > 0) {
    const i = idx,
      r = rank
    const c = g.gens[i - 1].population[r]
    rows.push(
      <div className="family flex" key={idx}>
        <Sprite b={c.body} />
        <div className="grow">
          <b>
            G{i} · #{pad(r + 1)}　{c.origin}
          </b>
          <small>
            {c.body.nodes.length} 个节点 · {c.body.links.length} 根连杆 · {c.body.hz.toFixed(2)} Hz
          </small>
        </div>
        {c.donor && (
          <button onClick={() => go(...c.donor!)} className="link">
            交叉亲本 G{c.donor[0]} #{c.donor[1] + 1}
          </button>
        )}
        <b className="gold">{c.fitness.toFixed(2)}</b>
        <button onClick={() => go(i, r)}>回看</button>
      </div>,
    )
    if (!c.ancestor) break
    ;[idx, rank] = c.ancestor
  }
  return (
    <div className="col families">
      <p>沿主要亲本向前追溯。来自探索档案的后代可能跨越多个世代。</p>
      {rows}
      {g.parent && (
        <button
          onClick={() => {
            const f = g.families.find((f) => f.id === g.parent?.id)
            if (f) g.restore(f, g.parent!.gen, g.parent!.rank)
            else g.toast('来源路线已删除')
          }}
        >
          <GitBranch />
          追溯上一条路线
        </button>
      )}
    </div>
  )
}
function Picker({ choose }: { choose: (b: Body) => void }) {
  const [query, filter] = useState('')
  return (
    <>
      <input
        aria-label="搜索"
        placeholder="搜索作品、原型或路线冠军…"
        value={query}
        onChange={(e) => filter(e.target.value)}
      />
      <div className="pickgrid">
        {g.all
          .filter((m) => m.body.name.includes(query))
          .map((m) => (
            <button
              key={m.id}
              onClick={() => {
                g.close()
                choose(m.body)
              }}
            >
              <Sprite b={m.body} />
              <b>{m.body.name}</b>
              <small>{m.from || '收藏'}</small>
            </button>
          ))}
      </div>
    </>
  )
}
function Courses({ choose, current }: { choose: (t: Track) => void; current: Track }) {
  const [s, change] = useState(current.id === 'wild' ? current.seed : seed())
  const choice = (t: Track) => {
    g.close()
    choose(t)
  }
  return (
    <>
      <div className="pickgrid courses">
        {tracks.map((t) => (
          <button key={t.id} className={t.id === current.id ? 'on' : ''} onClick={() => choice(t)}>
            <Panorama track={t} />
            <b>{t.name}</b>
            <small>{t.desc}</small>
          </button>
        ))}
      </div>
      <div className="flex seedEntry">
        <b>未知地形</b>
        <small>种子</small>
        <input
          className="grow"
          aria-label="地形种子"
          type="number"
          value={s}
          onChange={(e) => change(+e.target.value >>> 0)}
        />
        <button title="随机种子" onClick={() => change(seed())}>
          <Dices />
        </button>
        <button onClick={() => choice(wild(s))}>
          使用此地形
          <ArrowRight />
        </button>
      </div>
    </>
  )
}
function Importer() {
  const [raw, type] = useState(''),
    [item, preview] = useState<Body>()
  const valid = (body: Body) => {
    preview(body)
    type(share(body))
  }
  const parse = () => {
    try {
      valid(parseBody(raw))
    } catch {
      g.toast('无法识别，请使用完整的机械作品数据')
    }
  }
  return (
    <>
      <p>选择机库导出的作品文件或原始 PNG 海报。也可以粘贴完整的作品数据。</p>
      <input
        aria-label="作品文件"
        type="file"
        accept=".json,.png"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          preview(undefined)
          try {
            if (f.size > 16000000) throw Error('文件过大')
            valid(
              f.name.toLowerCase().endsWith('.png')
                ? readPNG(await f.arrayBuffer())
                : parseBody(await f.text()),
            )
          } catch {
            g.toast('作品文件无效。海报请使用未经处理的原图。')
          }
        }}
      />
      <textarea
        aria-label="作品数据"
        rows={4}
        value={raw}
        onChange={(e) => {
          type(e.target.value)
          preview(undefined)
        }}
      />
      {item && (
        <div className="family flex">
          <Sprite b={item} />
          <b>{item.name}</b>
          <small>
            {item.nodes.length} 个节点 · {item.links.length} 根连杆
          </small>
        </div>
      )}
      <button
        className="primary"
        onClick={() => {
          if (!item) return parse()
          g.add(item, '导入作品')
          g.close()
        }}
      >
        {item ? '确认存入机库' : '检查作品'}
      </button>
    </>
  )
}
function Exporter({ b }: { b: Body }) {
  const [fallback, set] = useState(false)
  const card = useMemo(() => renderPoster(b), [b])
  return (
    <>
      <Picture className="poster" draw={(c, w, h) => c.drawImage(card, 0, 0, w, h)} />
      <p>海报内嵌结构和控制参数，朋友在机库导入 PNG 原图即可复现。发送时请选择原文件。</p>
      <div className="flex even">
        <button
          className="primary"
          onClick={async () => {
            try {
              download(b.name + '.png', await poster(b))
            } catch {
              g.toast('海报导出失败')
            }
          }}
        >
          <ImageDown />
          保存海报
        </button>
        <button
          onClick={() => download(b.name + '.json', new Blob([share(b)], { type: 'application/json' }))}
        >
          <FileJson />
          作品文件
        </button>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(share(b))
              g.toast('已复制作品数据')
            } catch {
              set(true)
            }
          }}
        >
          <Copy />
          复制数据
        </button>
      </div>
      {fallback && <textarea autoFocus onFocus={(e) => e.target.select()} value={share(b)} readOnly />}
    </>
  )
}
const lessons = [
  [
    '第一台机械',
    '先让它动起来',
    '工坊已装入「蜂虎」。点一下它的活塞，把伸缩幅度调大，再按空格试跑。修改都会自动存为草稿，底部原型库随时可以恢复初始设计。',
    '点击「进入进化实验室」，选「只学控制」并开始进化。每一代的全部个体都会记录下来。点击图表，回看它第一次走得更远的时刻。',
  ],
  [
    '自由装配',
    '用三个节点造一只跳虾',
    '点新建，放一个转轴和两个抓地足，构成三角。用刚杆连接两只脚，再用两根活塞分别把脚连到转轴。选中一根活塞，将初相位调到 120°。',
    '选择工具可拖动节点。连接工具依次点两端，也能从一端拖向空白处生成新转轴。右键取消，滚轮缩放，按住中键平移。重叠的节点无法放置，连杆可以交叉。',
  ],
  [
    '运动原理',
    '哪里需要肌肉？',
    '自由转轴允许两根杆相对旋转。三根刚杆固定三角形，活塞则周期性改变长度。相位决定出力的时机，触地偏移可让接地的一端改变节奏。电机轮正转向右，转速为零时随动。',
    '试跑中打开准星，白点表示重心，亮线表示接地点。活塞彼此对抗会浪费能量，重心太高容易翻倒，有时翻滚反而更快。',
  ],
  [
    '进化实验',
    '选择你想保留的特征',
    '只学控制会改变节律、相位、触地反应和轮速。协同进化还会增减部件、改变尺寸或连接方式。先在工坊锁定你喜欢的节点或连杆，连杆两端的位置也会保留。',
    '每代都保留最强者，通过竞争、重组、变异以及行为差异探索其他解法。观察节奏只改变代际间隔。点击群体视窗或名次，查看落后者的运动。点「追溯亲缘」查看真正的父代。',
  ],
  [
    '计分和盲测',
    '好成绩能否延续？',
    '前进比较水平净位移。腾跃比较完全离地后重心上升的高度。能效按正向位移除以（1 + 做功 / 200 J）计分，负位移直接计入。双场地训练偏重较弱一项。',
    '盲测会暂停学习，在随机陌生地形复跑，右侧仍显示原训练成绩。想加入新赛道时，从当前个体分支再改场地。竞技场可直接选择各路线末代冠军。',
  ],
  [
    '常用操作',
    '快捷键与作品分享',
    '1 到 8 切换工具，Delete 拆除，Ctrl+Z 撤销，Ctrl+Y 重做，Ctrl+S 收藏。空格试跑或暂停，暂停时按 → 前进一帧。F11 切换全屏，Esc 退出当前操作，F1 查看手册。',
    '机库里可以导出作品数据或 PNG 海报。使用同一版本游戏导入后即可继续改装。存档保存在本机，分享作品时不包含实验历史。',
  ],
]
function Guide() {
  const [i, look] = useState(0)
  return (
    <div className="manual flex">
      <div className="col">
        {lessons.map(([name], j) => (
          <button className={i === j ? 'on' : ''} onClick={() => look(j)} key={j}>
            {pad(j + 1)}　{name}
          </button>
        ))}
      </div>
      <div className="col grow">
        <div className="eyebrow">FIELD GUIDE / {pad(i + 1)}</div>
        <h2>{lessons[i][1]}</h2>
        <p>{lessons[i][2]}</p>
        <p>{lessons[i][3]}</p>
        <div className="grow" />
        <div className="between">
          <button
            onClick={() => {
              g.close()
              g.go('workshop')
            }}
          >
            <Wrench />
            去工坊
          </button>
          <button onClick={() => g.dialog('lesson')}>装配课</button>
          <button className="primary" onClick={() => (i === lessons.length - 1 ? g.close() : look(i + 1))}>
            {i === lessons.length - 1 ? '完成' : '下一页'}
            <ChevronRight />
          </button>
        </div>
      </div>
    </div>
  )
}
export function Modal() {
  const m = g.modal!
  const [name, rename] = useState(m.type === 'save' ? m.body.name : m.type === 'rename' ? m.family.name : '')
  let title = '',
    wide = false,
    content: ReactNode
  switch (m.type) {
    case 'lesson':
      title = '十步装配课'
      wide = true
      content = <Lesson />
      break
    case 'reel':
      title = '进化纪实'
      wide = true
      content = <Reel />
      break
    case 'validation':
      title = '跨地形验证'
      wide = true
      content = <Validation onWatch={m.watch} />
      break
    case 'guide':
      title = '操作手册'
      wide = true
      content = <Guide />
      break
    case 'settings':
      title = '设置'
      content = (
        <>
          {(['music', 'fx'] as const).map((k) => (
            <Range
              key={k}
              label={k === 'music' ? '音乐' : '音效'}
              value={g.save[k]}
              min={0}
              max={1}
              step={0.01}
              format={(v) => Math.round(v * 100) + '%'}
              set={(v) => {
                g.update({ [k]: v })
                mix(g.save.music, g.save.fx)
              }}
            />
          ))}
          <label>画面精度上限</label>
          <Seg
            value={g.save.quality}
            options={[
              [0.75, '节能'],
              [1, '标准'],
              [1.5, '精细'],
              [2, '超清'],
            ]}
            set={(quality) => g.update({ quality })}
          />
          <small>画面按系统缩放比例渲染。分辨率较高或帧率不足时可选节能模式。</small>
          <hr />
          <div className="between">
            <small>机械进化论 / 1.0.0　离线版</small>
            <button onClick={g.close}>
              完成
              <Check />
            </button>
          </div>
        </>
      )
      break
    case 'save':
    case 'rename': {
      const submit = () => {
        if (!name.trim()) return g.toast('请输入名称')
        if (m.type === 'save') g.add({ ...m.body, name: name.trim() }, m.from)
        else g.rename(m.family, name.trim())
        g.close()
      }
      title = m.type === 'save' ? '收藏到机库' : '命名进化路线'
      content = (
        <>
          <input
            aria-label="名称"
            maxLength={18}
            autoFocus
            onFocus={(e) => e.target.select()}
            value={name}
            onChange={(e) => rename(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
            }}
          />
          <button className="primary" onClick={submit}>
            保存
          </button>
        </>
      )
      break
    }
    case 'body':
      title = m.title
      wide = true
      content = <Picker choose={m.choose} />
      break
    case 'course':
      title = '选择场地'
      wide = true
      content = <Courses {...m} />
      break
    case 'confirm':
      title = m.title
      content = (
        <>
          <p>{m.message}</p>
          <div className="flex even">
            <button onClick={g.close}>取消</button>
            <button
              className="danger"
              onClick={() => {
                g.close()
                m.accept()
              }}
            >
              确认删除
            </button>
          </div>
        </>
      )
      break
    case 'share':
      title = '分享作品'
      content = <Exporter b={m.body} />
      break
    case 'import':
      title = '导入作品'
      content = <Importer />
      break
    case 'families':
      title = '进化路线'
      wide = true
      content = <FamilyList />
      break
    case 'ancestry':
      title = '亲缘追溯'
      wide = true
      content = <Ancestry />
      break
  }
  return (
    <div
      className="cover"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) g.close()
      }}
    >
      <section role="dialog" aria-label={title} className={'popup col ' + (wide ? 'wide' : '')}>
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" title="关闭" onClick={g.close}>
            <X />
          </button>
        </div>
        <div className="scroll col">{content}</div>
      </section>
    </div>
  )
}
export function Hangar() {
  const [tab, change] = useState('models'),
    [query, filter] = useState('')
  const shown = (tab === 'models' ? g.save.models : g.all.filter((x) => x.from === '原型库')).filter((m) =>
    m.body.name.includes(query),
  )
  return (
    <main className="scroll page enter hangar">
      <Heading en="ARCHIVE / LOCAL" title="我的机库">
        <button onClick={() => g.dialog('import')}>
          <ArrowDownToLine />
          导入作品
        </button>
        <button className="primary" onClick={() => g.go('workshop')}>
          <Wrench />
          机械工坊
        </button>
      </Heading>
      <div className="between filters">
        <Seg
          value={tab}
          set={change}
          options={[
            ['models', '收藏作品 ' + g.save.models.length],
            ['history', '进化路线 ' + g.families.length],
            ['original', '原型库 8'],
            ['reward', '远征图纸'],
          ]}
        />
        {!['history', 'reward'].includes(tab) && (
          <input
            aria-label="搜索机库"
            placeholder="搜索机械…"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
        )}
      </div>
      {tab === 'history' ? (
        <FamilyList />
      ) : tab === 'reward' ? (
        <div className="gallery">
          {blueprints.map(({ body: b, desc, need }) => (
            <article key={need}>
              <div className="display">
                <Sprite b={b} />
              </div>
              <div className="between">
                <h3>{b.name}</h3>
                <small className={g.medals >= need ? 'mint' : ''}>
                  {g.medals >= need ? '已解锁' : g.medals + ' / ' + need + ' 枚奖牌'}
                </small>
              </div>
              <p className="grow">{desc}</p>
              {g.medals >= need ? (
                <button onClick={() => g.edit(b)}>
                  <Wrench />
                  载入工坊
                </button>
              ) : (
                <button onClick={() => g.go('trials')}>
                  <Flag />
                  去远征
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="gallery">
          {!shown.length && (
            <div className="empty">
              {query
                ? '未找到匹配的机械'
                : '机库还没有收藏。在工坊或进化实验室点击「收藏」，把喜欢的机械保存在这里。'}
              <button
                onClick={() => {
                  change('original')
                  filter('')
                }}
              >
                查看原型库
                <ArrowRight />
              </button>
            </div>
          )}
          {shown.map(({ body: b, id, from }) => (
            <article key={id}>
              <button className="display" title="进入工坊改装" onClick={() => g.edit(b)}>
                <Sprite b={b} />
              </button>
              <div className="between">
                <b>{b.name}</b>
                <small>
                  {b.nodes.length} 节点 / {b.links.length} 连杆
                </small>
              </div>
              <small>{from || '工坊收藏'}</small>
              <div className="flex">
                <button title="改装" onClick={() => g.edit(b)}>
                  <Wrench />
                  改装
                </button>
                <button title="进化" onClick={() => g.configure(b)}>
                  <Waypoints />
                  进化
                </button>
                <button className="icon" title="参加比赛" onClick={() => g.race(b)}>
                  <Trophy />
                </button>
                <button className="icon" title="分享" onClick={() => g.open({ type: 'share', body: b })}>
                  <Share2 />
                </button>
                {tab === 'models' && (
                  <button className="icon danger" title="移除" onClick={() => g.remove({ body: b, id })}>
                    <Trash2 />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
