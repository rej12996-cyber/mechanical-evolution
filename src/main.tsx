import React, { useEffect, useSyncExternalStore, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Settings,
  BookOpen,
  Shapes,
  Waypoints,
  Flag,
  Boxes,
  Trophy,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Power,
  Volume2,
  VolumeX,
  Maximize,
  History,
  FlaskConical,
} from 'lucide-react'
import { game as g } from './store'
import { presets } from './sim/presets'
import { tracks } from './sim/tracks'
import { Scene } from './view'
import { Mark, pad } from './ui'
import { mix } from './sound'
import { Lab } from './lab'
import { Workshop } from './workshop'
import { Arena, PlayRace, Trials } from './race'
import { Hangar, Modal } from './dialogs'
import './style.css'
import './surfaces.css'
const nav = [
  ['workshop', '机械工坊', Shapes],
  ['lab', '进化实验室', Waypoints],
  ['trials', '远征挑战', Flag],
  ['race', '竞技场', Trophy],
  ['hangar', '机库', Boxes],
] as const
export function fullscreen() {
  if (window.desktop) window.desktop.fullscreen()
  else if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen()
}
function Controls() {
  const muted = !g.save.music && !g.save.fx
  return (
    <div className="controls flex">
      <button className="icon" title="操作手册  F1" onClick={() => g.dialog('guide')}>
        <BookOpen />
      </button>
      <button
        className="icon"
        title={muted ? '恢复声音' : '静音'}
        onClick={() => {
          if (muted)
            g.update({
              music: +(localStorage.getItem('music') || 0.26),
              fx: +(localStorage.getItem('fx') || 0.48),
            })
          else {
            localStorage.setItem('music', '' + g.save.music)
            localStorage.setItem('fx', '' + g.save.fx)
            g.update({ music: 0, fx: 0 })
          }
          mix(g.save.music, g.save.fx)
        }}
      >
        {muted ? <VolumeX /> : <Volume2 />}
      </button>
      <button className="icon" title="全屏  F11" onClick={fullscreen}>
        <Maximize />
      </button>
      <button className="icon" title="设置" onClick={() => g.dialog('settings')}>
        <Settings />
      </button>
    </div>
  )
}
function Home() {
  const [index, set] = useState(0)
  const b = presets[index],
    track = tracks[[0, 1, 2, 3, 5, 6, 7, 8][index]]
  const last = g.families.find((item) => item.id === g.save.last)
  return (
    <main className="home enter">
      <Scene bodies={[b]} track={track} duration={60} speed={0.62} home loop />
      <div className="shade" />
      <header className="between">
        <div className="identity flex">
          <Mark />{' '}
          <span>
            MECHA <em>/</em> EVO
          </span>
        </div>
        <Controls />
      </header>
      <div className="homeMenu">
        <div className="heroTitle">
          <h1>
            机械<span>进化论</span>
          </h1>
          <div className="subtitle flex">
            <i /> MECHANICAL EVOLUTION <i />
          </div>
        </div>
        <p>你创造它的身体，它自己学会运动。</p>
        <div className="menuItems">
          <button className="primary" onClick={() => (last ? g.restore(last) : g.go('workshop'))}>
            {last ? <History /> : <Shapes />}
            <span>{last ? '继续进化' : '开始创造'}</span>
            {last && <small>G{last.count}</small>}
            <ArrowRight />
          </button>
          <button
            onClick={() => {
              g.configure(b, {
                track: tracks[0],
                goal: 'distance',
                mode: 'brain',
                duration: 8,
                secondary: undefined,
                size: 24,
                mutation: 1,
              })
              g.pace = 1
              g.start()
            }}
          >
            <FlaskConical />
            快速进化
            <ChevronRight />
          </button>
          {last && (
            <button onClick={() => g.go('workshop')}>
              <Shapes />
              机械工坊
              <ChevronRight />
            </button>
          )}
          <div className="flex">
            <button onClick={() => g.go('trials')}>
              <Flag />
              远征挑战
            </button>
            <button onClick={() => g.go('race')}>
              <Trophy />
              竞技场
            </button>
          </div>
          <button onClick={() => g.go('hangar')}>
            <Boxes />
            我的机库
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="showcase flex">
        <button className="icon" title="上一个原型" onClick={() => set((index + 7) % 8)}>
          <ChevronLeft />
        </button>
        <div>
          <div className="eyebrow">TYPE {pad(index + 1)} / 08</div>
          <b>{b.name}</b>
        </div>
        <button className="icon" title="下一个原型" onClick={() => set((index + 1) % 8)}>
          <ChevronRight />
        </button>
        <button className="blueprint" onClick={() => g.edit(b)}>
          改装原型
          <ArrowRight />
        </button>
      </div>
      <footer className="between">
        <div className="flex">
          <i className="dot" />
          本地存档 <span>/</span> v1.0.0
        </div>
        {window.desktop ? (
          <button onClick={() => window.desktop!.quit()}>
            <Power />
            退出游戏
          </button>
        ) : (
          <span>离线模拟</span>
        )}
      </footer>
    </main>
  )
}
function App() {
  useSyncExternalStore(g.subscribe, () => g.revision)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault()
        fullscreen()
      }
      if (e.key === 'F1') {
        e.preventDefault()
        g.dialog('guide')
      }
      if (e.key === 'Escape' && !e.defaultPrevented) {
        if (g.modal) g.close()
        else if (g.page === 'play') g.go(g.playing.returnTo)
        else if (g.page !== 'home') g.go('home')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <>
      {g.page === 'home' ? (
        <Home />
      ) : (
        <div className="app">
          <nav className="flex">
            <button className="brand" title="返回主菜单  Esc" onClick={() => g.go('home')}>
              <Mark />
              <b>机械进化论</b>
            </button>
            {nav.map(([key, name, Icon]) => (
              <button
                key={key}
                className={(g.page === 'play' ? g.playing.returnTo : g.page) === key ? 'chosen' : ''}
                onClick={() =>
                  key === 'lab' && g.page === 'workshop' ? g.configure(g.save.draft) : g.go(key)
                }
              >
                <Icon />
                {name}
              </button>
            ))}
            <div className="grow" />
            <Controls />
          </nav>
          {g.page === 'workshop' ? (
            <Workshop key={g.editorRevision} />
          ) : g.page === 'lab' ? (
            <Lab />
          ) : g.page === 'hangar' ? (
            <Hangar />
          ) : g.page === 'trials' ? (
            <Trials />
          ) : g.page === 'race' ? (
            <Arena />
          ) : (
            <PlayRace />
          )}
        </div>
      )}
      {g.modal && <Modal key={g.modal.type} />}
      {g.message && (
        <div role="status" className="toast">
          {g.message}
        </div>
      )}
    </>
  )
}
class Guard extends React.Component<{ children: React.ReactNode }, { message: string }> {
  state = { message: '' }
  static getDerivedStateFromError(e: Error) {
    return { message: e.message }
  }
  render() {
    return this.state.message ? (
      <div className="card">
        <h2>界面遇到意外情况</h2>
        <p>{this.state.message}</p>
        <button onClick={() => location.reload()}>重新载入存档</button>
      </div>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <Guard>
    <App />
  </Guard>,
)
