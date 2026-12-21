import * as T from 'three/webgpu'
import {signal,type greetings} from './greetings'
import type {PassengerRig} from '../model'
import {doorFraction,doorway,handle,hinge,seat,swing,type DoorSide} from '../door'

type Point=T.Vector3
type Rotation=T.Quaternion
type Joint={p:Point,q:Rotation}
type Contact={p:Point,q:Rotation}
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const turn=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const down=vec(0,-1,0)
const sat=(n:number)=>Math.max(0,Math.min(1,n))
export const ease=(t:number,start=0,end=1)=>{
 const u=sat((t-start)/(end-start))
 return u*u*(3-2*u)
}
const add=(p:Point,q:Rotation,offset:Point)=>offset.clone().applyQuaternion(q).add(p)
const relative=(a:Rotation,b:Rotation)=>a.clone().invert().multiply(b)
function forward(base:Joint,b:T.Group):Joint{
 return {p:add(base.p,base.q,b.position),q:base.q.clone().multiply(b.quaternion)}
}

/** Two-segment reach with a prescribed bend plane. Only orientations change.
 * No stretched bones, IK history or animation clock is carried between ticks. */
function solve(parent:Joint,upper:T.Group,lower:T.Group,end:T.Group,goal:Contact,pole:Point){
 const pivot=add(parent.p,parent.q,upper.position)
 const direction=goal.p.clone().sub(pivot)
 const a=lower.position.length(),b=end.position.length()
 const r=T.MathUtils.clamp(direction.length(),Math.abs(a-b)+.0001,a+b-.0001)
 direction.normalize()
 const u=(a*a-b*b+r*r)/(2*r)
 pole.addScaledVector(direction,-pole.dot(direction))
 if(pole.lengthSq()<1e-8)pole.crossVectors(direction,vec(1,0,0))
 const elbow=direction.clone().multiplyScalar(u).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,a*a-u*u)))
 const fore=direction.multiplyScalar(r).sub(elbow)
 upper.quaternion.setFromUnitVectors(down,elbow.applyQuaternion(parent.q.clone().invert()).normalize())
 const shoulder=parent.q.clone().multiply(upper.quaternion)
 lower.quaternion.setFromUnitVectors(down,fore.applyQuaternion(shoulder.clone().invert()).normalize())
 end.quaternion.copy(relative(shoulder.multiply(lower.quaternion),goal.q))
}
export type Pose={
 hip:Point; yaw:number; lean:number; twist:number; tilt:number
 look:number; nod:number; weight:number; wave:number; swing:number
 reach:number; entry:number; side:DoorSide
 blink:number; call:number; bob:number
 cue?:typeof greetings[number];phase?:number;intensity?:number;reply?:typeof greetings[number]
}
export function basePose(hip:Point,yaw:number):Pose{
 return {hip,yaw,lean:.035,twist:0,tilt:0,look:0,nod:0,weight:0,wave:0,swing:0,reach:0,entry:0,side:1,blink:0,call:0,bob:0}
}
/** Deterministic eyelid and lip timing, sampled directly from the same clock
 * as the body. A quick close and longer release give the lids some weight. */
export function acting(p:Pose,rider:number,seconds:number,greeting=0){
 const t=seconds+[.41,1.77,.12,2.36,.23,2.41,1.2,.33,1.46,.61,1.12,.79][rider]
 const blink=(q:number)=>ease(q,0,.059)*(1-ease(q,.075,.177))
 const phase=t%6.51
 p.blink=blink(phase-.78)+blink(phase-3.96)+(rider%2===0?blink(phase-4.219):0)
 const beat=t*[19,12,16,22,14,12,23,19,11,13,18,16][rider]
 p.call=greeting*(.21+.79*(.5+.5*Math.sin(beat+Math.sin(.67*beat))))
}
export type Basis={p:Point;q:Rotation}
export const unit:Basis={p:vec(),q:turn()}

