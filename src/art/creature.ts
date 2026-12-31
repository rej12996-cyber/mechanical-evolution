import type { Body, Camera, Kind, Pose } from '../core'
import { type Pen, TAU, buffer, circle, clamp, halo, line, mix, mod, polygon, ramp, rect, ring } from './ink'

const ink='#09151f', carbon='#233340', black='#040d15', shine='#faffef', glow='#55fff5'
function paint(hex:string){
  const hot=parseInt(hex.slice(1,3),16)-parseInt(hex.slice(5,7),16)>62
  return {
    hex,
    flare:mix(hex,'#ffffea',.73), light:mix(hex,'#ffffe6',.34),
    shade:mix(hex,hot?'#701f09':'#122944',.39), deep:mix(hex,hot?'#441901':'#0a2145',.60)
  }
}
type Livery=ReturnType<typeof paint>

// Joint sprites are much denser than links. Paint at print resolution once per livery.
const sprites=new Map<string,HTMLCanvasElement>()
const R=90, size=256
function partSprite(p:Livery, kind:Kind|'head', motor:boolean){
  const key=p.hex+kind+motor
  let sprite=sprites.get(key)
  if(sprite) return sprite
  if(sprites.size>60) sprites.clear()
  const c=buffer(size,size)
  c.translate(size/2,size/2)
  const alloy=ramp(c,-14,-70,14,70,'#abc5ca','#506b7c',carbon,ink,'#4f6571')
  const enamel=ramp(c,0,-76,0,64,p.flare,p.light,p.hex,p.hex,p.shade,p.deep)
  const metal=ramp(c,0,-18,0,23,'#effffe','#92b6c4','#526e7b')
  const rubber=kind==='wheel'||kind==='grip'
  const head=kind==='head'
  circle(c,black,1,3,R+1)
  circle(c,alloy,0,0,R-3)
  circle(c,ink,0,0,R-10)
  if(rubber){
    ring(c,black,29,0,0,75)
    const n=kind==='wheel'?24:12
    c.save()
    for(let i=0;i<n;i++){
      c.rotate(TAU/n)
      const w=201/n
      polygon(c,'#344452',-w,-89,w-1,-89,w+1,-77,w-3,-66,-w,-67,-w+3,-77)
      polygon(c,'#1c2934',-w,-85,w-1,-85,w-4,-68,-w,-67,-w+3,-77)
      line(c,'#6b7a85',2,-w,-87,w-2,-87)
      if(kind==='grip') line(c,i%3===0?p.hex:'#809094',3,-w+3,-76,w-4,-76)
    }
    c.restore()
  }
  if(kind==='wheel'){
    circle(c,alloy,0,0,61)
    circle(c,black,0,0,53)
    ring(c,p.hex,4,0,0,59)
    c.save()
    for(let i=0;i<6;i++){
      c.rotate(TAU/6)
      polygon(c,alloy,-8,-18,-14,-54,3,-54,10,-21)
      polygon(c,i===0?p.light:p.hex,-6,-20,-10,-53,-4,-54,6,-20)
      circle(c,ink,-3,-45,3)
    }
    c.restore()
    line(c,p.light,5,0,-50,0,-82)
  }else{
    const r=rubber?56:79
    circle(c,black,0,2,r)
    circle(c,enamel,0,-3,r-3)
    c.save()
    for(let i=0;i<6;i++) {
      c.rotate(TAU/6)
      if(!head||i%3===2){
        circle(c,p.flare,0,-r+14,4)
        circle(c,ink,0,-r+12,4.5)
      }
      if((!head||i!==0)&&!rubber) line(c,p.deep,2,13,-r+4,12,-r+17,17,-r+22)
    }
    c.restore()
    if(head){
      // Clipped ceramic fairing, recessed camera housing and rubber surround.
      polygon(c,ink,-77,-35,-60,-55,14,-67,75,-43,89,-26,91,17,59,58,-52,53,-78,22)
      polygon(c,enamel,-71,-32,-56,-49,19,-61,72,-39,84,-24,85,16,57,51,-48,47,-72,15)
      polygon(c,p.flare,-57,-48,19,-61,58,-45,11,-51,-62,-36)
      polygon(c,p.deep,-59,-15,-39,-30,68,-28,80,-18,80,20,58,40,-43,35,-59,18)
      polygon(c,carbon,-59,-18,-39,-33,68,-31,80,-21,80,17,58,34,-43,32,-59,15)
      polygon(c,black,-50,-13,-36,-25,66,-24,73,-16,73,11,53,27,-40,24,-50,11)
      polygon(c,'#376a76',-40,-20,56,-21,-42,-11)
      line(c,p.flare,3,-39,35,56,37,80,18)
      for(let i=0;i<3;i++) line(c,ink,6,-24+i*14,66,-20+i*14,54)
      circle(c,'#a24b1c',-68,-2,9)
      circle(c,'#ff744c',-68,-4,5)
      polygon(c,p.deep,-37,-61,-30,-68,-32,-55)
      line(c,p.flare,1.65,26,-51,38,-45)
      line(c,p.light,1.55,-15,-68,-8,-62)
    }else{
      circle(c,black,0,0,rubber?37:54)
      circle(c,alloy,0,-1,rubber?33:49)
      if(!rubber){
        ring(c,black,5,0,0,42)
        c.strokeStyle=glow
        c.beginPath()
        c.arc(0,0,42,-1.45,-.34)
        c.stroke()
      }
    }
  }
  if(!head) {
    circle(c,ink,0,0,28)
    circle(c,metal,0,0,22)
    polygon(c,black,-13,0,-6,-11,7,-11,13,0,6,11,-6,11)
    if(motor){
      circle(c,glow,0,0,8)
      halo(c,0,0,33,'#67ffec9a')
    }else line(c,'#658998',3,-5,-7,7,-3)
  }
  sprite=c.canvas
  sprites.set(key,sprite)
  return sprite
}

