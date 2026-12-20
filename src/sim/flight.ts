import R from '@dimforge/rapier3d-deterministic-compat'
import type {Car,Quat,V} from '../contracts'
import {dot,rotate,invert,unit,vec} from './math'
import {group,type Rail} from './rail'

const degrees=180/Math.PI
const up=vec(0,1,0)
const slope=(s:V,q:Quat)=>{
 const local=rotate(invert(q),s)
 return {pitch:Math.asin(Math.max(-1,Math.min(1,local.z)))*degrees,bank:Math.atan2(local.x,local.y)*degrees}
}
/** Predict a support plane for feedback only. Solve a quadratic flight
 * estimate against the local deck height and refine for banked slopes.
 * Drag approximation affects the reticle only, never the trajectory. */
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
 update(w:R.World,p:V,q:Quat,v:V,rails:Rail[],airborne:boolean,shell:boolean,tick:number,speed:number){
  if(airborne){
   this.first=-1;this.planted=0
   this.free++
   if(this.free%6===1)this.predict(w,p,v)
   this.airAim=slope(this.prediction,q)
   return
  }
  this.airAim=undefined
  if(this.free>=36){
   this.first=tick;this.worst=speed;this.planted=0
   const n=unit(this.normal??this.prediction)
   this.angle=degrees*Math.acos(Math.max(-1,Math.min(1,dot(rotate(q,up),n))))
  }
  this.free=0
  if(this.first<0)return
  this.worst=Math.max(this.worst,speed)
  const load=rails.filter(r=>r.wheel.contact).length
  const stable=load>=3&&!shell
  this.planted=stable?this.planted+1:0
  if(this.planted>=6||tick-this.first>=16||shell){
   const grade=this.planted>=6&&this.angle<=8&&this.worst<=14?'Clean':stable&&this.angle<=23?'Rough':'Hard'
   this.landing={tick,angle:this.angle,grade}
   if(grade==='Clean')this.lastClean=tick
   this.first=-1
  }
 }
}
