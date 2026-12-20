import R from '@dimforge/rapier3d-deterministic-compat'
import type {Actions,Car,Quat,V} from '../contracts'
import {dot,rotate,invert,unit,vec,norm,sub,scale} from './math'
import {group,type Rail} from './rail'
import {profile} from './profile'

const degrees=180/Math.PI
const up=vec(0,1,0)
const tune=profile.course
const tangent=(x:V,n:V)=>sub(x,scale(n,dot(x,n)))
const slope=(s:V,q:Quat)=>{
 const local=rotate(invert(q),s)
 return {pitch:Math.asin(Math.max(-1,Math.min(1,local.z)))*degrees,bank:Math.atan2(local.x,local.y)*degrees}
}
/** Predict a support plane for feedback only. Solve a quadratic flight
 * estimate against the local deck height and refine for banked slopes.
 * Drag approximation affects the reticle only, never the trajectory. */
export const flushAngle=(angle:number)=>angle<=profile.precision.flushDegrees+1e-8
export class Flight {
 free=0
 first=-1
 planted=0
 angle=0
 worst=0
 landing?:Car['landing']
 airAim?:Car['airAim']
 normal?:V
 prediction=up
 lastClean=-1000
 charge=1
 turfTime=0
 skim=0
 surge=0
 scrub=0
 rollHeld=0
 rollDirection=0
 launchRoll=0
 launchPitch=0
 pitchHeld=0
 yawHeld=0
 flip=false
 yawControl=false
 aligned=false
 interrupted=false
 flowBoost?:Car['flowBoost']

 // The first third of a second of full pitch is still fine adjustment.
 // A longer press opens up the torque range. Neutral damps a driver-
 // initiated spin, while strong launch momentum needs active opposition.
 controls(a:Actions,airborne:boolean){
   if(!airborne){
     this.rollHeld=this.rollDirection=this.launchRoll=this.launchPitch=0
     this.pitchHeld=this.yawHeld=0
     this.flip=this.yawControl=false
     return
   }
   const direction=Math.sign(a.roll)
   this.rollHeld=Math.abs(a.roll)>.78?(direction===this.rollDirection?this.rollHeld+1:1):0
   this.rollDirection=direction
   this.pitchHeld=Math.abs(a.pitch)>.78?this.pitchHeld+1:0
   this.yawHeld=a.steer?this.yawHeld+1:0
   if(this.pitchHeld>36)this.flip=true
   if(a.steer)this.yawControl=true
 }
 get yawRate(){return .85+(tune.yawRate-.85)*Math.min(1,Math.max(0,(this.yawHeld-14)/36))}

 finish(a:Actions,tick:number,kick:number,drift:number,speed:number,road:boolean,plateau=false,perfect=false){
   this.flowBoost=undefined
   if(this.surge>0)this.surge--
   if(this.scrub>0)this.scrub--
   if(this.landing?.tick===tick){
     if(this.landing.grade==='Clean'&&road&&speed>8){
       this.surge=tune.landingTicks
       this.charge+=plateau&&flushAngle(this.landing.angle)?1:tune.skillCredit
     }else if(this.landing.grade!=='Clean'){
       this.scrub=tune.dragTicks
     }
   }
   if(drift===1&&road)this.charge+=plateau&&perfect?1:tune.skillCredit
   if(!kick&&road&&speed>9&&!a.handbrake)this.charge+=1/tune.rechargeTicks
   this.charge=Math.min(1,this.charge)
   // A brief unloading of the springs can interrupt traction, but the
   // same pulse continues to expire. A new jump or braking ends it.
   if(this.free>12||a.handbrake||a.brake>=.1)this.surge=0
   if(kick)this.flowBoost={kind:'boost',strength:kick/profile.tools.kick}
   else if(this.surge)this.flowBoost={kind:'landing',strength:this.surge/tune.landingTicks}
   else if(drift&&a.throttle&&road)this.flowBoost={kind:'drift',strength:drift*a.throttle}
 }
 private predict(w:R.World,p:V,vel:V){
  let t=Math.max(.12,Math.min(3.4,.35+vel.y*.15))
  let n=up
  for(let pass=0;pass<3;pass++){
   const drag=t/(1+.054*t)
   const start=vec(p.x+vel.x*drag,p.y+6,p.z+vel.z*drag)
   const h=w.castRayAndGetNormal(new R.Ray(start,vec(0,-1,0)),120,false,R.QueryFilterFlags.ONLY_FIXED|R.QueryFilterFlags.EXCLUDE_SENSORS,group)
   if(!h||h.normal.y<.38)break
   n={...h.normal}
   const drop=Math.max(-4,h.timeOfImpact-6)
   t=Math.max(.06,Math.min(4.2,(vel.y+Math.sqrt(Math.max(0,vel.y*vel.y+19.62*drop)))/9.81))
  }
  this.prediction=n
 }
 update(w:R.World,p:V,q:Quat,v:V,rails:Rail[],airborne:boolean,shell:boolean,tick:number,speed:number,course=false,plateau=false){
  if(airborne){
   this.first=-1;this.planted=0
   this.free++
   if(this.free%6===1)this.predict(w,p,v)
   this.airAim=slope(this.prediction,q)
   return
  }
  this.airAim=undefined
  // A suspension rebound is part of the same landing, so it cannot
  // upgrade a missed landing or grant another pulse on the next touch.
  if(this.free>=36&&(!course||!this.landing||tick-this.free-this.landing.tick>=24)){
   this.first=tick;this.worst=speed;this.planted=0
   const n=unit(this.normal??this.prediction)
   this.angle=degrees*Math.acos(Math.max(-1,Math.min(1,dot(rotate(q,up),n))))
   if(course){
     // Compare heading to actual travel in the receiver plane. A steep
     // approach can still align with a bank, a sideways skid cannot.
     const heading=unit(tangent(rotate(q,vec(0,0,-1)),n)),travel=tangent(v,n)
     this.aligned=!!this.normal&&norm(travel)>8&&dot(heading,unit(travel))>Math.cos(14/degrees)
   }
  }
  this.free=0
  if(this.first<0){this.interrupted=false;return}
  this.worst=Math.max(this.worst,speed)
  const load=rails.filter(r=>r.wheel.contact).length
  const stable=load>=3&&!shell
  this.planted=stable?this.planted+1:0
  if(this.planted>=6||tick-this.first>=16||shell){
   const safeImpact=plateau&&flushAngle(this.angle)?profile.precision.flushImpact:14
   const grade=!this.interrupted&&this.planted>=6&&this.angle<=8&&this.worst<=safeImpact&&(!course||this.aligned)?'Clean':stable&&this.angle<=23?'Rough':'Hard'
   this.landing={tick,angle:this.angle,grade}
   if(grade==='Clean')this.lastClean=tick
   this.first=-1
  }
 }
}
