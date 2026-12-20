import type {Actions,Quat,Surface,V,Wheel} from '../contracts'
import { HZ } from '../contracts'
import {vec,sub,dot,norm,rotate,invert,clamp} from './math'
import {profile} from './profile'
import {lockedTire} from './drive'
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
  flick=0
  flickStrength=0
  rearLock=0
  catch=0
  get boost(){return this.pulse/tune.boostTicks}
  read(){
    const {slip,active,chain,charge,boost,cooldown}=this
    return {slip,active,chain,charge,boost,cooldown}
  }

  // Sample the previous suspension loads once, including the rear axle.
  // Follow the moving center of tire pressure. A change of direction
  // against the loaded chassis exposes rear slip until the body settles.
  prepare(a:Actions,rails:Rail[],speed:number){
    const loads=rails.map(r=>r.wheel.load)
    const total=loads.reduce((s,v)=>s+v,0)
    this.outside=(loads[0]+loads[2]-loads[1]-loads[3])/Math.max(total,1)
    this.rearLock+=((a.handbrake?1:0)-this.rearLock)*(a.handbrake?.135:.045)
    this.preload+=(this.outside-this.preload)*.069
    const catching=sat(-a.steer*Math.sign(this.slip)*1.6)*sat((Math.abs(this.slip)-5)/9)
    this.catch+=(catching-this.catch)*.115
    const reversal=sat(-a.steer*this.preload*4.2)*sat((speed-6)/6)*sat(total/9000)*sat((9-Math.abs(this.slip))/6)
    this.flickStrength+=(reversal-this.flickStrength)*(reversal>this.flickStrength?.23:.037)
    this.flick+=(this.flickStrength-this.flick)*.063
    return Math.min(.58,.58*(1+.37*this.catch)/(1+.0048*speed*speed))
  }

  // Friction circle with a load-sensitive coefficient. Weight transfer
  // enters through the actual spring load, not a wheel-independent scalar.
  forces(wheel:Wheel,surface:Surface,rear:boolean,a:Pick<Actions,'throttle'|'brake'>,long:number,lateral:number,lock:boolean,rwd:boolean){
    const material=tune.surfaces[surface]
    const transfer=clamp(wheel.load/3065-1,1.45)
    const release=Math.max(.475*this.flick,.32*this.rearLock)*(1-.9*this.catch)
    const slip=sat(Math.abs(lateral)/(.36*Math.abs(long)+2))
    const frontGrip=1-.14*slip*slip
    const rearGrip=(rwd?1.07:1.025)+.055*this.catch-release
    const grip=wheel.load*material.grip*(1-.11*transfer)*(rear?rearGrip:frontGrip)
    if(lock)return lockedTire(grip*.63,long,lateral)
    const forwardSpeed=Math.abs(long)
    const slipScale=(.91+.067*forwardSpeed)*material.relaxation
    const slide=rear?1+.23*this.flick:1
    const side=-grip*Math.tanh(lateral/(slipScale*slide))
    // Accelerator keeps its share of the traction envelope at the rear.
    // Countersteer gives priority back to rear lateral grip to catch a slide.
    const demand=(rwd?(rear?5300:0):(rear?3810:2650))*a.throttle
    const drag=clamp(long*160,115-80*a.throttle+material.drag)
    const drive=rear?demand:clamp(demand,Math.sqrt(Math.max(0,grip*grip-.79*side*side)))
    const decel=clamp(long*19500,(rear?3850:4910)*a.brake)
    const thrust=(drive-drag)*(1-a.brake)-decel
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
