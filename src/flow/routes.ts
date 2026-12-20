import {trafficFamilies} from '../traffic/catalog'
import type {DistrictTheme} from '../contracts'
import {stage,streetPoint,type EndlessPiece} from '../world/endless'
import {at,location,v,type Streets} from '../world/streets'
import {actor,ease,schedule,type Mark} from './path'

/** Isolated per-street stream. A new district or a new prop cannot consume
 * random numbers belonging to a different road or a different attempt. */
function random(seed:number,street:number){
 let state=seed^Math.imul(street+7,0x85ebca6b)
 return ()=>{
  state=state+0x9e3779b9|0
  let n=Math.imul(state^(state>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
 }
}

/** A closed two-way express lane. Vehicles reverse on the two widened
 * aprons, never crossing the other branches or a stop box. */
export function district(index:number,seed:number,originX=0,theme:DistrictTheme='city'){
 const road=stage(index,originX,theme),rng=random(seed,index)
 const branch=road.pieces.filter(m=>m.branch==='fast'&&!m.crossing&&!m.plaza&&m.kind!=='launch'&&!m.shortcut)
 const lanes:Mark[]=[]
 const phase=rng()*Math.PI*2
 const low=116, high=652, radius=3.2
 const hazards=road.solids.filter(o=>o.kind==='prop'&&o.id.includes('/fast/')).map(o=>{
  const s=road.pickup.z-o.p.z
  const m=branch.find(p=>p.station<=s&&p.endStation>=s)!
  const lateral=o.p.x-streetPoint(m,(s-m.station)/(m.endStation-m.station)).x
  return {s,side:Math.sign(lateral),space:Math.max(2.14,Math.abs(lateral)-2.12)}
 })
 function lane(s:number,x:number,sign:number,room:number){
  const m=branch.find(p=>p.station<=s&&p.endStation>=s)!
  const u=(s-m.station)/(m.endStation-m.station)
  lanes.push({p:streetPoint(m,u,x),bank:sign*(m.bankA+(m.bankB-m.bankA)*u),room})
 }
 function turn(s:number,sign:number){
  for(let i=0;i<12;i++){
   const a=i*Math.PI/12
   lane(s+sign*radius*Math.sin(a),sign*radius*Math.cos(a),sign*Math.cos(a),.05)
  }
 }
 function straight(s:number,sign:number){
  const room=ease(Math.min(s-low,high-s)/26)
  const wave=.51*Math.sin(s*.052+phase+sign)+.27*Math.sin(s*.098+sign*phase)
  let x=radius+wave*room,avoidance=.6
  for(const h of hazards){
   if(h.side!==sign)continue
   const weight=ease((25-Math.abs(s-h.s))/20)
   x-=Math.max(0,x-h.space)*weight
   avoidance=Math.min(avoidance,.6-.48*weight)
  }
  lane(s,sign*x,sign,avoidance*room)
 }
 turn(low,-1)
 for(let s=low;s<high;s+=2)straight(s,1)
 turn(high,1)
 for(let s=high;s>low;s-=2)straight(s,-1)
 const path=schedule(lanes,21.5+3*rng(),true)
 const start=rng(),model=Math.floor(rng()*trafficFamilies.length)
 return Array.from({length:7},(_,i)=>actor('traffic/'+index+'/'+i,trafficFamilies[(model+2*i)%trafficFamilies.length],path,
  path.duration*((start+(i+.22*rng())/7)%1)))
}

export function descent(t:Streets,seed:number){
 const rng=random(seed,-1)
 const cars:ReturnType<typeof actor>[]=[]
 const obstacles=t.solids.filter(s=>s.kind==='prop'||s.family==='concrete'||s.family==='tire')
  .map(s=>({...location(t,s.p),half:s.size.x/2}))
 function convoy(sign:number,starts:number[],speed:number){
  const phase=rng()*Math.PI*2
  const marks:Mark[]=[]
  const from=sign>0?0:1560
  for(let i=0;i<=780;i++){
   const s=from+sign*i*2
   let x=sign*(2.92+1.15*Math.sin(phase+s*.042))
   if(sign<0&&s<170)x=-3.8+(x+3.8)*ease((s-112)/58)
   let room=.89
   // Reserve the swept volume of each kerbside fixture. Ease towards
   // its inside edge before it comes level with the front axle.
   for(const hazard of obstacles){
    if(hazard.across*sign<2)continue
    const clear=ease((26-Math.abs(s-hazard.s))/20)
    const inside=Math.abs(hazard.across)-hazard.half-1.72
    x-=sign*clear*Math.max(0,x*sign-inside)
    room=Math.min(room,.89-.64*clear)
   }
   // Give the first pickup a decisive sweep across the centreline.
   if(sign>0&&s<154){
    const merge=2.65-3.34*ease((s-59)/35)
    x=merge+(x-merge)*ease((s-113)/41)
   }
   // Trade places around the jump. Uphill traffic passes beside the
   // ramp, leaving the launch and the entire receiving lane clear.
   const bypass=ease((s-670)/46)*ease((853-s)/45)
   x=x*(1-bypass)+(sign>0?4.16:.18)*bypass
   const a=at(t,s,x),u=(s-a.l.start)/a.l.length
   const bank=sign*(a.l.bankA+(a.l.bankB-a.l.bankA)*u)
   marks.push({p:a.p,bank,room:(1-.7*bypass)*room})
  }
  for(const [j,station] of starts.entries()){
   const parking=sign>0?starts.length-1-j:j+1
   const path=schedule(marks.slice(0,marks.length-4*parking),speed)
   const start=Math.round((Math.abs(station-from)+rng()*(j?28:5))/2)
   const i=cars.length
   const count=trafficFamilies.length
   const family=trafficFamilies[i<2?i:(i+Math.floor(rng()*count))%count]
   cars.push(actor('traffic'+i,family,path,path.knots[start].time))
  }
 }
 convoy(1,[54,166,285,410,527,680,794],9.6+1.1*rng())
 convoy(-1,[408,691,947,1230,1492],14+2*rng())
 return cars
}
