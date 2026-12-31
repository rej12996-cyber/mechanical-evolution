import { useState } from 'react'
import { ChevronRight, Wrench, Waypoints } from 'lucide-react'
import type { Body } from './core'
import { game as g } from './store'
import { tracks } from './sim/tracks'
import { drawCreature } from './art/creature'
import { pose, Picture, Scene } from './view'
import { Range } from './ui'
import { sfx } from './sound'
const model: Body = {
  name: '信号虾',
  hz: 1.5,
  color: '#74DFC4',
  nodes: [
    { x: 0.1, y: 0.62, r: 0.17, kind: 'joint' },
    { x: -0.83, y: -0.36, r: 0.14, kind: 'grip' },
    { x: 0.72, y: -0.36, r: 0.14, kind: 'grip' },
  ],
  links: [
    { a: 0, b: 1, kind: 'bone' },
    { a: 1, b: 2, kind: 'muscle', amp: 0.23, phase: 0 },
    { a: 0, b: 2, kind: 'muscle', amp: 0.27, phase: 0 },
  ],
}
const steps = [
  [0, '装上转轴', '点击青色圆环放置第一个转轴。它是机械的头，也能让几根杆绕着它转动。'],
  [1, '添加后足', '抓地足能利用摩擦力推地。把它放在机身左下方。'],
  [2, '添加前足', '在另一边再放一只脚，给机械一个稳固的支撑面。'],
  [0, '连接刚杆', '给后腿装上刚杆。先点击头部，准备连接两点。'],
  [1, '连接刚杆', '再点后足。刚杆会尽量保持长度不变。'],
  [1, '装上第一根活塞', '活塞能周期性伸缩。先点后足，准备在两只脚之间装活塞。'],
  [2, '装上第一根活塞', '点前足连起来，这根活塞负责改变步幅。'],
  [2, '装上第二根活塞', '还差一侧。点前足，准备连接头部。'],
  [0, '接通动力', '点头部装上第二根活塞，看看两根活塞同步伸缩时会发生什么。'],
] as const
export function Lesson() {
  const [i, goto] = useState(0),
    [phase, set] = useState(0),
    [d, travel] = useState(0)
  const ready = i >= steps.length
  const b = {
    ...model,
    nodes: model.nodes.slice(0, Math.min(3, i)),
    links: model.links
      .slice(0, Math.max(0, Math.floor((i - 3) / 2)))
      .map((l, k) => (k === 2 ? { ...l, phase: (phase * Math.PI) / 180 } : l)),
  }
  const advance = () => {
    sfx(i === 8 ? 'success' : 'bolt')
    goto(i + 1)
  }
  return (
    <div className="lesson flex">
      <div className="grow stage">
        {ready ? (
          <>
            <Scene
              bodies={[b]}
              track={tracks[0]}
              duration={5}
              loop
              resetKey={phase}
              tick={(_t, r) => travel(r[0].distance)}
            />
            <div className="lessonDistance badge">
              位移　<b>{d.toFixed(2)} m</b>
            </div>
          </>
        ) : (
          <>
            <Picture
              className="scene"
              draw={(c, w, h) => {
                c.fillStyle = '#112834'
                c.fillRect(0, 0, w, h)
                const scale = Math.min(w / 2.65, h / 2.1)
                c.strokeStyle = '#2a414f'
                c.beginPath()
                for (let j = -20; j <= 20; j++) {
                  const x = w * 0.5 + (j * scale) / 5,
                    y = h * 0.5 + (j * scale) / 5
                  c.moveTo(x, 0)
                  c.lineTo(x, h)
                  c.moveTo(0, y)
                  c.lineTo(w, y)
                }
                c.stroke()
                const cam = { cx: 0, cy: 0.1, w, h, scale }
                drawCreature(c, cam, model, pose(model), 0.14, false)
                drawCreature(c, cam, b, pose(b), 1, false)
                if (i >= 3) {
                  const n = model.nodes[steps[i][0]],
                    x = w * 0.5 + n.x * scale,
                    y = h * 0.5 + (0.1 - n.y) * scale
                  c.beginPath()
                  c.arc(x, y, n.r * scale + 9, 0, Math.PI * 2)
                  c.strokeStyle = '#78ffde'
                  c.lineWidth = 3
                  c.stroke()
                }
              }}
            />
            <PictureTarget index={steps[i][0]} advance={advance} />
          </>
        )}
      </div>
      <div className="col explain">
        <div className="eyebrow">信号虾　/　{ready ? '运动实验' : i + 1 + ' · ' + steps.length}</div>
        {!ready ? (
          <>
            <h2>{steps[i][1]}</h2>
            <p>{steps[i][2]}</p>
            <button className="link" onClick={advance}>
              放置当前部件
              <ChevronRight />
            </button>
            <div className="grow" />
            <button disabled={i === 0} onClick={() => goto(i - 1)}>
              上一步
            </button>
          </>
        ) : (
          <>
            <h2>{phase === 0 ? '它在往后走！' : '再观察它的方向'}</h2>
            <p>尝试把第二根活塞的初相位调到 180°，让它与第一根活塞交替出力。留意位移的正负。</p>
            <Range
              label="初相位"
              min={0}
              max={360}
              step={5}
              value={phase}
              set={set}
              format={(v) => v + '°'}
            />
            <button onClick={() => set(phase === 180 ? 0 : 180)}>
              {phase === 180 ? '恢复同步' : '试试 180°'}
            </button>
            <div className="grow" />
            <button onClick={() => g.edit(b)}>
              <Wrench />
              载入工坊
            </button>
            <button
              className="primary"
              onClick={() =>
                g.configure(b, {
                  track: tracks[0],
                  secondary: undefined,
                  mode: 'brain',
                  goal: 'distance',
                  duration: 8,
                })
              }
            >
              <Waypoints />
              让它继续学习
            </button>
          </>
        )}
      </div>
    </div>
  )
}
function PictureTarget({ index, advance }: { index: number; advance: () => void }) {
  const n = model.nodes[index]
  return (
    <button
      className="target"
      aria-label="放置高亮部件"
      style={{
        left: 'calc(50% + ' + n.x + ' * var(--s))',
        top: 'calc(50% + ' + (0.1 - n.y) + ' * var(--s))',
        width: 'calc(' + n.r + ' * var(--s) * 2 + 18px)',
      }}
      onClick={advance}
    />
  )
}
