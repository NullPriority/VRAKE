import type {Actions,Car,POSE,Solid,V} from '../contracts'
import {HZ} from '../contracts'
import {distance, direction, location, mix, orient, point, type Streets} from '../world/streets'
import {forward,stance} from './style'

type Anchor={p:V;h:number;street:string}
type Stuck={id:string;pose:V;start:number;d:V}

// Pre-step state machine. Its result only changes driving inputs and requests a
// rigid transform. Physics owns damaged topology and the actual relocation.
export class Recovery {
  anchor?:Anchor
  stuck?:Stuck
  serviceUntil=-1
  hold=0
  qualified=false
  blocked=false
  get progress(){return this.hold/HZ}
  private clear(){this.stuck=undefined;this.hold=0;this.qualified=false}
  private place(t:Streets,c:Car,traffic:Solid[]):POSE|undefined{
    const a=this.anchor
    if(!a)return
    const dx=c.p.x-a.p.x,dz=c.p.z-a.p.z
    const behind=Math.min(0,dx*Math.sin(a.h)-dz*Math.cos(a.h))
    for(let b=0;b<=12;b+=2){
      const p=point(a.p,a.h,0,behind-b)
      const l=location(t,p)
      const y=mix(l.l.a,l.l.b,l.along/l.l.length).y
      if(l.l.id!==a.street||Math.abs(c.p.y-y)>4||Math.abs(l.across)>l.l.width/2-2.8||
        distance(c.p,p)>12||distance(a.p,p)>12)continue
      p.y=y+.2
      const blocked=[...t.solids,...traffic].some(s=>{
        if(s.kind==='traffic'&&!traffic.includes(s)||s.kind==='road'&&!s.id.startsWith('leap')||c.broken.includes(s.id))return false
        const h=-2*Math.atan2(s.q.y,s.q.w)
        const x=p.x-s.p.x,z=p.z-s.p.z
        return Math.abs(x*Math.cos(h)+z*Math.sin(h))<s.size.x/2+2.65&&
          Math.abs(x*Math.sin(h)-z*Math.cos(h))<s.size.z/2+2.65
      })
      if(!blocked)return {p,q:orient(a.h,Math.atan(Math.tan(l.l.grade)*Math.cos(a.h-l.l.h)))}
    }
  }
  before(t:Streets,c:Car,a:Actions,tick:number,traffic:Solid[]){
    this.blocked=false
    if(this.serviceUntil>=tick){
      this.blocked=true
      if(this.serviceUntil===tick){
        this.clear()
        return {neutral:false,recover:this.place(t,c,traffic),complete:true}
      }
      return {neutral:true}
    }
    if(stance(c)&&!c.blocked){
      const l=location(t,c.p)
      this.anchor={p:{...c.p},h:c.speed>1?direction({x:0,y:0,z:0},c.v):direction({x:0,y:0,z:0},forward(c.q)),street:l.l.id}
    }
    const id=!stance(c)&&(c.roof||c.hull)?'hull':c.blocked?.id
    const travel=forward(c.q)
    if(c.reverse){travel.x*=-1;travel.z*=-1}
    const d=this.qualified&&this.stuck?this.stuck.d:travel
    const into=c.blocked&&d.x*c.blocked.normal.x+d.z*c.blocked.normal.z+d.y*c.blocked.normal.y<=-.5
    const demand=c.reverse?a.brake:a.throttle
    if(c.speed>1||!id||(id!=='hull'&&(!into||(!this.qualified&&demand<.5)))||
      (this.stuck&&(this.stuck.id!==id||Math.hypot(distance(this.stuck.pose,c.p),this.stuck.pose.y-c.p.y)>.5))){
      this.clear()
      return {neutral:false}
    }
    this.stuck??={id,pose:{...c.p},start:tick,d}
    if(!this.qualified&&tick-this.stuck.start+1>=3*HZ){
      this.qualified=true
      this.stuck.pose={...c.p}
    }
    if(!this.qualified||!a.recover)this.hold=0
    else if(++this.hold>=HZ){
      this.serviceUntil=tick+8*HZ
      this.blocked=true
      this.clear()
      return {neutral:true,accepted:true}
    }
    return {neutral:false}
  }
}
