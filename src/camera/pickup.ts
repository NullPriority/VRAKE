import * as T from 'three/webgpu'
import type {Car,Service} from '../contracts'

const {smoothstep:ease,lerp:mix}=T.MathUtils
export const driverCut=.258
const v=()=>new T.Vector3()
export const reducedPickup=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches

/** Clockwise is seen from above with the taxi nose at the top (-Z).
 * Keep the actual chase endpoints live for the entire shot. */
export class Pickup{
 private eye=v()
 private aim=v()
 private inv=new T.Quaternion()
 private local=v()
 private waypoint=v()
 private passenger(car:Car,s:Service,t:number){
  const path=s.path
  const u=Math.min(t/.4,1),a=.123
  const travel=u<a?.5*u*u/a/(1-a):u>1-a?1-.5*(1-u)**2/a/(1-a):(u-a*.5)/(1-a)
  const at=this.local,waypoint=this.waypoint
  let distance=0
  for(let i=1;i<path.length;i++)distance+=waypoint.copy(path[i]).distanceTo(path[i-1])
  distance*=travel
  for(let i=1;i<path.length;i++){
   const len=at.copy(path[i-1]).distanceTo(path[i])
   if(distance<=len||i===path.length-1){
    at.lerp(path[i],Math.min(1,distance/Math.max(.001,len)))
    break
   }
   distance-=len
  }
  at.sub(car.p).applyQuaternion(this.inv)
  at.lerp(waypoint.set(s.side*1.31,0,.973),ease(u,.78,1))
  return at
 }
 apply(car:Car,s:Service,t:number,ideal:T.Vector3,look:T.Vector3,camera:T.PerspectiveCamera){
  if(t>=.983)return
  const {eye,aim,inv}=this,side=s.side
  const mobile=T.MathUtils.clamp((1.08-camera.aspect)/.62,0,1)
  inv.copy(car.q).invert()
  const world=(p:T.Vector3)=>p.applyQuaternion(car.q).add(car.p)
  if(t<driverCut){
   const u=ease(t,-.07,driverCut+.044)
   eye.set(mix(-.64,-.10,u),1.3-.04*u,-1.49+.27*u)
   aim.set(-.34+side*.065,1.151,-.10)
   ideal.copy(world(eye));look.copy(world(aim))
   camera.fov=30-2*u+mobile*27
   return
  }
  const focus=this.passenger(car,s,t)
  const transfer=ease(t,.37,.745)
  aim.set(focus.x,1.39-.25*ease(t,.34,.465),focus.z).lerp(this.waypoint.set(side*.43,.94,.72),transfer)
  // An editorial cut to the walking passenger, then a continuous arc
  // around the opening door. A left curb needs a longer arc via the nose.
  const turn=ease(t,.263,.545),leave=ease(t,.533,.982)
  const a=side>0?mix(-1.17,1.98,turn):mix(-4.23,-1.95,turn)
  const angle=mix(a,Math.PI,leave)
  const range=2.09+.97*turn+mobile*(.54+.7*turn)+leave*2.4
  eye.copy(aim).add(this.local.set(Math.sin(angle)*range,.34+.56*leave,-Math.cos(angle)*range))
  if(t<.4)eye.x=side*Math.max(1.33,side*eye.x)
  eye.y+=Math.sin(leave*Math.PI)*(side<0?1.85:.84)
  const back=ease(t,side>0?.626:.80,.982)
  ideal.lerp(world(eye),1-back)
  look.lerp(world(aim),1-back)
  camera.fov=mix(31+12*turn+mobile*14+leave*7,camera.fov,back)
 }
}
