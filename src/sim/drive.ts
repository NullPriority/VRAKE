import type {Actions,Surface} from '../contracts'
import {clamp} from './math'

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
