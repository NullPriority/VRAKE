import {HZ,type Car,type Solid,type V} from '../contracts'
import {direction,distance,mix,orient,point,v} from '../world/streets'
import {trafficCatalog,type TrafficFamily} from '../traffic/catalog'

const blend=(a:number,b:number,u:number)=>a+(b-a)*u
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export function ease(x:number){
 const u=Math.max(0,Math.min(1,x))
 return u*u*(3-2*u)
}
export type Mark={p:V;bank:number;room:number}

/** Bake a monotone travel clock along the physical ribbon. Round the joins,
 * limit lateral acceleration, then propagate braking into the approaches.
 * Ease into a fixed destination with zero final speed. */
export function schedule(marks:Mark[],cruise:number){
 const n=marks.length
 const index=(i:number)=>Math.max(0,Math.min(i,n-1))
 const smooth=marks.map(({p,bank,room},i)=>{
  const a=marks[index(i-1)].p,b=marks[index(i+1)].p
  return {p:i===0||i===n-1?p:mix(p,mix(a,b,.5),.62),bank,room}
 })
 const pos=(i:number)=>smooth[index(i)].p
 const knots=smooth.map(({p,bank,room},i)=>{
  const a=pos(i-2),b=pos(i+2)
  const turn=i===0||i===n-1?0:angle(direction(p,b)-direction(a,p))
  const speed=Math.min(cruise,Math.sqrt(3.8*(distance(a,p)+distance(p,b))/(Math.abs(turn)||.0001)))
  const h=direction(a,b),g=Math.atan2(b.y-a.y,distance(a,b))
  return {p,bank,room,speed,h,g,length:distance(p,pos(i+1)),time:0}
 })
 knots[n-1].speed=0
 for(let i=n-2;i>=0;i--){
  const k=knots[i]
  k.speed=Math.min(k.speed,Math.sqrt(knots[i+1].speed**2+11*k.length))
 }
 for(let i=1;i<n;i++){
  const a=knots[i-1],b=knots[i]
  b.speed=Math.min(b.speed,Math.sqrt(a.speed**2+7*a.length))
  b.time=a.time+2*a.length/(a.speed+b.speed)
  // Unwrap headings at north so the finite-mass follower receives a
  // continuous quaternion even when travelling uphill around a bend.
  b.h=a.h+angle(b.h-a.h)
 }
 const duration=knots.at(-1)!.time
 function poseAt(seconds:number,car?:Car){
  const t=Math.min(Math.max(0,seconds),duration)
  let lo=0,hi=knots.length-1
  while(hi-lo>1){
   const i=(lo+hi)>>1
   if(knots[i].time<t)lo=i
   else hi=i
  }
  const a=knots[lo],b=knots[hi]
  const f=(t-a.time)/(b.time-a.time)
  const u=f*(a.speed+blend(a.speed,b.speed,f))/(a.speed+b.speed)
  const h=a.h+angle(b.h-a.h)*u,g=blend(a.g,b.g,u),bank=blend(a.bank,b.bank,u)
  let p=mix(a.p,b.p,u)
  if(car&&t<duration&&Math.abs(p.y-car.p.y)<5&&distance(p,car.p)<23){
   // Only move to the right, away from the centreline. An approaching
   // player already on the curb side cannot push us into oncoming cars.
   const dx=car.p.x-p.x,dz=car.p.z-p.z
   const side=dx*Math.cos(h)+dz*Math.sin(h)
   const along=dx*Math.sin(h)-dz*Math.cos(h)
   const speed=car.v.x*Math.sin(h)-car.v.z*Math.cos(h)
   const relative=blend(a.speed,b.speed,f)-speed
   const closing=ease((Math.abs(relative)-2)/9)*ease((Math.sign(relative)*along+8)/12)
   const danger=ease((21-Math.abs(along))/14)*ease((4+side)/2)*ease((.7-side)/1.35)
   const dodge=danger*blend(a.room,b.room,u)*closing*ease((5-Math.abs(p.y-car.p.y))/2)
   p=point(p,h,dodge,0,dodge*Math.tan(bank))
  }
  return {p,q:orient(h,g,bank)}
 }
 return {knots,duration,poseAt}
}

export function actor(id:string,family:TrafficFamily,path:ReturnType<typeof schedule>,start:number){
 const size=trafficCatalog[family].size
 return (tick:number,car?:Car,initial=false):Solid=>{
  const seconds=start+tick/HZ
  const {p,q}=path.poseAt(seconds,car)
  const target:Solid={id,family,kind:'traffic',size,q,p:v(p.x,p.y+size.y/2+.08,p.z)}
  if(initial){
   const next=path.poseAt(seconds+1/HZ).p
   target.velocity=v((next.x-p.x)*HZ,(next.y-p.y)*HZ,(next.z-p.z)*HZ)
  }
  return target
 }
}
