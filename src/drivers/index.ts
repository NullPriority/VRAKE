import * as T from 'three/webgpu'
import {Builder,type P} from '../passengers/model/builder'
import type {Service} from '../contracts'
import {beckon} from './beckon'
import {buildWidth,seated} from './body'
import {attachHead} from '../passengers/cast/head'
import {createMara} from './mara'
import {DRIVERS} from './roster'
export {DRIVERS}

export type DriverPose='select'|'idle'|'air'|'landing'|'victory'

// Lean, nod, turn, beats/sec, airborne pitch, landing recoil, celebration roll.
const manner=[
 [.12,.03,.55,2.1,.25,-.24,.25],
 [-.07,-.08,.53,.84,-.19,-.31,-.12],
 [-.13,.09,.64,1.2,.34,-.13,.17],
 [.16,.06,.48,1.6,.11,-.28,.3],
 [-.15,.12,.68,.73,.24,-.16,-.26],
 [.04,-.12,.56,1.77,-.2,-.33,.12],
 [.16,-.03,.6,2.4,.32,-.21,.31],
 [-.04,.04,.57,1.1,.08,-.17,-.19],
]

/** One skinned draw. Rest coordinates in millimetres from the seat centreline. */
export function createDriver(index:number){
 const i=DRIVERS[index]?index:0
 if(DRIVERS[i].id==='mara')return createMara()
 const root=new T.Group(),bones:T.Bone[]=[]
 root.name='Driver · '+DRIVERS[i].name
 const joint=(parent:T.Group,name:string,p:P)=>{
  const g=new T.Group(),bone=new T.Bone()
  g.name=name;g.position.set(...p);parent.add(g);g.add(bone);bones.push(bone)
  return g
 }
 joint(root,'seat',[0,0,0])
 const spine=joint(root,'chest',[0,.79,0])
 // Pivot just below the ear, not at the eye line. This keeps a
 // turning jaw over the neck rather than swinging the socket out.
 const head=joint(spine,'head',[0,.326,-.025])
 const eyes=[-1,1].map(s=>joint(head,s<0?'left eye':'right eye',[s*.04,.001,-.102]))
 const mouth=joint(head,'smile',[0,-.06,-.113])
 const arms=[-1,1].map(side=>{
  const x=side*(164+buildWidth[i])/1000
  const label=side<0?'left ':'right '
  const shoulder=joint(spine,label+'sleeve',[x,.167,-.035])
  const elbow=joint(shoulder,label+'elbow',[side*.21-x,-.139,-.223])
  const wrist=joint(elbow,label+'wrist',[-side*.037,.147,-.154])
  const grip=joint(wrist,label+'knuckles',[0,.069,0])
  const curl=joint(grip,label+'tips',[0,.046,0])
  return {side,shoulder,elbow,wrist,grip,curl}
 })
 const brows=[-1,1].map(s=>joint(head,s<0?'left brow':'right brow',[s*.043,.034,-.107]))
 const gaze=eyes.map((eye,k)=>joint(eye,k?'right iris':'left iris',[0,0,0]))
 const fingers=arms.map(({wrist,side})=>{
  const label=side<0?'left ':'right '
  const thumb=joint(wrist,label+'thumb',[-side*.023,.021,.001])
  const index=joint(wrist,label+'index',[-side*.035,.069,0])
  const hook=joint(index,label+'index tip',[0,.048,0])
  const middle=joint(wrist,label+'middle',[-side*.014,.069,0])
  const tip=joint(middle,label+'middle tip',[0,.05,0])
  return {thumb,index,hook,middle,tip}
 })
 const b=new Builder()
 seated(b,i)
 const skull=new T.Group()
 skull.position.set(0,[-.071,-.065,-.073,-.055,-.054,-.065,-.069][i],-.023)
 head.add(skull)
 const fitted=attachHead(DRIVERS[i].id,skull)
 for(let k=0;k<b.pos.length;k++)b.pos[k]*=.001
 const geometry=b.geom()
 const material=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64})
 const skeleton=new T.Skeleton(bones)
 const mesh=new T.SkinnedMesh(geometry,material)
 root.add(mesh)
 root.updateMatrixWorld(true)
 mesh.bind(skeleton)
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,-.2),.85)
 root.position.x=-.34
 const [tilt,nod,turn,hz,up,down,roll]=manner[i]
 let last:DriverPose|undefined,start=0
 function update(seconds:number,pose:DriverPose,steer=0,service?:Service,speech=0){
  if(last!==pose){last=pose;start=seconds}
  const t=Math.max(0,seconds-start),beat=seconds*hz*Math.PI*2+i
  const bounce=Math.sin(beat),breath=Math.sin(seconds*2.9+i)
  const show=pose==='select'&&!service,win=pose==='victory',air=pose==='air'
  // Poppy keeps time, Gus checks the dash, Dot tracks an orbit, Kip
  // leans into the wave, Velvet bows, Brick ducks a hook, Pip bobs
  // twice. Ramp in without moving hands.
  const accent=(win||show||air)?Math.min(1,t*4)*(win?1:air?.75:.5):0
  let pitch=0,yaw=0,bank=0
  switch(i){
   case 0:pitch=.1*Math.abs(bounce);bank=.09*Math.cos(beat*.5);break
   case 1:pitch=-.19*Math.max(0,Math.sin(beat));break
   case 2:pitch=.1*Math.sin(beat*.45);yaw=.2*Math.cos(beat*.45);break
   case 3:bank=.19*Math.cos(beat*.38);yaw=-bank;break
   case 4:pitch=-.28*Math.max(0,Math.sin(beat));bank=.12*Math.cos(beat);break
   case 5:bank=.18*bounce;pitch=-.13*Math.abs(bounce);break
   case 6:pitch=.12*Math.max(0,bounce);yaw=.1*Math.sin(beat*.5);break
   case 7:yaw=.32*Math.sin(beat*.6);break
  }
  const hit=pose==='landing'?Math.exp(-7*t)*Math.cos(14*t):0
  const wheel=T.MathUtils.clamp(steer,-1,1)
  spine.rotation.set(-.05*hit,.02*wheel,(show?.18*tilt:.027*wheel)+(win?.04*bounce:0))
  spine.position.y=.79+.003*breath+(air?.012:win?.014*bounce:0)-.022*hit
  head.rotation.set(
   accent*pitch+nod*(show?1:.35)+(air?up:win?.14+.11*bounce:show?.045*bounce:.016*breath)+hit*down,
   accent*yaw+(show?turn+.21+.058*breath:win?.2*Math.sin(beat*.5):-.2*wheel),
   accent*bank+(show?tilt+.035*bounce:win?roll*bounce:air?tilt:-.055*wheel+.011*breath)
  )
  const gesture=beckon(i,service)
  const {side,e,wristRoll,swipe,lift,invite,look,lean,nod:cue}=gesture
  // Look before the hand leaves the wheel. The hand returns first.
  spine.rotation.y-=side*look*.105
  spine.rotation.z-=side*lean
  head.rotation.y=T.MathUtils.lerp(head.rotation.y,-side*(.45+.14*e),look)
  head.rotation.x+=cue
  head.rotation.z-=side*look*tilt*.56
  for(const [k,arm] of arms.entries()){
   const active=arm.side===side
   const r=active?e:0,s=active?swipe:0
   arm.shoulder.rotation.set((active?lift:0),-arm.side*(.097*r+s*.17),0)
   arm.elbow.rotation.set(.30*r+.275*r*invite,-side*s*.2,0)
   // Use a finger family for each performance. Keep straight fingers
   // independent of the curled pair, including on a mirrored pickup.
   const hand=fingers[k]
   const main=[.16*invite,1,.94,.21*invite,.38*invite,invite,.84,invite][i]
   const pointer=[.05,.12*invite,.15,.07,.18*invite,invite,.26*invite,.06*invite][i]
   const second=[.18*invite,1,1,.23*invite,.28*invite,invite,.32*invite,.1*invite][i]
   const scoop=[.05,.08,-.06,-.23,.28,-.09,.1,-.15][i]
   arm.wrist.rotation.set(-.78+r*(scoop-.13)+.15*r*invite,side*r*(.34+wristRoll),side*s)
   arm.grip.rotation.x=-.6+r*(.52+main*1.13)
   arm.curl.rotation.x=-1.26+r*(1.43+main*.91)
   hand.index.rotation.set(-.6+r*(.52+pointer*1.12),0,arm.side*r*(.125+(i===1?.36*Math.sin(17*gesture.time):i===6?.18:0)))
   hand.hook.rotation.x=-1.26+r*(1.43+pointer*.92)
   hand.middle.rotation.set(-.6+r*(.52+second*1.12),0,-arm.side*r*(i===6?.18:0))
   hand.tip.rotation.x=-1.26+r*(1.43+second*.91)
   hand.thumb.rotation.z=arm.side*r*(i===5?.08:i===3?.72:.39)
   hand.thumb.rotation.x=-r*.33
  }
  brows.forEach((b,k)=>{
   const toward=(k===1?1:-1)===side
   b.position.y=.034+(toward?.009:.004)*look+.004*e*invite+(air?.008:0)
   b.rotation.z=side*.19*e*(toward?1:-1)
  })
  const blink=Math.max(0,1-Math.abs((seconds+i*.45)%(3.6+i*.14)-2.1)*12)
  eyes.forEach((eye,k)=>{
   const wink=show&&k===i%2?Math.max(0,1-Math.abs(t-.72)*6):0
   eye.scale.y=Math.max(.07,1-.09*look-Math.max(blink,wink,hit*.75)+(air?.16:0))
  })
  // The eyes lead the look, then settle while the hand retracts.
  const focus=side*(.0037*look-.0014*e)
  gaze.forEach((g,k)=>{
   const s=k?1:-1
   g.position.set(focus,(air?.001:0)-.0012*e*invite,focus*s*.34-.00036)
  })
  fitted.expression(blink,Math.max(speech,invite*.32,air?.29:0))
  mouth.scale.y=win?1.23+.18*bounce:air?1.37:1-.56*hit+e*(.08+.39*invite)
 }
 update(0,'idle')
 return {root,head,update,dispose(){
  fitted.dispose();root.removeFromParent();skeleton.dispose();geometry.dispose();material.dispose()
 }}
}
