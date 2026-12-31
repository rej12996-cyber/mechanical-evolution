import type {Body, Link, Part} from '../core'

const joint = (x:number, y:number, r=.109, mass=1): Part => ({x,y,r,kind:'joint',mass})
const grip = (x:number, y:number, r=.145, mass=1): Part => ({x,y,r,kind:'grip',mass})
const wheel = (x:number, y:number, r=.25, rpm=72, mass=1): Part => ({x,y,r,kind:'wheel',rpm,mass})
const bone = (a:number, b:number): Link => ({a,b,kind:'bone'})
const spring = (a:number, b:number): Link => ({a,b,kind:'spring'})
const piston = (a:number, b:number, amp:number, phase:number, freq=1): Link =>
  ({a,b,kind:'muscle',amp,phase,freq})
const machine = (name:string,color:string,hz:number,nodes:Part[],links:Link[]): Body =>
  ({name,color,hz,nodes,links})

export const presets: Body[] = [
  machine('蜂虎','#FFB536',1.6,[
    joint(.46,1.14,.19), joint(-.5,1.02,.147), joint(-.04,.65,.12),
    joint(-1.04,.79), joint(1,.81), grip(-1.24,.145), grip(1.2,.145)
  ],[
    bone(0,1),bone(1,2),bone(2,0), bone(1,3),bone(0,4),
    piston(2,3,.1,1.2), piston(2,4,.11,4.4),
    bone(3,5),bone(4,6),piston(1,5,.1,.4),piston(0,6,.07,2.6)
  ]),
  machine('萤火虫','#55E2B6',1.25,[
    joint(.39,.84,.169), joint(-.47,.74,.112), wheel(-.8,.28,.28,70), wheel(.78,.28,.28,70),
  ],[bone(0,1),bone(0,3),bone(1,2),bone(2,3),spring(0,2),spring(1,3)]),
  machine('折纸蛙','#8DD467',2,[
    joint(.21,1.09,.18), joint(-.71,.64,.125), grip(-.49,.159,.159), grip(.59,.142,.142),
  ],[bone(0,1),bone(1,2),bone(2,3),piston(2,0,.20,1.2),piston(0,3,.24,3.6)]),
  machine('脊蛇','#78C6FF',1.13,[
    joint(1.29,.32,.174),grip(.88,.118,.118),joint(.41,.55),grip(0,.118,.118),
    joint(-.46,.55),grip(-.92,.118,.118),joint(-1.33,.39)
  ],[
    bone(0,1),bone(1,2),bone(2,3),bone(3,4),bone(4,5),bone(5,6),
    piston(0,2,.22,.8),piston(1,3,.17,2),spring(2,4),piston(3,5,.17,4.5),piston(4,6,.22,5.8)
  ]),
  machine('陀星','#C397FF',1.2,[
    joint(0,.91,.159),grip(0,1.83),grip(.87,1.19),grip(.54,.145),
    grip(-.54,.145),grip(-.87,1.19)
  ],[
    piston(0,1,.2,0),piston(0,2,.2,2.6),piston(0,3,.2,5.2),
    piston(0,4,.2,1.52),piston(0,5,.2,4.12),
    spring(1,2),spring(2,3),spring(3,4),spring(4,5),spring(5,1)
  ]),
  machine('跷板虾','#FF8B77',1.4,[
    joint(.32,1.09,.177), grip(-.84,.16,.16), grip(.71,.16,.16),
  ],[bone(0,1),piston(0,2,.26,5.4),piston(1,2,.2,2.2)]),
  machine('雪橇犬','#6AD8ED',1.8,[
    joint(.48,.87,.16),joint(-.51,.94,.128),joint(-.9,.65),grip(-1.2,.153,.153),
    wheel(.8,.248,.248,0), joint(-.03,.6),
  ],[
    bone(0,1),bone(0,4),bone(4,5),bone(5,0),bone(5,1),bone(1,2),bone(2,3),
    piston(5,2,.14,3.6),piston(1,3,.12,.8)
  ]),
  machine('拾荒者','#F795CC',1.7,[
    joint(.4,1.02,.164),joint(-.51,.77,.13),joint(.18,.57,.105),wheel(-.9,.32,.32,84),
    wheel(0,.19,.19,0),wheel(.91,.271,.271,68)
  ],[
    bone(0,1),bone(1,2),bone(0,2),bone(1,3),bone(2,4),bone(0,5),
    bone(3,4),bone(4,5),spring(1,4),spring(2,5)
  ])
]
