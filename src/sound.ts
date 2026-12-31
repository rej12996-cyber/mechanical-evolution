let ctx: AudioContext | undefined,
  music: HTMLAudioElement | undefined,
  fx = 0.4,
  volume = 0.28
export function mix(m: number, f: number) {
  volume = m
  fx = f
  if (music) {
    music.volume = m
    if (!m) music.pause()
    else if (music.paused) void music.play().catch(() => {})
  }
}
function start() {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  if (!music) {
    music = new Audio('./horizon.mp3')
    music.loop = true
    music.ontimeupdate = () => {
      if (music && music.duration)
        music.volume =
          volume *
          Math.max(0, Math.min(1, music.currentTime * 1.5, (music.duration - music.currentTime) * 0.82))
    }
    mix(volume, fx)
  }
}
export function sfx(kind: 'tap' | 'bolt' | 'success' | 'go' | 'tick' | 'error' = 'tap') {
  if (!ctx || !fx) return
  const t = ctx.currentTime
  const [freq, end, dur, vol] = {
    tap: [880, 540, 0.045, 0.075],
    bolt: [245, 91, 0.1, 0.18],
    success: [610, 1220, 0.23, 0.08],
    go: [155, 420, 0.17, 0.11],
    tick: [1030, 890, 0.12, 0.1],
    error: [210, 88, 0.18, 0.15],
  }[kind]
  const osc = ctx.createOscillator(),
    gain = ctx.createGain()
  osc.type = kind === 'bolt' ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + dur)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(vol * fx, t + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + dur)
}
window.addEventListener('pointerdown', (e) => {
  start()
  if ((e.target as Element).closest('button')) sfx()
})
window.addEventListener('keydown', start, { once: true })
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music?.pause()
  else mix(volume, fx)
})

// Short, filtered transients driven by actual support transitions, separate from the music.
let noise: AudioBuffer | undefined
export function impact(force: number) {
  if (!ctx || !fx || document.hidden) return
  if (!noise) {
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.09), ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  const t = ctx.currentTime
  const hit = ctx.createBufferSource(),
    body = ctx.createBiquadFilter(),
    level = ctx.createGain()
  hit.buffer = noise
  body.type = 'lowpass'
  body.frequency.setValueAtTime(680 + 1200 * force, t)
  body.frequency.exponentialRampToValueAtTime(140, t + 0.06)
  level.gain.setValueAtTime(0.16 * force * fx, t)
  level.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
  hit.connect(body).connect(level).connect(ctx.destination)
  hit.start(t)
}
