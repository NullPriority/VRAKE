import {endlessPilot} from '../endless/pilot'
import type {Snapshot,V} from '../../src/contracts'
import {stage} from '../../src/world/endless'

const point=(x:number,s:number):V=>({x,y:0,z:-s})
export function crossoverPilot(){
 const district=stage(0)
 const blue=district.routes.find(r=>r.risk==='safe')!
 const yellow=district.routes.find(r=>r.risk==='stunt')!
 const road=[
 ...blue.via.filter(p=>p.z> -324),
 point(-127,324),point(-134,334),point(-137.5,342),point(-138,350),point(-133,362),
 point(-122,372.5),point(-98,382.1),point(-68,394),point(-38,405.8),point(-20,413),
 point(38,435),point(54,439),point(68,441),point(80,444),point(89,448),point(95,454),point(99,462),
 ...yellow.via.filter(p=>p.z< -466&&p.z> -531),point(118,534),point(125,548),point(140,562),point(154,577),point(160,596),point(160,680),yellow.destination]
 const transfer={...yellow,risk:'safe' as const,via:road}
 const approach=endlessPilot(['safe'],true)
 const pilot=endlessPilot(['safe','fast'],false)
 const alley=endlessPilot(['fast'],true,{max:40,corner:10,brake:10.4,alley:45,stop:10,look:.85,center:1.4})
 return (frame:Snapshot)=>{
  const {hud:h,car:c}=frame
  if(h.stage!==0||!h.passenger)return alley(frame)
  // Feed the pace planner a line to follow. Only the normalized actions
  // are passed to the unmodified running game.
  const a=pilot({...frame,hud:{...h,routes:[transfer]}})
  const x=c.p.x,s=-c.p.z
  if(s<307)return approach(frame)
  if(s>375&&s<442&&x<33&&!c.airborne){
   a.throttle=Math.min(1,Math.max(0,33-c.speed))
   a.brake=0
   if(x>-72&&x< -50&&c.tools.kick&&c.speed<28)a.kick=true
  }
  if(s>400&&s<457&&x>26){
   // Blend the pedal into the bend so there is no throttle chatter.
   const demand=(18-c.speed)*.6
   a.throttle=Math.min(a.throttle,Math.max(0,demand))
   a.brake=Math.max(a.brake,Math.min(1,Math.max(0,-demand)))
  }
  if(s>=584&&s<670&&!c.airborne){
   const target=21
   a.throttle=Math.min(1,Math.max(0,target-c.speed))
   a.brake=Math.min(1,Math.max(0,c.speed-target))
  }
  return a
 }
}
