import * as T from 'three/webgpu'
import type {Car,Service} from '../contracts'
import {panelNames} from '../sim/damage'

const {smoothstep:ease,lerp:mix,clamp}=T.MathUtils
// Kept as the end of the driver's title, no editorial cut.
export const driverCut=.337
const v=()=>new T.Vector3()
export const reducedPickup=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
const tau=2*Math.PI
const delta=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

// Panel aim point in chassis space, viewing azimuth and eye height.
// Positive angles go from the nose toward the right doors.
const shots=[
 [-.91,.75,-1.38,-.97,1.26],[.91,.75,-1.38,.97,1.26],
 [-.91,.75,1.38,-2.23,1.26],[.91,.75,1.38,2.23,1.26],
 [0,.52,-2.24,0,1.15],[0,.52,2.24,Math.PI,1.15],
 [0,1,-1.46,-.36,2.61],[0,1,1.74,2.82,2.54],
 [-.94,.85,-.42,-1.35,1.59],[.94,.85,-.42,1.35,1.59],
 [-.94,.86,.71,-1.91,1.66],[.94,.86,.71,1.91,1.66],
 [0,1.47,.1,-1.18,4.84],[0,1.23,-.77,.11,2.65],[0,1.24,1.14,3.02,2.72],
 [-.93,.32,0,-1.57,1.05],[.93,.32,0,1.57,1.05],
 [-.72,1.39,.05,-1.54,2.65],[.72,1.39,.05,1.54,2.65],
]

/** Work in car-local polar coordinates. Each end of an orbit is the
 * current chase pose, including grade, shoulder offset and camera zoom. */
export class Pickup{
 private eye=v()
 private aim=v()
 private inv=new T.Quaternion()
 private local=v()
 private point=v()
 private label?:HTMLDivElement
 private highlight=-1
 private alpha=0
 private begin(car:Car,ideal:T.Vector3,look:T.Vector3){
  this.inv.copy(car.q).invert()
  this.eye.copy(ideal).sub(car.p).applyQuaternion(this.inv)
  this.aim.copy(look).sub(car.p).applyQuaternion(this.inv)
  return Math.atan2(this.eye.x,-this.eye.z)
 }
 private frame(car:Car,ideal:T.Vector3,look:T.Vector3,angle:number,range:number,height:number){
  ideal.set(Math.sin(angle)*range,height,-Math.cos(angle)*range).applyQuaternion(car.q).add(car.p)
  look.copy(this.aim).applyQuaternion(car.q).add(car.p)
 }
 apply(car:Car,s:Service,t:number,ideal:T.Vector3,look:T.Vector3,camera:T.PerspectiveCamera){
  if(t<=0||t>=.989)return
  const {eye,aim,local}=this,side=s.side
  const mobile=clamp((1.08-camera.aspect)/.62,0,1)
  const chase=this.begin(car,ideal,look)
  const origin=-Math.PI+delta(chase+Math.PI)
  const approach=ease(t,0,.294),door=ease(t,.31,.506),exit=ease(t,.54,.989)
  const focus=approach*(1-exit)
  const angle=mix(mix(mix(origin,-.19,approach),side*2.12,door),origin+tau,exit)
  const radius=mix(Math.hypot(eye.x,eye.z),mix(2.69,4.69+mobile*.87,door),focus)
  const lift=mix(eye.y,mix(1.4,1.43,door),focus)+.32*Math.sin(Math.PI*door)+(side<0?1.6:0)*Math.sin(Math.PI*exit)
  const seat=ease(t,.53,.755)
  local.set(side*mix(1.39,.49,seat),mix(.98,.97,seat),.926)
  local.lerp(this.point.set(-.36,1.175,-.1),1-ease(t,.321,.509))
  aim.lerp(local,ease(t,0,.214)*(1-ease(t,.655,.989)))
  this.frame(car,ideal,look,angle,radius,lift)
  const close=ease(t,.139,.266)*(1-ease(t,.31,.444))
  camera.fov=mix(mix(camera.fov,44+mobile*15,focus),21+mobile*27,close)
 }
 repair(car:Car,t:number,ideal:T.Vector3,look:T.Vector3,camera:T.PerspectiveCamera){
  if(t<=0||t>=.99)return
  const ids=car.repaired!,a=shots[ids[0]],b=shots[ids[1]]??a
  if(!a)return
  // Anchor the orbit branch to the nominal chase azimuth. A stopped
  // chassis can rock through +/- pi while the springs are settling.
  const chase=Math.PI+delta(this.begin(car,ideal,look)-Math.PI)
  const first=a[3]<0?a[3]+tau:a[3]
  const second=first+delta(b[3]-first)
  const back=chase+tau*Math.round((second-Math.PI)/tau)
  const into=ease(t,0,.303),pan=ease(t,.349,.66),away=ease(t,.694,.99)
  const weight=into*(1-away)
  const angle=mix(mix(mix(chase,first,into),second,pan),back,away)
  const radius=mix(Math.hypot(this.eye.x,this.eye.z),4.32+.55*Math.sin(pan*Math.PI),weight)
  const height=mix(this.eye.y,mix(a[4],b[4],pan),weight)+.49*Math.sin(pan*Math.PI)
  this.local.set(a[0],a[1],a[2]).lerp(this.point.set(b[0],b[1],b[2]),pan)
  this.aim.lerp(this.local,weight)
  this.frame(car,ideal,look,angle,radius,height)
  const wide=clamp((1.16-camera.aspect)/.7,0,1)
  camera.fov=mix(camera.fov,36+wide*29+10*Math.sin(pan*Math.PI),weight)
  this.highlight=pan<.5?ids[0]:ids[1]??ids[0]
  this.alpha=ease(t,.15,.26)*(1-ease(t,.74,.85))*(ids.length===1?1:ease(Math.abs(pan-.5),.05,.36))
 }
 hide(){if(this.label)this.label.hidden=true;this.highlight=-1}
 mark(camera:T.PerspectiveCamera,car:Car){
  const i=this.highlight
  if(i<0||this.alpha<.02||typeof document==='undefined'){this.hide();return}
  const [x,y,z]=shots[i]
  const p=this.point.set(x,y,z).applyQuaternion(car.q).add(car.p).project(camera)
  if(Math.abs(p.x)>.88||Math.abs(p.y)>.76){this.hide();return}
  if(!this.label){
   const tag=this.label=document.createElement('div')
   tag.style.cssText='position:fixed;pointer-events:none;z-index:3;transform:translate(-50%,-100%);text-align:center;white-space:nowrap;color:#8affd3;font:italic 800 clamp(12px,1.25vw,21px) Barlow,sans-serif;text-transform:uppercase'
   const name=document.createElement('span')
   name.style.cssText='display:block;background:#071e30ed;border-bottom:3px solid #75e9bb;padding:.34em .69em'
   const line=document.createElement('div')
   line.style.cssText='width:2px;height:7vh;margin:auto;background:#75e9bb;box-shadow:0 0 4px #072233'
   const dot=document.createElement('div')
   dot.style.cssText='width:.68em;height:.68em;border:2px solid white;border-radius:100%;margin:auto;background:#26d5aa;box-shadow:0 0 0 4px #08223066'
   tag.append(name,line,dot);document.body.append(tag)
  }
  const tag=this.label
  tag.hidden=false
  const title='✓ '+panelNames[i]+' repaired'
  if(tag.firstElementChild!.textContent!==title)tag.firstElementChild!.textContent=title
  tag.style.opacity=String(this.alpha)
  tag.style.left=(50+50*p.x)+'%';tag.style.top=(50-50*p.y)+'%'
 }
}
