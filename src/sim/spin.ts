import type {Actions,Car,Quat} from '../contracts'
import {clamp,dot,invert,rotate,scale,vec} from './math'
import type {Simulation} from './index'
import {dt} from './profile'

const angle=(q:Quat)=>Math.atan2(-2*(q.x*q.z+q.y*q.w),1-2*(q.x*q.x+q.y*q.y))
const deg=180/Math.PI
type Spin=NonNullable<Car['spinStop']>

/**
 * The driver starts with a supported, forward-running approach. Only
 * sustained rear lock and real yaw open the arcade torque envelope.
 * Releasing early leaves the velocity and spin alone, so an ordinary
 * handbrake turn can become a slide or J-turn. The final brake requires
 * a release in the indicated window. No path or destination lookup.
 */
export class SpinStop{
 phase?:Spin['phase']
 degrees=0
 private last=0
 private sign=0
 private entry=0
 private start=0
 private held=false
 private end=0

 read():Spin|undefined{
  return this.phase&&{phase:this.phase,degrees:this.degrees,entry:this.entry,tick:this.end}
 }
 prepare(sim:Simulation,a:Actions,speed:number){
  const rising=a.handbrake&&!this.held
  this.held=a.handbrake
  if(this.phase==='stopped'){
   if(sim.tick-this.end>=30||a.throttle>.1)this.phase=undefined
   return
  }
  if(!this.phase&&!rising)return
  const q=sim.cell.rotation()
  if(sim.rails.some(r=>r.wheel.failed)||sim.rails.filter(r=>r.wheel.contact).length<3||
    sim.reverse||sim.hull||sim.roof||sim.wreck||a.throttle>.1||a.recover||sim.impacts.some(i=>i.direct&&!i.breakaway&&i.speed>3)){
   this.phase=undefined
   return
  }
  if(!this.phase){
   if(speed<18||Math.abs(a.steer)<.8||rotate(invert(q),sim.cell.linvel()).z>-.93*speed)return
   this.phase='turn'
   this.sign=Math.sign(a.steer)
   this.entry=speed
   this.degrees=0;this.start=sim.tick;this.end=0
   this.last=angle(q)
  }
  if(sim.tick-this.start>390){this.phase=undefined;return}
  if(this.phase==='turn'&&(!a.handbrake||a.steer*this.sign<.45)){
   this.phase=undefined
   return
  }
  if(this.phase==='release'&&!a.handbrake)this.phase='catch'
  if(this.phase==='catch'&&a.handbrake)this.phase=undefined
 }

 drive(sim:Simulation){
  if(!this.phase||this.phase==='stopped'||this.degrees<38||sim.tick-this.start<50)return
  const cell=sim.cell,q=cell.rotation(),v=cell.linvel()
  const axis=rotate(q,vec(0,1,0))
  const yaw=-this.sign*dot(cell.angvel(),axis)
  const catching=this.phase==='catch'
  const request=catching?clamp((360-this.degrees)/deg*8.8,7.25):7.25
  const torque=clamp((request-yaw)*43600,49000)
  cell.applyTorqueImpulse(scale(axis,-this.sign*torque*dt),true)
  if(!catching)return
  const speed=Math.hypot(v.x,v.z)
  // Arcade tire bite only after a timed release, bounded to avoid a
  // reversal on the last substep. No direct velocity or yaw writes.
  const drag=Math.min(24,11*speed)
  const delta=scale(vec(v.x,0,v.z),-dt*drag/Math.max(speed,.01))
  for(const body of [cell,...sim.rails.map(r=>r.body)])body.applyImpulse(scale(delta,body.mass()),true)
 }

 finish(sim:Simulation){
  if(!this.phase||this.phase==='stopped')return
  const next=angle(sim.cell.rotation()),diff=next-this.last
  this.degrees+=this.sign*deg*Math.atan2(Math.sin(diff),Math.cos(diff))
  this.last=next
  if(this.phase==='turn'&&sim.tick+1-this.start>=65&&this.degrees>=230)this.phase='release'
  if(this.phase==='release'&&this.degrees>321)this.phase=undefined
  if(this.phase==='catch'){
   if(sim.impacts.some(i=>i.direct&&!i.breakaway&&i.speed>3)||sim.hull||sim.roof||sim.wreck||
      sim.rails.filter(r=>r.wheel.contact).length<3){this.phase=undefined;return}
   const v=sim.cell.linvel()
   if(Math.abs(this.degrees-360)<9&&Math.hypot(v.x,v.z)<.65&&Math.abs(sim.cell.angvel().y)<.45){
    this.phase='stopped';this.end=sim.tick+1
   }
  }
 }
}
