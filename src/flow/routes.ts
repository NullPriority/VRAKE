import {trafficFamilies} from '../traffic/catalog'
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

export function district(index:number,seed:number){
 const road=stage(index),rng=random(seed,index)
 const branches=road.pieces.filter(m=>m.branch==='safe'||m.branch==='fast')
 const lanes:Mark[]=[]
 const phase=rng()*Math.PI*2,change=rng()<.5?-1:1
 function lane(branch:EndlessPiece['branch'],s:number,offset=0){
  const m=branches.find(p=>p.branch===branch&&p.station<=s&&p.endStation>=s)!
  const u=(s-m.station)/(m.endStation-m.station)
  const side=branch==='safe'?1:-1
  return {p:streetPoint(m,u,offset),bank:side*(m.bankA+(m.bankB-m.bankA)*u),room:.9}
 }
 // Down the boulevard, back up the cut. Both turns fit on the open
 // aprons before the medians start, well outside the stop boxes.
 function turn(s:number,direction:number){
  const a=lane(direction>0?'safe':'fast',s).p,b=lane(direction>0?'fast':'safe',s).p
  const r=(b.x-a.x)/2
  for(let i=0;i<14;i++){
   const angle=i*Math.PI/14
   const station=s+direction*Math.sin(angle)*Math.abs(r)
   const p=lane('fast',station).p
   lanes.push({p:v(a.x+r*(1-Math.cos(angle)),p.y,p.z),bank:0,room:.45})
  }
 }
 turn(58,-1)
 for(let s=58;s<230;s+=2){
  const flare=ease((Math.min(s,288-s)-58)/22)
  const x=change*(2.9+1.6*Math.sin(s*.068+phase))*flare
  lanes.push(lane('safe',s,x))
 }
 turn(230,1)
 for(let s=230;s>58;s-=2){
  const flare=ease((Math.min(s,288-s)-58)/22)
  const x=(-3.25+1.15*Math.sin(s*.084+phase))*flare
  lanes.push(lane('fast',s,x))
 }
 const path=schedule(lanes,17+3*rng(),true)
 const start=rng(),model=Math.floor(rng()*trafficFamilies.length)
 return [0,1,2].map(i=>actor('traffic/'+index+'/'+i,trafficFamilies[(model+2*i)%trafficFamilies.length],path,
   path.duration*((start+(i+.16*rng())/3)%1)))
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
