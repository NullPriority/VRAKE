import {trafficFamilies} from '../traffic/catalog'
import type {DistrictTheme} from '../contracts'
import {stage,streetPoint} from '../world/endless'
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

/** Start two small convoys as the district streams in. Each car owns
 * one berth just beyond its lane. The leader parks furthest along so
 * followers never have to swing around it to get to their own spaces. */
export function district(index:number,seed:number,originX=0,theme:DistrictTheme='city'){
 const road=stage(index,originX,theme),rng=random(seed,index)
 const branch=road.pieces.filter(m=>m.branch==='fast'&&!m.crossing&&!m.plaza&&m.kind!=='launch')
 const cars:ReturnType<typeof actor>[]=[]
 const model=Math.floor(rng()*trafficFamilies.length)
 function section(s:number){
  const m=branch[Math.floor((s-branch[0].station)/6)]
  return {m,u:(s-m.station)/(m.endStation-m.station)}
 }
 const hazards=road.solids.filter(o=>o.kind==='prop'&&o.id.includes('/fast/')).map(o=>{
  const s=road.pickup.z-o.p.z
  const {m,u}=section(s)
  const lateral=o.p.x-streetPoint(m,u).x
  return {s,side:Math.sign(lateral),space:Math.max(2.16,Math.abs(lateral)-2.16)}
 })
 function convoy(sign:number,starts:number[],end:number,cruise:number){
  const pace=cruise+rng()*.7
  for(const [j,start] of starts.entries()){
   const marks:Mark[]=[]
   const berth=end-sign*j*10,from=start+2*Math.floor(6*rng())
   for(let s=from;sign*(berth-s)>=0;s+=sign*2){
    const {m,u}=section(s)
    // A single smooth pull-in. Keep the last section straight so that
    // a parked vehicle is parallel to the curb and out of the lane.
    const pull=ease((48-Math.abs(berth-s))/38)
    let lane=3.36+2.54*pull,room=.38*(1-pull)
    for(const h of hazards)if(h.side===sign){
     const clear=ease((28-Math.abs(s-h.s))/21)
     lane-=Math.max(0,lane-h.space)*clear
     room*=1-clear
    }
    marks.push({p:streetPoint(m,u,sign*lane),bank:sign*(m.bankA+(m.bankB-m.bankA)*u),room})
   }
   const i=cars.length,family=trafficFamilies[(model+2*i)%trafficFamilies.length]
   // Trailing traffic travels slightly slower. Even a long transfer
   // leaves a late oncoming car and never stacks two cars in one bay.
   const path=schedule(marks,pace-j*.56)
   cars.push(actor('traffic/'+index+'/'+i,family,path,0))
  }
 }
 convoy(1,[336,232,134],662,11.8)
 convoy(-1,[326,432,538,644],96,12.1)
 return cars
}

export function descent(t:Streets,seed:number){
 const rng=random(seed,-1)
 const cars:ReturnType<typeof actor>[]=[]
 const obstacles=t.solids.filter(s=>s.kind==='prop'||s.family==='concrete'||s.family==='tire')
  .map(s=>({...location(t,s.p),half:s.size.x/2}))
 function convoy(sign:number,starts:number[],speed:number){
  const lane=3.04+.18*rng()
  const marks:Mark[]=[]
  const from=sign>0?0:1560
  for(let i=0;i<=780;i++){
   const s=from+sign*i*2
   let x=sign*lane
   if(sign<0&&s<170)x=-3.8+(x+3.8)*ease((s-112)/58)
   let room=.4
   // Reserve the swept volume of each kerbside fixture. Ease towards
   // its inside edge before it comes level with the front axle.
   for(const hazard of obstacles){
    if(hazard.across*sign<2)continue
    const clear=ease((26-Math.abs(s-hazard.s))/20)
    const inside=Math.abs(hazard.across)-hazard.half-1.72
    x-=sign*clear*Math.max(0,x*sign-inside)
    room=Math.min(room,.89-.64*clear)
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