// Local link coordinates: x from first to second joint, y up to +/- 1.
function strut(c:Pen,L:number,p:Livery,detailed:boolean){
  polygon(c,black,0,-.99,L*.35,-1.23,L*.81,-1,L,-.82,L,.91,L*.63,.95,L*.28,1.16,0,1.11)
  polygon(c,p.deep,0,-.79,L*.36,-1.01,L*.82,-.79,L,-.65,L,.73,L*.52,.68,L*.25,.96,0,.85)
  polygon(c,p.hex,0,-.79,L*.36,-1.01,L*.82,-.79,L,-.65,L,.21,L*.62,.32,L*.29,.59,0,.46)
  polygon(c,p.flare,0,-.82,L*.36,-1.03,L*.82,-.82,L,-.7,L*.71,-.56,L*.39,-.72,0,-.56)
  polygon(c,p.shade,0,.08,L*.46,.35,L*.61,.32,L*.28,.67,0,.56)
  if(L<4) return
  polygon(c,p.shade,L*.39,-.5,L*.75,-.3,L*.72,.27,L*.31,.42)
  polygon(c,ink,L*.42,-.39,L*.74,-.19,L*.71,.14,L*.33,.28)
  line(c,'#577181',.11,L*.41,.08,L*.68,.04)
  if(!detailed) return
  line(c,p.deep,.068,L*.25,-.9,L*.28,-.46,L*.2,.2,L*.22,.86)
  line(c,p.light,.068,L*.25+.07,-.9,L*.28+.07,-.46,L*.2+.07,.2)
  for(let i=0;i<3;i++) line(c,ink,.14,L*.31-i*.29,-.59,L*.29-i*.29,-.26)
  circle(c,ink,L*.8,-.19,.10)
  line(c,p.flare,.09,L*.31,.54,L*.56,.32)
  if(L>7){
    polygon(c,ink,L*.26,-.77,L*.29,-.83,L*.252,-.61)
    polygon(c,p.flare,L*.81,.02,L*.84,.04,L*.82,.21)
    line(c,p.light,.06,L*.61,-.47,L*.71,-.39)
    line(c,p.deep,.05,L*.55,.48,L*.61,.38)
    line(c,p.deep,.055,L*.54,.55,L*.6,.46)
  }
}

