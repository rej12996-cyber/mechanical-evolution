let ctx:AudioContext|undefined, music:HTMLAudioElement|undefined,fx=.4,volume=.28
export function mix(m:number,f:number){
 volume=m; fx=f
 if(music){ music.volume=m; if(!m)music.pause();else if(music.paused)void music.play().catch(()=>{}) }
}
function start(){
 if(!ctx)ctx=new AudioContext()
 if(ctx.state==='suspended')void ctx.resume()
 if(!music){music=new Audio('./horizon.mp3');music.loop=true;mix(volume,fx)}
}
export function sfx(kind:'tap'|'bolt'|'success'|'go'|'tick'|'error'='tap'){
 if(!ctx||!fx)return
 const t=ctx.currentTime
 const [freq,end,dur,vol]={tap:[880,540,.045,.075],bolt:[245,91,.1,.18],success:[610,1220,.23,.08],go:[155,420,.17,.11],tick:[1030,890,.12,.1],error:[210,88,.18,.15]}[kind]
 const osc=ctx.createOscillator(),gain=ctx.createGain()
 osc.type=kind==='bolt'?'triangle':'sine'
 osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+dur)
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(vol*fx,t+.004);gain.gain.exponentialRampToValueAtTime(.0001,t+dur)
 osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+dur)
}
window.addEventListener('pointerdown',e=>{start();if((e.target as Element).closest('button'))sfx()})
window.addEventListener('keydown',start,{once:true})
document.addEventListener('visibilitychange',()=>{if(document.hidden)music?.pause();else mix(volume,fx)})
