import type {Car,HUD} from '../contracts'
import type {Feature,Road} from './types'
import {closest} from './clearance'

type Progress={metres:number;paid:boolean;air:number;takeoff?:number}
type Pay={label:string;points:number}
export class CityLines{
 private ledger=new Map<string,Progress>()
 valet=0
 hint?:HUD['diversion']
 step(features:Feature[],branch:Road,c:Car,tick:number,clean:boolean):Pay[]{
  this.hint=undefined
  const out:Pay[]=[]
  let priority=Infinity
  for(const f of features){
   if(f.from!==branch||f.guide.length<2)continue
   const start=f.guide[0],end=f.guide.at(-1)!
   const ahead=c.p.z-start.z
   if(ahead>86||c.p.z<end.z-42)continue
   const {gap,i,t}=closest(f.guide,c.p)
   const a=f.guide[i],b=f.guide[i+1]
   const inside=gap<f.width*.56&&Math.abs(c.p.y-a.y-(b.y-a.y)*t)<4
   const key=f.id
   let r=this.ledger.get(key)
   if(!r)this.ledger.set(key,r={metres:0,paid:false,air:0})
   const distance=Math.hypot(c.p.x-start.x,c.p.z-start.z)
   const active=inside&&ahead<=4
   const order=active?gap-50:distance
   if(!r.paid&&order<priority&&(active||ahead>2&&distance<83)&&f.kind!=='median'&&f.kind!=='driveway'){
    priority=order
    this.hint={label:f.name,distance:active?0:distance,side:Math.sign(start.x-c.p.x),active,points:f.points}
   }
   if(r.paid||f.kind==='transfer')continue
   const dx=b.x-a.x,dz=b.z-a.z
   if(inside&&!c.airborne&&!c.roof&&c.speed>4&&clean){
    r.metres+=Math.max(0,dx*c.v.x+dz*c.v.z)/(Math.hypot(dx,dz)||1)/120
   }
   if(f.launch&&f.landing){
    if(c.airborne&&r.takeoff===undefined&&Math.hypot(c.p.x-f.launch.x,c.p.z-f.launch.z)<Math.min(13,f.width*.65+4)&&Math.abs(c.p.y-f.launch.y)<3&&c.speed>8){
     r.takeoff=tick
    }
    if(r.takeoff===undefined)continue
    if(tick-r.takeoff>490||!clean){r.takeoff=undefined;r.air=0;continue}
    if(c.airborne){r.air++;continue}
    if(!c.landing||c.landing.tick!==tick||c.landing.grade!=='Clean'||r.air<24)continue
    if(Math.hypot(c.p.x-f.landing.x,c.p.z-f.landing.z)>Math.max(17,f.width*1.45))continue
    if(f.id.endsWith('/destination')){this.valet=f.points;r.paid=true;continue}
   }else{
    const length=Math.hypot(end.x-start.x,end.z-start.z)
    if(r.metres<Math.max(12,length*.48)||!inside||!clean||i+t<(f.guide.length-1)*.62)continue
   }
   r.paid=true
   out.push({label:f.name,points:f.points})
  }
  return out
 }
}