export function articulate(r:PassengerRig,basis:Basis,pose:Pose,feet:Contact[]){
 const {hip,yaw,lean,twist,tilt,look,nod,weight,wave,swing:step,entry:t,side:s}=pose
 const i=r.rider%4
 r.expression(pose.blink,pose.call)
 r.root.position.copy(add(basis.p,basis.q,vec(hip.x,0,hip.z)))
 r.root.quaternion.copy(basis.q)
 r.hips.position.set(0,hip.y,0)
 r.hips.rotation.set(0,yaw,weight,'YXZ')
 r.spine.rotation.set(-lean,twist,tilt-weight*.65,'YXZ')
 const attitude=[-.072,.029,.082,-.057][i]*(1-ease(t,.35,.57))
 r.neck.rotation.set(lean*.48+nod*.36,look*.62,-tilt*.37+attitude*.38,'YXZ')
 r.head.rotation.set(nod*.64+.032*pose.call,look*.38,attitude*.62,'YXZ')
 r.gear.visible=t<.56
 r.gear.position.set(0,.055*ease(t,.49,.56),0)
 r.gear.rotation.set(.038*pose.bob,0,(i===0?.017:.045)*step)
 const body={p:hip,q:r.hips.quaternion}
 const torso=forward(body,r.spine)
 for(const k of [-1,1]){
  const limb=k<0?r.left:r.right
  const {arm,forearm,hand}=limb
  const foot=feet[k<0?0:1]
  const seated=ease(t,.55,.8)
  const pole=vec(k*.036,seated*.55,-1).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw*(1-seated*.8))
  solve(body,limb.thigh,limb.shin,limb.foot,foot,pole)
  // Bend the elbow before advancing the hand, allowing the cuff to trail.
  const salute=k===(i===2?1:-1)?wave:0
  const balance=k===s?0:ease(t,.38,.504)*(1-ease(t,.504,.614))
  const relaxed=[.24,.42,.36,.29][i]
  const drive=step*k,spread=[.173,.22,.241,.143][i]
  const arc=[.62,.41,.48,.57][i]*drive
  arm.rotation.set(-relaxed*.7+lean*.54+arc+salute*[1.35,.92,1.12,1.21][i]-.39*balance,
   -k*.075,k*(spread+salute*[.48,.71,.66,.38][i]+.28*balance+.045*drive),'YXZ')
  forearm.rotation.set(relaxed+.55*pose.bob+.21*drive+salute*[1.48,1.08,1.32,1.15][i],
   -k*(.19+.24*pose.bob),-k*.087)
  hand.rotation.set(-.085-.051*drive,-k*(.24+salute*.56),-.06*k-salute*.35*k)
  const leftHanded=s===k
  const grip=leftHanded?pose.reach:0
  let curl=(1-salute)*(.121+.17*pose.bob+.065*k*step)
  if(pose.cue){
   const {target,weight}=signal(pose,k)
   const mix=(x:number,y:number)=>x+(y-x)*weight
   arm.rotation.x=mix(arm.rotation.x,target[0])
   arm.rotation.z=mix(arm.rotation.z,k*target[1])
   forearm.rotation.x=mix(forearm.rotation.x,target[2])
   hand.rotation.z=mix(hand.rotation.z,k*target[3])
   curl=mix(curl,target[4])
  }
  r.grip?.(k as DoorSide,T.MathUtils.lerp(curl,1,grip))
  const sit=ease(t,.52,.80)
  const aside=pose.reply&&k!==s?ease(t,.402,.474)*(1-ease(t,.514,.588)):0
  if(!sit&&!grip&&!aside)continue
  const wrist=forward(forward(forward(torso,arm),forearm),hand)
  const lap=vec(s*.388+k*.142,.791,.426)
  const lapPitch=1.35
  // The camera is now passing the door. Punctuate the hail with the
  // free hand behind the open panel, without moving the planted grip.
  if(aside&&pose.reply){
   const [,action,,beats,attitude]=pose.reply
   const wave=Math.sin((t-.427)*Math.PI*beats*7.4)
   const height=action==='high'||action==='brim'?1.48:action==='watch'||action==='low'?.97:1.21
   const accent=action==='beat'?.123:action==='beckon'?.082:.042
   const target=vec(s*(1.25+attitude*.29),height+accent*wave,1.108+.076*wave)
   wrist.p.lerp(target,aside)
   wrist.q.slerp(turn(1.54+.28*wave,s*.84,s*attitude),aside)
  }
  // Fold the free arm close against the chest before passing through the jamb.
  const fold=ease(t,.52,.61)*(1-ease(t,.696,.80))
  const pocket=add(torso.p,torso.q,vec(k*.122,k===s?.135:.206,k===s?-.23:-.217))
  wrist.p.lerp(lap,sit).lerp(pocket,fold)
  wrist.q.slerp(turn(lapPitch),sit).slerp(torso.q.clone().multiply(turn(1.7)),fold)
  if(grip){
   const open=doorFraction(t)
   const target=t<.7?vec().copy(handle(s,open)):
      vec(-s*.068,.142,.294).applyAxisAngle(T.Object3D.DEFAULT_UP,s*swing*open).add(hinge(s))
   const palm=turn(.24,s*swing*open,-s*.44)
   target.sub(vec(0,-.079,0).applyQuaternion(palm))
   wrist.p.lerp(target,grip)
   wrist.q.slerp(palm,grip)
  }
  const poleArm=vec(k*.32,-.27,1).applyQuaternion(torso.q)
  solve(torso,arm,forearm,hand,wrist,poleArm)
 }
}

