import type {Actions,Quat,Surface,V,Wheel} from '../contracts'
import { HZ } from '../contracts'
import {vec,sub,dot,norm,rotate,invert,clamp} from './math'
import {profile} from './profile'
import type {Rail} from './rail'

const tune=profile.rally
const sat=(x:number)=>Math.min(1,Math.max(x,0))

/** Descent homologation. Positive slip means the nose is to the right of
 * the velocity heading. This controller changes the tire envelopes under
 * the current measured wheel loads, never the pose or velocity. */
export class Rally {
  slip=0
  active=false
  chain=0
  charge=0
  pulse=0
  cooldown=0
  settled=0
  sign=0
  arc=0
  start=vec()
  lastExit?:V
  outside=0
  preload=0
  held=0
  memory=0
  flick=0
  flickStrength=0
  flickLock=0
  rearLock=0
  catch=0
  get boost(){return this.pulse/tune.boostTicks}
  read(){
    const {slip,active,chain,charge,boost,cooldown}=this
    return {slip,active,chain,charge,boost,cooldown}
  }

  // Sample the previous suspension loads once, including the rear axle.
  // A loaded outside pair followed by a reversal unloads the rear as
  // the chassis rocks across. Quick input noise with no preload does not.
  prepare(a:Actions,rails:Rail[],speed:number){
    const loads=rails.map(r=>r.wheel.load)
    const total=loads.reduce((s,v)=>s+v,0)
    this.outside=(loads[0]+loads[2]-loads[1]-loads[3])/Math.max(total,1)
    if(this.memory>0)this.memory--
    if(this.flickLock>0)this.flickLock--
    if(this.flick>0)this.flick--
    this.rearLock=sat(this.rearLock+(a.handbrake?1/18:-1/58))
    const ready=total>7000&&speed>10&&Math.abs(this.slip)<11&&!this.flickLock
    if(ready&&this.memory&&this.preload*a.steer<0&&Math.abs(a.steer)>.55){
      this.flick=tune.flickTicks
      const meanGrip=rails.reduce((sum,r)=>sum+tune.surfaces[r.wheel.surface??'asphalt'].grip,0)/4
      this.flickStrength=sat(Math.abs(this.preload)*1.8*tune.surfaces.asphalt.grip/meanGrip)
      this.flickLock=110
      this.preload=this.memory=this.held=0
    }else if(ready&&Math.abs(a.steer)>.48&&a.steer*this.outside>.09){
      if(this.preload*a.steer<=0)this.held=0
      this.preload=this.outside
      if(++this.held>=7)this.memory=22
    }else if(!this.memory){
      this.held=this.preload=0
    }
    const catching=sat(-a.steer*Math.sign(this.slip)*1.55)*sat((Math.abs(this.slip)-5)/9)
    this.catch+=clamp(catching-this.catch,.085)
    return Math.min(.58,.58*(1+.54*this.catch)/(1+.0054*speed*speed))
  }

  // Friction circle with a load-sensitive coefficient. Weight transfer
  // enters through the actual spring load, not a wheel-independent scalar.
  forces(wheel:Wheel,surface:Surface,rear:boolean,a:Actions,long:number,lateral:number,brake:boolean,lock:boolean){
    const material=tune.surfaces[surface]
    const transfer=clamp(wheel.load/3065-1,1.45)
    const flick=this.flickStrength*Math.sin(Math.PI*sat(this.flick/(tune.flickTicks-15)))
    const drift=sat((Math.abs(this.slip)-6)/14)
    const release=Math.max(.66*flick,.44*this.rearLock)*(1-.65*this.catch)
    const rearGrip=1+.04*drift+.12*this.catch-release
    const frontGrip=1-.092*drift
    const force=wheel.load*material.grip*(1-.105*transfer)*(rear?rearGrip:frontGrip)
    const grip=lock?force*.65:force
    const forwardSpeed=Math.abs(long)
    const slipScale=(.96+.066*forwardSpeed)*material.relaxation
    const slide=rear?1+.35*flick-.14*this.catch:1
    const side=-grip*Math.tanh(lateral/(slipScale*slide))
    // Accelerator keeps its share of the traction envelope at the rear.
    // Countersteer gives priority back to rear lateral grip to catch a slide.
    const demand=(rear?3740:2760)*a.throttle*(1-(rear?.24:0)*this.catch)
    const drag=clamp(long*160,(a.throttle?35:115)+material.drag)
    let thrust=lock||brake?-clamp(long*19500,(lock||long<-.4?1:a.brake)*4350):demand-drag
    if(!rear&&!brake)thrust=clamp(thrust,Math.sqrt(Math.max(0,grip*grip-.83*side*side)))
    return {grip,side,longitudinal:thrust}
  }

  private resetChain(){
    this.active=false
    this.chain=this.charge=this.settled=this.sign=this.arc=0
  }
  finish(a:Actions,p:V,q:Quat,v:V,omega:V,rails:Rail[],hit:boolean){
    if(this.cooldown>0)this.cooldown--
    if(this.pulse>0)this.pulse--
    const local=rotate(invert(q),v)
    const speed=norm(v)
    const up=rotate(q,vec(0,1))
    const support=rails.reduce((s,r)=>s+Number(r.wheel.contact),0)
    this.slip=speed>.8?Math.atan2(-local.x,-local.z)*180/Math.PI:0
    const angle=Math.abs(this.slip)
    const yaw=-dot(omega,up)
    if(this.active)this.arc+=yaw*this.sign/HZ
    if(hit||angle>55||support<2||up.y<.7||speed<8||-local.z<6){
      this.resetChain()
      this.pulse=0
      return
    }
    if(a.handbrake||a.brake>.12)this.pulse=0
    if(angle>=tune.enter&&speed>=10){
      const dir=Math.sign(this.slip)
      if(this.sign!==dir){
        this.resetChain()
        if(Math.abs(yaw)<.21||yaw*dir<=0)return
        this.sign=dir
        this.start=p
      }
      this.active=true
      this.settled=0
      this.chain++
      this.charge=this.cooldown||this.arc>Math.PI?0:Math.min(1,this.chain/tune.chargeTicks,norm(sub(p,this.start))/6)
      return
    }
    if(!this.active)return
    if(angle>tune.exit){this.settled=0;return}
    if(++this.settled<tune.settleTicks)return
    if(this.charge>=1&&this.arc>.06&&this.arc<=Math.PI&&support>=3&&!a.handbrake&&a.brake<.1&&
       a.steer*this.sign<.55&&Math.abs(yaw)<1.2&&
       !this.cooldown&&(!this.lastExit||norm(sub(p,this.lastExit))>25)){
      this.pulse=tune.boostTicks
      this.cooldown=3*HZ
      this.lastExit=p
    }
    this.resetChain()
  }
}
