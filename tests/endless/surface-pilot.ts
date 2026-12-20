import {HZ,neutral,type V,type Car,type Snapshot,type Actions,type RouteOption} from '../../src/contracts'
import {encode,decode} from '../../src/codec'
import {forward} from '../../src/modes/style'
import {direction,distance,v} from '../../src/world/streets'

const clamp=(x:number,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,x))
const turn=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const facing=(c:Car)=>direction(v(0,0,0),forward(c.q))
type Risk=RouteOption['risk']

/** Horizontal arc length is independent of road tessellation and landing height.
 * A local speed envelope works backward from bends and the next service bay. */
function guide(points:V[],risk:Risk|'pickup',snow:boolean,looseFork:boolean){
 // Aim a little outside the inside edge on each return to pavement.
 // Ease onto the grass chord without following the outer switchback.
 const path=points.filter((p,i)=>!i||distance(p,points[i-1])>.001).map(p=>{
  if(risk!=='stunt')return p
  const d=Math.abs(points[0].z-p.z-366)
  if(d>=66)return p
  const delta=p.x-points[0].x
  const t=clamp((66-d)/30,0)
  return {...p,x:p.x+(84*Math.sign(delta)-delta)*t*t*(3-2*t)}
 })
 const stations=[0]
 for(let i=1;i<path.length;i++)stations.push(stations[i-1]+distance(path[i-1],path[i]))
 const length=stations.at(-1)!
 function at(s:number){
  let i=1
  while(i<path.length-1&&s>stations[i])i++
  const a=path[i-1],b=path[i]
  const u=clamp((s-stations[i-1])/(stations[i]-stations[i-1]),0)
  return v(a.x+u*(b.x-a.x),a.y+u*(b.y-a.y),a.z+u*(b.z-a.z))
 }
 function closest(p:V){
  let d=Infinity,s=0
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],x=b.x-a.x,z=b.z-a.z
   const n=stations[i]-stations[i-1]
   const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(n*n),0)
   const e=(a.x+t*x-p.x)**2+(a.z+t*z-p.z)**2
   if(e<d){d=e;s=stations[i-1]+n*t}
  }
  return s
 }
 const max=risk==='pickup'?22:risk==='safe'?27:risk==='stunt'?23:24
 const lateral=(snow?5.4:6.45)+(risk==='safe'?.7:0)
 const brake=snow?4.1:5.2
 const speed:number[]=[]
 for(let s=0;s<=Math.ceil(length);s++){
  const mid=at(s)
  const k=s>7&&s<length-7?turn(direction(mid,at(s+9))-direction(at(s-9),mid))/9:0
  const z=path[0].z-mid.z
  // Let downhill traffic build a lead before the first bend.
  // Leave grip in reserve on the first landing for the left-right.
  let ceiling=max
  if(snow&&(risk==='safe'||risk==='stunt')&&z>50&&z<142)ceiling=13.5
  if(looseFork&&risk==='safe'&&z>50&&z<142)ceiling=14
  if(snow&&risk==='safe'&&z>618)ceiling=14
  // Reserve traction for the last downtown S and the parked cars.
  if(snow&&risk==='fast'&&points[0].z===0&&z>256&&z<340)ceiling=14
  if(snow&&risk==='fast'&&z>=548&&z<640)ceiling=14
  if(risk==='fast'&&z<110)ceiling=13.5
  if(risk==='stunt'&&z>=196&&z<245)ceiling=snow?22:20.5
  if(risk==='stunt'&&z>=270&&z<410)ceiling=18
  speed.push(Math.min(ceiling,Math.sqrt(lateral/Math.max(.0001,Math.abs(k))),Math.sqrt(2*brake*Math.max(0,length-s-1))))
 }
 for(let j=speed.length-2;j>=0;j--)speed[j]=Math.min(speed[j],Math.sqrt(speed[j+1]**2+2*brake))
 return {length,at,closest,speed}
}

export function surfacePilot(theme:'snow'|'dirt',order:Risk[]=['safe','stunt','fast']):(frame:Snapshot)=>Actions{
 const snow=theme==='snow'
 let route:ReturnType<typeof guide>|undefined,previous='',steer=0,gas=0
 let connector:V[]=[],offset=0
 return ({car:c,hud:h,traffic})=>{
  const a=neutral()
  const halt=()=>{
   steer=gas=0
   return {...neutral(),handbrake:true,brake:c.speed>1?1:0}
  }
  if(h.service||h.status!=='driving'||h.dwell>0)return halt()
  const riding=h.rider!==undefined||h.passenger!==undefined
  const stage=h.stage??0,risk=order[stage%order.length],id=stage+'/'+riding
  if(id!==previous||!route){
   const choice=h.routes?.find(r=>r.risk===risk)
   const to=riding?choice?.destination??choice?.via.at(-1):h.targets[0]?.p
   if(!to||distance(c.p,to)<1.8)return halt()
   const path=riding&&choice?[...choice.via,to]:[c.p,...(h.connector??connector),to]
   if(riding)connector=choice?.connector??[]
   // Slow at the first dusty fork too. A late turn clips the raised median.
   route=guide(path,riding?risk:'pickup',snow,h.theme==='dirt')
   previous=id
   offset=0
  }
  const s=route.closest(c.p),remaining=route.length-s
  if(remaining<1.8||distance(c.p,route.at(route.length))<1.8)return halt()
  const station=route.at(0).z-c.p.z
  const target=route.at(s+Math.max(8,c.speed*(snow?.78:.72)))
  if(riding&&risk==='fast'){
   // Use relative closing speed to leave room for oncoming cars, then
   // return to the middle before catching slower downhill traffic.
   let approaching=0,passing=0
   for(const car of traffic){
    const ahead=c.p.z-car.p.z
    if(ahead< -4||ahead>70)continue
    const vz=car.velocity?.z??0
    const urgency=clamp((1.8-ahead/Math.max(5,vz-c.v.z))/.75,0)
    if(vz>0)approaching=Math.max(approaching,urgency)
    else passing=Math.max(passing,urgency)
   }
   const bias=1.15*approaching-.68*passing
   offset+=clamp((bias-offset)*.07,-3/HZ,3/HZ)
   target.x+=offset
  }
  const error=turn(direction(c.p,target)-facing(c))
  const index=Math.min(route.speed.length-1,Math.round(s+1.5))
  let limit=route.speed[index]
  // Shed speed as the first yellow receiver bends away from the lift.
  if(riding&&risk==='stunt'&&station>265&&station<300)limit=Math.min(limit,snow?14:16)
  if(Math.abs(error)>.7)limit=Math.min(limit,8)
  const turnIn=clamp(error*3.2+c.omega.y*.24)
  const demand=clamp((limit-c.speed)*(limit>c.speed?.76:.54))
  steer+=clamp((turnIn-steer)*.34,-8/HZ,8/HZ)
  gas+=clamp((demand-gas)*.36,-8/HZ,8/HZ)
  a.steer=steer
  a.throttle=clamp(gas,0)
  a.brake=clamp(-gas,0)
  if(c.airborne){
   const aim=c.airAim
   a.steer=0
   // Follow the same two angular errors shown to the player. The pitch
   // command eases off just above the slope to avoid a front-wheel strike.
   if(aim){
    a.roll=clamp(aim.bank*.018)
    a.pitch=clamp((aim.pitch+1.5)*.022)
   }
  }
  return decode(encode(a))
 }
}