// Nonuniform cubic Hermite timing with flat tangents at holds and reversals.
type Knot=[number,...number[]]
function sample(t:number,keys:Knot[]){
 const j=keys.findIndex(k=>k[0]>=t)
 if(j<1)return (j===0?keys[0]:keys[keys.length-1]).slice(1)
 const a=keys[j-1],b=keys[j],d=b[0]-a[0],u=(t-a[0])/d
 return a.slice(1).map((v,i)=>{
  const k=i+1
  const slope=(n:number)=>{
   const l=keys[n-1],m=keys[n],r=keys[n+1]
   if(!l||!r||(r[k]-m[k])*(m[k]-l[k])<=0)return 0
   return (r[k]-l[k])/(r[0]-l[0])
  }
  return v+(b[k]-v)*ease(u)+d*u*(1-u)*((1-u)*slope(j-1)-u*slope(j))
 })
}
// Phase, lateral position, height, fore/aft, yaw, torso lean, twist, roll,
// gaze, head pitch. Mirror the right-hand sequence across the vehicle.
const transfer:Knot[]=[
 [.40,1.31,.774,.973,1.08,.50,0,0,0,-.13],
 [.46,1.354,.788,.947,.758,.392,-.028,0,-.14,-.10],
 [.53,1.304,.733,.875,.344,.505,-.085,0,-.23,-.1],
 [.59,1.209,.709,.818,-.375,.384,-.016,.051,-.48,.02],
 [.63,1.074,.657,.746,-.806,.518,-.124,.027,-.566,-.032],
 [.69,.791,.556,.687,-.931,.74,-.215,-.06,.25,-.29],
 [.74,.532,.525,.668,-.608,.759,-.19,-.134,-.21,-.366],
 [.795,.407,.523,.677,-.214,.585,-.354,-.241,-.314,-.26],
 [.85,.400,.522,.677,-.095,.322,-.514,-.308,-.612,-.23],
 [.90,.391,.522,.677,-.042,.18,-.28,-.16,-.69,-.1],
 [.95,.388,.522,.677,0,.058,-.064,-.055,-.446,.012],
 [1,.388,.522,.677,0,-.041,0,0,.034,0]
]
// Leave a foot on the road until the leading heel has crossed the sill.
// Keys are ankle pivots; the soles sit 53 mm below each.
const lead:Knot[]=[
 [.4,1.257,.053,1.072,1.08,0],
 [.48,1.257,.053,1.072,1.08,0],
 [.55,1.11,.169,.846,.74,-.14],
 [.6,.985,.387,.623,.22,-.15],
 [.645,.748,.441,.466,.128,.08],
 [.707,.426,.367,.323,.075,.066],
 [.758,.29,.326,.256,.047,0]
]
const trail:Knot[]=[
 [.4,1.363,.053,.874,1.08,0],
 [.523,1.363,.053,.874,1.08,0],
 [.565,1.382,.123,.735,.42,-.15],
 [.62,1.27,.053,.641,-.19,0],
 [.695,1.27,.053,.641,-.19,0],
 [.74,1.093,.236,.583,-.21,-.21],
 [.784,.825,.428,.477,-.115,.05],
 [.815,.62,.394,.339,-.059,.08],
 [.854,.486,.326,.244,-.031,0]
]
export function doorPose(t:number,s:DoorSide,breath=0){
 const [x,y,z,yaw,lean,twist,tilt,look,nod]=sample(t,transfer)
 const center=seat(s)
 const hip=vec(x*s,y,z)
 if(t>=1)hip.copy(center)
 const pose=basePose(hip,yaw*s),settle=ease(t,.94,1)
 Object.assign(pose,{side:s,entry:t,lean:lean+breath*settle*.014,twist:twist*s,tilt:tilt*s,
  look:look*s,nod:nod+breath*settle*.022,
  reach:1-ease(t,.53,.59)+ease(t,.752,.85)*(1-ease(t,.949,1))})
 const feet=[-1,1].map(k=>{
  const [x,y,z,angle,pitch]=sample(t,k===s?trail:lead)
  return {p:vec(x*s,y,z),q:turn(pitch,angle*s)}
 })
 return {pose,feet}
}

export function overPlane(p:Point,yaw:number,dim:number,lift=0,tip=0){
 return {p:add(p,turn(0,yaw),vec(dim*.112,.053+lift,0)),q:turn(tip,yaw)}
}
export function alignDoor(p:Point,s:DoorSide,t:number){
 return p.lerp(vec().copy(doorway(s)),ease(t,.78,1))
}