function actuator(c:Pen,L:number,p:Livery,drive:number,detailed:boolean){
  const barrel=L*.53
  const signal=drive<0?'#ff7049':glow
  if(detailed&&L>5){
    c.beginPath()
    c.moveTo(.5,.38)
    c.bezierCurveTo(1.8,1.7-drive*.22,L-1.4,1.55-drive*.3,L-.6,.14)
    c.strokeStyle=ink
    c.lineWidth=.27
    c.stroke()
    c.strokeStyle='#577180'
    c.lineWidth=.065
    c.stroke()
  }
  rect(c,black,0,-.53,L,1.11)
  rect(c,'#7792a1',barrel,-.37,L-barrel,.75)
  rect(c,'#ecffff',barrel,-.29,L-barrel,.22)
  rect(c,'#426073',barrel,.11,L-barrel,.21)
  rect(c,black,L-1.75,-.67,1.75,1.4)
  rect(c,p.hex,L-1.55,-.55,1.55,.82)
  rect(c,black,0,-.86,barrel,.86*2)
  rect(c,'#687d8b',0,-.67,barrel,1.3)
  rect(c,carbon,0,-.43,barrel,.91)
  rect(c,black,0,-.25,barrel,.54)
  rect(c,signal,.86,-.17,Math.max(0,barrel-1.2)*(.65+.35*drive),.29)
  rect(c,ink,barrel-.35,-.89,.66,1.78)
  rect(c,p.hex,barrel-.19,-.71,.34,1.39)
  rect(c,p.flare,barrel-.19,-.68,.34,.31)
  if(!detailed||L<6) return
  for(let i=.9;i<barrel-.7;i+=.38) rect(c,'#0a192374',i,-.24,.084,.52)
  rect(c,ink,0,-.77,1.54,1.56)
  rect(c,p.hex,0,-.6,1.31,1.1)
  line(c,shine,.08,1.64,-.56,barrel-.5,-.56)
}
function spring(c:Pen,L:number,p:Livery){
  const coils=Math.round(clamp(L*.72,3,14)), k=L/(coils+1)
  rect(c,black,0,-.38,L,.76)
  rect(c,'#94abba',0,-.24,L,.19)
  for(let i=0;i<coils;i++){
    const x=(i+.6)*k
    line(c,ink,.5,x,-.74,x+k*.62,.73)
    line(c,p.light,.26,x,-.74,x+k*.62,.73)
    line(c,shine,.12,x+k*.1,-.57,x+k*.24,-.25)
  }
}

function casing(c:Pen,p:Livery,x:number,y:number,u:number,v:number,q:number,r:number){
  polygon(c,ink,x,y,u,v,q,r)
  c.save()
  c.translate((x+u+q)/3,(y+v+r)/3)
  c.scale(.81,.81)
  c.translate(-(x+u+q)/3,-(y+v+r)/3)
  polygon(c,ramp(c,0,Math.min(y,v,r),0,Math.max(y,v,r),p.light,p.hex,p.shade),x,y,u,v,q,r)
  polygon(c,p.deep,x,y,(x+q)/2,(y+r)/2,u,v)
  polygon(c,'#fff0b970',x,y,(x+q)/2,(y+r)/2,(u+q+x)/3,(y+v+r)/3)
  c.restore()
  const a=Math.hypot(u-q,v-r),b=Math.hypot(x-q,y-r),d=Math.hypot(u-x,v-y)
  const perimeter=a+b+d
  const rad=Math.abs((u-x)*(r-y)-(v-y)*(q-x))/perimeter
  if(rad<13) return
  c.save()
  c.translate((x*a+u*b+q*d)/perimeter,(y*a+v*b+r*d)/perimeter)
  c.rotate(Math.atan2(y-v,x-u))
  c.scale(rad,rad)
  for(let i=0;i<3;i++){
    const k=i*.215-.305
    line(c,p.flare,.13,k+.064,.12,k+.17,-.08)
    line(c,carbon,.129,k,.09,k+.16,-.14)
  }
  c.restore()
}

