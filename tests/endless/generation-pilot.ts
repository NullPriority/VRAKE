import type {RouteOption,Snapshot} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {endlessPilot} from './pilot'

/** Leave a car width to slide toward the outside of the banked yellow
 * landing. Only the pilot's steering targets move. The road, HUD seen by
 * the rules and traffic paths are identical to a player-driven shift. */
export function roadPilot(order:RouteOption['risk'][]){
  let current=-1,routes:RouteOption[]=[]
  const pilot=endlessPilot(order,false)
  return (frame:Snapshot)=>{
    const {hud}=frame
    if(!hud.routes||hud.stage===undefined)return pilot(frame)
    if(hud.stage!==current){
      current=hud.stage
      routes=hud.routes.map(r=>{
        if(r.risk!=='stunt')return r
        const outside=Math.sign(r.destination!.x-r.via[0].x)
        return {...r,via:r.via.map(p=>{
          const s=r.via[0].z-p.z
          const u=Math.max(0,Math.min(1,(s-120)/60,(268-s)/40))
          return {...p,x:p.x-3.25*outside*u*u*(3-2*u)}
        })}
      })
    }
    const input=pilot({...frame,hud:{...hud,routes}})
    const station=routes[0].via[0].z-frame.car.p.z
    if(order[current%order.length]==='stunt'&&station>265&&station<300&&frame.car.speed>16){
      input.throttle=0
      input.brake=Math.max(input.brake,Math.min(1,(frame.car.speed-16)*.42))
    }
    return decode(encode(input))
  }
}
