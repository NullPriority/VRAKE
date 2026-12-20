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
export type Pace={max:number;corner:number;brake:number;alley:number;stop:number;look:number;center:number}
function guide(points:V[],risk:Risk|'pickup',pace?:Pace){
 const path=points.filter((p,i)=>!i||distance(p,points[i-1])>.001)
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
 const brake=pace?2*(risk==='pickup'?pace.stop:pace.brake):12
 const max=pace?(risk==='pickup'?pace.alley:pace.max):risk==='pickup'?26:risk==='safe'?29:risk==='stunt'?24:27
 const lateral=pace?pace.corner:risk==='safe'?8:7.6
 const speed:number[]=[]
 for(let s=0;s<=Math.ceil(length);s++){
  const mid=at(s)
  const k=s>7&&s<length-7?turn(direction(mid,at(s+9))-direction(at(s-9),mid))/9:0
  speed.push(Math.min(max,Math.sqrt(lateral/Math.max(.0001,Math.abs(k))),Math.sqrt(brake*Math.max(0,length-s-1))))
 }
 for(let j=speed.length-2;j>=0;j--)speed[j]=Math.min(speed[j],Math.sqrt(speed[j+1]**2+brake))
 return {length,at,closest,speed}
}

export const showcaseOrder:Risk[]=['safe','stunt','fast']
export const endlessPilot=(order:Risk[]=showcaseOrder,showcase=true,pace?:Pace)=>makePilot(order,showcase,false,pace)
export const sidewaysPilot=()=>makePilot(['safe'],true,true)

/** The navigator displays its nearest option before the fork. Select the
 * requested road from its own waypoints, keeping its connector for later
 * even after alighting removes the route list. Only driver inputs leave here. */
function makePilot(order:Risk[],showcase:boolean,sideways:boolean,pace?:Pace):(frame:Snapshot)=>Actions{
 let route:ReturnType<typeof guide>|undefined,previous='',steer=0,gas=0
 let flight=0,connector:V[]=[],offset=0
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
   const path=riding&&choice?[...choice.via,to]:[c.p,...((pace&&h.shortcut)||h.connector||connector),to]
   if(riding)connector=choice?.connector??[]
   // Leave room for the lateral velocity of a sideways takeoff. Plan a
   // wider line across the receiver, then ease back onto the avenue.
   const line=sideways&&stage===0&&riding?path.map(p=>({
    ...p,x:p.x+5.1*clamp((-p.z-229)/26,0)*clamp((320+p.z)/50,0)
   })):path
   route=guide(line,riding?risk:'pickup',pace)
   previous=id
   flight=offset=0
  }
  const s=route.closest(c.p),remaining=route.length-s
  if(remaining<1.8||distance(c.p,route.at(route.length))<1.8)return halt()
  const station=route.at(0).z-c.p.z
  const target=route.at(s+Math.max(8,c.speed*(pace?.look??.68)))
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
   // Take the wide right margin before the first turn, then use
   // relative closing speed to return between the lanes.
   const entry=clamp((station-35)/42,0)*clamp((153-station)/38,0)
   const bias=(1-entry)*(1.15*approaching-.68*passing)+entry*(pace?.center??4.85)
   offset+=clamp((bias-offset)*.07,-5/HZ,5/HZ)
   target.x+=offset
  }
  const error=turn(direction(c.p,target)-facing(c))
  const index=Math.min(route.speed.length-1,Math.round(s+1.5))
  let limit=route.speed[index]
  // Shed speed as the first yellow receiver bends away from the lift.
  if(showcase&&riding&&risk==='stunt'&&stage===0&&station>265&&station<300)limit=Math.min(limit,16.5)
  if(Math.abs(error)>.7)limit=Math.min(limit,8)
  const turnIn=clamp(error*3.25+c.omega.y*.18)
  const demand=clamp((limit-c.speed)*(limit>c.speed?.76:.54))
  steer+=clamp((turnIn-steer)*.34,-8/HZ,8/HZ)
  gas+=clamp((demand-gas)*.36,-8/HZ,8/HZ)
  a.steer=steer
  a.throttle=clamp(gas,0)
  a.brake=clamp(-gas,0)
  if(showcase&&(riding||pace)&&!c.airborne&&c.tools.kick&&limit-c.speed>8&&c.speed>9&&Math.abs(error)<.085&&remaining>85)a.kick=true
  if(c.airborne){
   const aim=c.airAim
   a.steer=0
   // Follow the same two angular errors shown to the player. The pitch
   // command eases off just above the slope to avoid a front-wheel strike.
   if(aim){
    a.roll=clamp(aim.bank*.018)
    a.pitch=clamp((aim.pitch+1.5)*.022)
   }
   if(showcase&&riding&&risk==='safe'&&station>475&&station<570){
    a.roll=flight<189?1:0
    a.pitch=flight<24?-1:0
   }
   flight++
  }else flight=0
  if(sideways&&stage===0&&riding){
   if(station>211&&station<224&&!c.airborne){
    a.steer=1
    a.handbrake=true
    a.throttle=.5
    a.brake=0
   }
   if(c.airborne&&station>220&&station<295){
    const travel=direction(v(0,0,0),c.v)
    a.steer=clamp((travel-facing(c))*1.65+c.omega.y*.16)
   }
  }
  return decode(encode(a))
 }
}

if(typeof process!=='undefined'&&process.argv[1]?.replaceAll('\\','/').endsWith('/endless/pilot.ts')){
 const {trial}=await import('./trial-r11')
 const order=process.env.RISKS?.split(',') as Risk[]|undefined
 if(process.env.SIDEWAYS)await trial(sidewaysPilot(),1,'sideways')
 else await trial(endlessPilot(order,!process.env.PLAIN),Number(process.env.LEGS??order?.length??showcaseOrder.length))
}
