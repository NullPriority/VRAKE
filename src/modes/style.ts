import type {Car,Quat,V} from '../contracts'
import {HZ} from '../contracts'
import {distance, height, v} from '../world/streets'

export function award(base:number, remaining:number, duration:number, stunts:number, property:number) {
  const bonus=Math.floor(base*Math.max(0,Math.min(remaining,duration))/(2*duration))
  const tips=Math.min(Math.floor(3*base/4),stunts+Math.min(Math.floor(base/4),property))
  return {base,tips,bonus,pending:base+tips+bonus}
}
export function stance(c:Car) {
  return !c.airborne&&!c.roof&&1-2*(c.q.x*c.q.x+c.q.z*c.q.z)>=.65&&
    c.wheels.filter(w=>w.contact&&!w.failed).length>=2
}
export const forward = (q:Quat)=>v(-2*(q.x*q.z+q.y*q.w),2*(q.x*q.w-q.y*q.z),2*(q.x*q.x+q.y*q.y)-1)
const horizontal=(c:Car)=>Math.hypot(c.v.x,c.v.z)
const region=(p:V)=>(p.x<41?'wharf':p.x>123?'cinema':'spillway')+(p.z<-71?'-lower':'-upper')
const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z
const safeUnit=(p:V)=>{const d=Math.hypot(p.x,p.y,p.z)||1;return v(p.x/d,p.y/d,p.z/d)}
export function rotation(a:Quat,b:Quat) {
  // Relative rotation b * inverse(a); choose shortest arc, never unwrap Euler angles.
  const sign=dot(a,b)+a.w*b.w<0?-1:1
  const ax=sign*(b.x*a.w-b.w*a.x-b.y*a.z+b.z*a.y)
  const ay=sign*(b.y*a.w-b.w*a.y-b.z*a.x+b.x*a.z)
  const az=sign*(b.z*a.w-b.w*a.z-b.x*a.y+b.y*a.x)
  const axis=v(ax,ay,az), size=Math.hypot(ax,ay,az)
  if(!size)return {spin:0,roll:0}
  const k=2*Math.atan2(size,Math.abs(dot(a,b)+a.w*b.w))/size
  const w=a.w+sign*b.w,x=a.x+sign*b.x,y=a.y+sign*b.y,z=a.z+sign*b.z
  const m=Math.hypot(x,y,z,w)
  const f=forward({x:x/m,y:y/m,z:z/m,w:w/m})
  return {spin:k*ay,roll:k*dot(axis,f)}
}
type Kind='air'|'rotation'|'drift'|'property'
export type Credit={kind:Kind;source:string;points:number;raw:number;factor:number}
type Move={zone:string; p:V; count:number; settling:number}
type Flight=Move&{spin:number;roll:number}
type Drift=Move&{mm:number}
const start=(p:V):Move=>({p,zone:region(p),count:0,settling:0})

export class Style {
  stunts=0
  property=0
  last=new Map<Kind,number>()
  paid=new Set<string>()
  air?:Flight
  drift?:Drift
  previous?:Car
  lastGround?:{car:Car;tick:number}
  update(tick:number,c:Car,heavy:boolean,broken:string[]):Credit[]{
    const credits:Credit[]=[]
    const credit=(kind:Kind,source:string,raw:number)=>{
      const key=kind+'/'+source
      if(this.paid.has(key)||raw<=0)return
      this.paid.add(key)
      this.last.set(kind,tick)
      const factor=10000+2500*(this.last.size-1)
      const points=Math.floor(raw*factor/10000)
      if(kind==='property')this.property+=points
      else this.stunts+=points
      credits.push({kind,source,raw,factor,points})
    }
    for(const [kind,last] of this.last)if(last<=tick-4*HZ)this.last.delete(kind)
    const prev=this.previous
    if(heavy){
      this.air=this.drift=undefined
      this.lastGround=undefined
      this.last.clear()
    }else if(prev){
      if(stance(prev))this.lastGround={car:prev,tick:tick-1}
      const launch=this.lastGround
      // The authoritative classifier intentionally waits a second unsupported
      // tick before liftoff. Its immediately preceding sample need not be planted.
      if(c.airborne&&!prev.airborne&&!c.roof&&launch&&tick-launch.tick<=2&&horizontal(launch.car)>=6){
        this.air={...start(launch.car.p),spin:0,roll:0}
        this.lastGround=undefined
      }
      const a=this.air
      if(a){
        if(c.airborne&&!c.roof&&!a.settling){
          a.count++
          const r=rotation(prev.q,c.q)
          a.spin+=r.spin;a.roll+=r.roll
        }else if(!stance(c)||a.count< HZ/4||(!a.settling&&distance(a.p,c.p)<5)){
          this.air=undefined
        }else if(++a.settling>=HZ/4){
          credit('air',a.zone,Math.floor(120*Math.min(a.count,2*HZ)/HZ))
          const turns=Math.floor((Math.max(Math.abs(a.spin),Math.abs(a.roll))+1e-8)/(2*Math.PI))
          credit('rotation',a.zone,180*Math.min(2,turns))
          this.air=undefined
        }
      }
      const d=this.drift
      // Project onto the current graded support patch. Taxi terraces have no banking.
      const n=safeUnit(v(0,1,height(c.p.z-.5)-height(c.p.z+.5)))
      const plane=(vec:V)=>{const k=dot(n,vec);return safeUnit(v(vec.x-k*n.x,vec.y-k*n.y,vec.z-k*n.z))}
      const cos=dot(plane(forward(c.q)),plane(c.v))
      if(!stance(c)||c.speed<4||cos<.5)this.drift=undefined
      else if(cos<=Math.cos(Math.PI/12)){
        if(c.speed<8||d?.settling)this.drift=undefined
        else {
          const next=this.drift??{...start(prev.p),mm:0}
          next.count++
          next.mm+=Math.round(distance(prev.p,c.p)*1000)
          this.drift=next
        }
      }else if(d){
        if(d.count<HZ/2)this.drift=undefined
        else if(++d.settling>=HZ/4){
          if(distance(c.p,d.p)>=6)credit('drift',d.zone,Math.floor(12*Math.min(d.mm,25000)/1000))
          this.drift=undefined
        }
      }
    }
    this.previous=c
    for(const id of broken)credit('property',id,id.startsWith('sign')?45:35)
    return credits
  }
}
