import type {Actions,Surface} from '../contracts'
import {clamp} from './math'

type TireForce={grip:number;side:number;longitudinal:number}
function rising(x:number,low:number,high:number){
 const u=Math.min(1,Math.max(0,(x-low)/(high-low)))
 return u*u*(3-2*u)
}

/** Rear tires under power spend more of their contact budget driving.
 * Ease off and the lateral part of the same friction ellipse returns.
 * Only redistribute a tire's existing request; never turn the chassis by fiat. */
export function powerOversteer(t:TireForce,long:number,throttle:number,steer:number,angle:number,brake:number){
 if(long<=5||throttle<=.12||brake>=.12||t.longitudinal<=0||t.grip<=0)return
 const slip=Math.abs(angle)
 const load=Math.max(rising(Math.abs(steer),.12,.63),rising(slip,4,14))
 const counter=rising(-steer*Math.sign(angle),0,.52)
 const effort=rising(throttle,.12,.96)*rising(long,5,13)*load*
   (1-.90*counter)*(1-.78*rising(slip,15,37))*(1-rising(brake,.01,.12))
 const drive=Math.min(1,t.longitudinal/t.grip)
 const reserve=Math.sqrt(Math.max(.16,1-drive*drive))
 // Fade out 15% of the power-induced grip loss at incipient breakaway.
 const breakaway=1-.15*rising(slip,2,5)
 t.side*=1-breakaway*effort*(1-reserve)
 // Feeding in partial throttle while unwinding trades drive for lateral
 // bite sooner than flooring it. The combined tire force remains capped.
 const unwind=1-rising(steer*Math.sign(angle),.02,.48)
 const relief=rising(slip,14+10*rising(throttle,.65,1),36)*unwind*rising(long,5,10)
 t.longitudinal*=1-.55*relief
 t.side*=1+.47*relief
}

type Pedals=Pick<Actions,'throttle'|'brake'>

// A locked contact slides along its full ground-relative velocity, even
// when the car is sideways. Both axes share one kinetic friction budget.
// The low-speed slope lets the suspension settle at a service stop.
export function lockedTire(grip:number,long:number,lateral:number){
  const k=Math.min(19500,grip/Math.max(1e-6,Math.sqrt(long*long+lateral*lateral)))
  return {grip,side:-k*lateral,longitudinal:-k*long}
}

/** Yard pedals act directly. Fare uses the smoothed pressure and torque
 * response except for the separately qualified reverse gear. */
export function roadForces(load:number,long:number,lateral:number,rear:boolean,
  rwd:boolean,lock:boolean,reverse:boolean,a:Pedals,response?:Pedals,surface:Surface='asphalt'){
  // Snow holds a shallower slide and takes longer to bite after release.
  // Gravel costs more thrust over distance, but digs in under braking.
  const loose=surface==='dirt',cold=surface==='snow'
  const factor=cold?.71:loose?.846:1
  if(lock)return lockedTire(load*.62*factor,long,lateral)
  const grip=load*(rwd&&rear?1.26:1.21)*factor
  const side=-grip*Math.tanh(lateral/((1.25+.053*Math.abs(long))*(cold?1.34:loose?1.145:1)))
  const split=rwd?(rear?2:0):1
  if(response&&!reverse){
    const {throttle,brake}=response
    const decel=clamp(long*19500,4000*brake)
    const drag=clamp(long*160,115-80*throttle+(cold?74:loose?174:0))
    return {grip,side,longitudinal:(throttle*2410*split-drag)*(1-brake)-decel}
  }
  const brake=!reverse&&a.brake>0||a.throttle>0&&long<-.4
  const drive=split*(reverse?(long>-9?-a.brake*1750:0):a.throttle*2410)
  const longitudinal=brake?-clamp(long*19500,(long<-.4?1:a.brake)*4000)
    :drive-clamp(long*160,drive?35:115)
  return {grip,side,longitudinal}
}