type ContactPose=Pose & Partial<Record<'nx'|'ny'|'vx'|'vy'|'omega',ArrayLike<number>>>

function skid(c:Pen,x:number,y:number,r:number,pose:ContactPose,index:number,radius:number) {
  if(r<5) return
  const nx=pose.nx?.[index]??0,ny=pose.ny?.[index]??1
  const speed=(pose.vx?.[index]??0)*ny-(pose.vy?.[index]??0)*nx
  const slip=speed-(pose.omega?.[index]??0)*radius
  const intensity=clamp(Math.abs(slip)*1.3+Math.abs(speed)*.29,0,1)
  c.save()
  c.translate(x-nx*r,y+ny*r)
  c.rotate(Math.atan2(-nx,ny))
  c.scale(r,r)
  c.save()
  c.scale(2.25,.25)
  halo(c,0,0,1,'#040811eb')
  c.restore()
  if((Math.abs(slip)>.23?slip:-speed)>0) c.scale(-1,1)
  if(pose.time>0&&intensity>.08) for(let j=0;j<6;j++){
    const u=mod(pose.time*3.6+index*.432+j*.237,1)
    const f=Math.sin(u*Math.PI)*intensity
    const distance=u*(1.3+j*.32)*(.7+.5*intensity)
    const h=f*(.18+(j%3)*.26)+.04
    if(j%2===0&&Math.abs(slip)>.26) line(c,'#ffe18add',.061*f,-distance,-h,-distance-.27,-h-.08)
    else circle(c,'#fff5ce45',-distance,-h,.17*f)
  }
  c.restore()
}

let ghost:Pen|undefined

/** Composite a whole ghost once. Per-path opacity would turn its many overlapping
 * metal layers almost opaque, obscuring other racers in the same lane. */
function ghostLayer(c:Pen,cam:Camera,body:Body,pose:Pose,alpha:number,effects:boolean){
  const {w,h,cx,cy,scale}=cam
  const dpr=clamp(Math.abs(c.getTransform().a),.5,2)
  let l=w,t=h,r=0,b=0
  for(let i=0;i<body.nodes.length;i++){
    const x=w*.5+(pose.x[i]-cx)*scale,y=h*.5+(cy-pose.y[i])*scale
    const d=Math.max(10,(pose.touch[i]?4:2)*body.nodes[i].r*scale)
    l=Math.min(l,x-d)
    t=Math.min(t,y-d)
    r=Math.max(r,x+d)
    b=Math.max(b,y+d)
  }
  l=Math.floor(Math.max(-8,l)*dpr)
  t=Math.floor(Math.max(-8,t)*dpr)
  const width=Math.ceil(Math.min(w+8,r)*dpr)-l,height=Math.ceil(Math.min(h+8,b)*dpr)-t
  if(!(width>0&&height>0)) return
  if(!ghost||ghost.canvas.width<width||ghost.canvas.height<height){
    ghost=buffer(Math.max(ghost?.canvas.width??0,Math.ceil(width/256)*256),
                 Math.max(ghost?.canvas.height??0,Math.ceil(height/256)*256))
  }
  ghost.setTransform(1,0,0,1,0,0)
  ghost.clearRect(0,0,width,height)
  ghost.setTransform(dpr,0,0,dpr,-l,-t)
  drawCreature(ghost,cam,body,pose,1,effects)
  c.save()
  c.globalAlpha*=alpha
  c.drawImage(ghost.canvas,0,0,width,height,l/dpr,t/dpr,width/dpr,height/dpr)
  c.restore()
}

