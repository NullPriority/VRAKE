import type {Actions,Car,HUD,POSE,Solid,V} from '../contracts'
import type {EndlessStage} from '../world/endless'
import {height} from '../plateau/streets'
import {distance} from '../world/streets'
import {forward,stance} from './style'

// The city adds a loading lane rather than broadening Lowerworks practice.
export const dispatchBay={halfWidth:3.5,halfLength:7}
export const coastSpeed=6.4
export const stopTicks=18
export function inDispatch(p:V,goal:V,drop:boolean,pad=0){
 const dx=p.x-goal.x,dz=p.z-goal.z
 return Math.abs(p.y-goal.y)<1.5&&(drop?Math.hypot(dx,dz)<=9+pad:
  Math.abs(dx)<=dispatchBay.halfWidth+pad&&Math.abs(dz)<=dispatchBay.halfLength+pad)
}
export function canCoast(c:Car,a:Actions){
 return c.speed<=coastSpeed&&stance(c)&&!c.reverse&&a.throttle<=.14&&!c.roof
}
export function precise(c:Car,goal:V){
 return c.speed<1.65&&Math.abs(c.p.x-goal.x)<1.85&&Math.abs(c.p.z-goal.z)<3.2&&forward(c.q).z<-.93
}

/** Recovery for genuinely missing terrain only. Banked landings and
 * building strikes remain part of the live solver. Never skip a bend
 * or spawn ahead of the last supported section. */
export class LastStreet{
 private past:POSE[]=[]
 private origin:POSE
 constructor(spawn:POSE){this.origin=spawn}
 mark(c:Car){
  const p=c.p
  if(c.speed<1||!stance(c)||c.hull||c.blocked||c.impacts.length||c.wheels.filter(w=>w.contact).length<3)return
  if(this.past.length&&distance(p,this.past.at(-1)!.p)<6)return
  this.past.push({p:{...p,y:p.y+.14},q:{...c.q}})
  if(this.past.length>8)this.past.shift()
 }
 reset(c:Car){this.past=[];this.origin={p:{...c.p,y:c.p.y+.12},q:{...c.q}}}
 check(c:Car,stage:EndlessStage,route:V[],traffic:Solid[]){
  if(!c.airborne||c.v.y>=-1.4)return
  const s=stage.pickup.z-c.p.z
  // Test against the lowest of the candidate elevations inside an
  // intersection. Two nearby roads may have different grades.
  let floor=Infinity
  for(const m of stage.pieces){
   if(m.kind==='launch'||s<m.station||s>m.endStation)continue
   const u=(s-m.station)/(m.endStation-m.station)
   const x=m.a.x+(m.b.x-m.a.x)*u,w=m.widthA+(m.widthB-m.widthA)*u
   if(Math.abs(c.p.x-x)<w/2+2)floor=Math.min(floor,m.a.y+(m.b.y-m.a.y)*u)
  }
  if(!Number.isFinite(floor)){
   const near=route.reduce((a,b)=>Math.abs(b.z-c.p.z)<Math.abs(a.z-c.p.z)?b:a)
   floor=near.y
  }
  for(const f of stage.features??[]){
   if(f.guide.some(p=>Math.abs(p.z-c.p.z)<f.width+6&&Math.abs(p.x-c.p.x)<f.width+6)){
    for(const v of f.guide)if(Math.abs(v.z-c.p.z)<f.width+6)floor=Math.min(floor,v.y)
   }
  }
  if(stage.plateau&&s>=-20)floor=height(stage,c.p.x,c.p.z)
  if(c.p.y>floor-5)return
  const safe=this.past.slice(0,-1).reverse().find(v=>traffic.every(t=>distance(t.p,v.p)>8))
  return safe??this.origin
 }
}

/** Locate the street from its actual cut, with hysteresis around its
 * centre so a shallow pass along the pavement cannot steal the target. */
export function crossingAt(stage:EndlessStage,route:EndlessStage['routes'][number],car:Car){
 const station=stage.pickup.z-car.p.z
 for(const link of stage.crossings){
  if(route.risk!=='fast'&&route.risk!==link.branch)continue
  if(station<link.start-75||station>link.end)continue
  const fromRed=route.risk==='fast'
  const to=stage.routes.findIndex(r=>r.risk===(fromRed?link.branch:'fast'))
  const side=fromRed?link.side:-link.side
  const other=stage.routes[to]
  const cut=link.pieces.find(p=>p.station<=station&&p.endStation>=station)
  let fraction=-1
  if(cut){
   const f=(station-cut.station)/(cut.endStation-cut.station)
   const x=cut.a.x+(cut.b.x-cut.a.x)*f,w=cut.widthA+(cut.widthB-cut.widthA)*f
   fraction=.5+side*(car.p.x-x)/Math.max(.1,w)
  }
  const active=fraction>.035&&fraction<.98
  const info:HUD['crossroad']={name:other.title,side,distance:Math.max(0,link.start-station),active,risk:other.risk}
  return {info,to,id:link.id,at:link.start,active,switched:!!cut&&fraction>.8&&stance(car),target:fromRed?link.via[2]:link.via[0]}
 }
}
