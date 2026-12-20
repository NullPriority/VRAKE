import type {RouteOption, Snapshot} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {endlessPilot} from './pilot'

/** Aim outside the U-turns where the two traffic lanes meet. Only the
 * pilot's guide is offset. Rules, destinations and traffic use the actual
 * track. Keep the jump centreline and both service manoeuvres unchanged. */
export function passingPilot(order:RouteOption['risk'][]){
  const pilot=endlessPilot(order,false)
  let current=-1,lines:RouteOption[]=[],side=0,flight=0
  return (frame:Snapshot)=>{
    const {hud}=frame
    if(hud.stage===undefined||!hud.routes)return pilot(frame)
    if(hud.stage!==current){
      current=hud.stage
      const safe=hud.routes.find(r=>r.risk==='safe')!
      const fast=hud.routes.find(r=>r.risk==='fast')!
      side=Math.sign(safe.via[2].x-fast.via[2].x)
      flight=0
      const ease=(x:number)=>{
        const u=Math.min(1,Math.max(0,x))
        return u*u*(3-2*u)
      }
      lines=hud.routes.map(r=>({...r,via:r.via.map(p=>{
        const s=r.via[0].z-p.z,d=Math.min(s,288-s)
        const offset=r.risk==='safe'?side*3.8*ease((112-d)/46):
          r.risk==='fast'?3.2*ease((112-s)/46)-side*4.6*ease((s-178)/44):0
        return {...p,x:p.x+offset*ease((d-12)/40)}
      })}))
    }
    const a=pilot({...frame,hud:{...hud,routes:lines}})
    if(order[current%order.length]==='stunt'){
      // Yaw into the bend, then follow the same pitch and bank errors
      // displayed in the HUD. Aim 1.5 degrees above the predicted slope
      // and engage CLAMP as the tires touch the receiving pavement.
      if(frame.car.airborne){
        const aim=frame.car.airAim
        const stick=(angle:number,gain:number)=>Math.max(-1,Math.min(1,Math.abs(angle)<.45?0:angle*gain))
        if(aim){
          a.roll=stick(aim.bank,.018)
          a.pitch=stick(aim.pitch+1.5,.027)
        }
        a.steer=flight<18?side*.64:0
        flight++
      }else if(flight&&frame.car.tools.clamp)a.clamp=true
    }
    return decode(encode(a))
  }
}