export function drawCreature(c:Pen,cam:Camera,body:Body,pose:Pose,alpha=1,effects=true){
  if(!body.nodes.length||cam.scale<=0||alpha<=0) return
  if(alpha<1&&cam.w>0&&cam.h>0){
    ghostLayer(c,cam,body,pose,alpha,effects)
    return
  }
  const {nodes,links}=body
  const p=paint(body.color)
  const {w,h,scale,cx,cy}=cam
  const X=nodes.map((_,i)=>w*.5+(pose.x[i]-cx)*scale)
  const Y=nodes.map((_,i)=>h*.5+(cy-pose.y[i])*scale)
  const large=scale>60
  c.save()
  c.globalAlpha*=clamp(alpha,0,1)
  if(effects) for(let i=0;i<nodes.length;i++) if(pose.touch[i]){
    skid(c,X[i],Y[i],nodes[i].r*scale,pose,i,nodes[i].r)
  }
  // Only rigid triangles receive a shell, so hinges always read as moving parts.
  if(nodes.length<=40){
    const pins=nodes.map(()=>[] as number[])
    for(const {a,b,kind} of links) if(kind==='bone') pins[Math.min(a,b)].push(Math.max(a,b))
    for(let a=0;a<nodes.length;a++) for(const b of pins[a]) for(const d of pins[b]) if(pins[a].includes(d)){
      casing(c,p,X[a],Y[a],X[b],Y[b],X[d],Y[d])
    }
  }
  for(const kind of ['spring','muscle','bone']){
    for(const l of links){
      if(l.kind!==kind) continue
      const {a,b}=l
      const dx=X[b]-X[a],dy=Y[b]-Y[a]
      const length=Math.hypot(dx,dy)
      if(length<.25) continue
      const rad=Math.max(.86,scale*clamp((nodes[a].r+nodes[b].r)*.285,.050,.093))
      const L=length/rad
      c.save()
      c.translate(X[a],Y[a])
      c.rotate(Math.atan2(dy,dx))
      c.scale(rad,rad)
      if(kind==='bone') strut(c,L,p,large)
      else if(kind==='muscle'){
        const rest=Math.hypot(nodes[a].x-nodes[b].x,nodes[a].y-nodes[b].y)*scale
        actuator(c,L,p,clamp((length/Math.max(.1,rest)-1)*4,-1,1),large)
      }else spring(c,L,p)
      c.restore()
    }
  }
  const face=nodes.findIndex(n=>n.kind==='joint')
  c.imageSmoothingQuality='medium'
  for(let i=nodes.length-1;i>=0;i--){
    const n=nodes[i]
    const r=Math.max(1.6,n.r*scale)
    const head=i===face
    const img=partSprite(p,head?'head':n.kind,n.kind==='wheel'&&!!n.rpm)
    c.save()
    c.translate(X[i],Y[i])
    if(head){
      let dot=0,cross=0
      for(const l of links){
        const j=l.a===i?l.b:l.b===i?l.a:-1
        if(j<0) continue
        const dx=nodes[j].x-n.x,dy=n.y-nodes[j].y,rx=X[j]-X[i],ry=Y[j]-Y[i]
        dot+=dx*rx+dy*ry
        cross+=dx*ry-dy*rx
      }
      c.rotate(Math.atan2(cross,dot))
    }else if(n.kind==='wheel') c.rotate(pose.angle[i]||0)
    c.scale(r/R,r/R)
    c.drawImage(img,-size/2,-size/2)
    if(head) {
      const t=effects?pose.time:0
      const wink=clamp(Math.abs(mod(t+.25,3.75)-3.56)*14,.1,1)
      const look=5*Math.sin(t*2)
      if(r>14){
        const q=7*Math.sin(4.3*t)
        line(c,ink,5,-37,-73,-55+q,-102)
        line(c,'#a3b7bf',1.6,-35,-77,-53+q,-100)
        circle(c,ink,-55+q,-102,9)
        circle(c,t%1.25>.83?glow:p.hex,-55+q,-102,5)
        halo(c,-55+q,-102,19,t%1.25>.83?'#68ffff81':p.hex+'75')
      }
      c.scale(1,wink)
      halo(c,26,0,53,'#35fff575')
      for(let j=0;j<2;j++){
        const u=j*39-1+look
        rect(c,glow,u,-13,12,25)
        rect(c,shine,u+2,-11,8,18)
      }
    }
    c.restore()
  }
  c.restore()
}
