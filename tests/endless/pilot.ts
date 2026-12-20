import {strict as assert} from 'node:assert'
import {HZ,neutral,type V,type Car,type Snapshot,type Actions,type RouteOption} from '../../src/contracts'
import {encode,decode} from '../../src/codec'
import {forward,rotation,stance} from '../../src/modes/style'
import {direction,distance,v} from '../../src/world/streets'

const clamp=(x:number,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,x))
const turn=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const facing=(c:Car)=>direction(v(0,0,0),forward(c.q))
type Risk=RouteOption['risk']

/** Horizontal arc length is independent of road tessellation and landing height.
 * A local speed envelope works backward from bends and the next service bay. */
function guide(points:V[],risk:Risk|'pickup'){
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
 const max=risk==='pickup'?14:risk==='safe'?21:risk==='stunt'?24:27
 const lateral=risk==='safe'?7.6:8.1
 const speed:number[]=[]
 for(let s=0;s<=Math.ceil(length);s++){
  const mid=at(s)
  const k=s>7&&s<length-7?turn(direction(mid,at(s+9))-direction(at(s-9),mid))/9:0
  speed.push(Math.min(max,Math.sqrt(lateral/Math.max(.0001,Math.abs(k))),Math.sqrt(12*Math.max(0,length-s-1))))
 }
 for(let j=speed.length-2;j>=0;j--)speed[j]=Math.min(speed[j],Math.sqrt(speed[j+1]**2+12))
 return {length,at,closest,speed}
}

export function endlessPilot(order:Risk[]=['fast','safe','stunt'],showcase=true):(frame:Snapshot)=>Actions{
 let route:ReturnType<typeof guide>|undefined,previous='',steer=0,gas=0
 let lock=0,flight=0,landed=false
 return ({car:c,hud:h,traffic})=>{
  const a=neutral(),to=h.targets[0]?.p
  const halt=()=>{
   steer=gas=0
   return {...neutral(),handbrake:true,brake:c.speed>1?1:0}
  }
  if(!to||h.service||h.status!=='driving')return halt()
  const riding=h.rider!==undefined||h.passenger!==undefined
  const stage=h.stage??0,risk=order[stage%order.length],id=stage+'/'+riding
  if(id!==previous||!route){
   const choice=h.routes?.find(r=>r.risk===risk)
   if(riding&&!choice)return halt()
   if(distance(c.p,to)<1.8)return halt()
   const path=choice&&riding?choice.via:[c.p,to]
   route=guide(path,riding?risk:'pickup')
   lock=flight=0;landed=false
   previous=id
  }
  const s=route.closest(c.p),remaining=route.length-s
  if(remaining<1.9||distance(c.p,to)<1.9||h.dwell>0)return halt()
  const target=route.at(s+Math.max(6.8,c.speed*.62))
  if(showcase&&riding&&risk==='stunt'&&stage===2){
   const z=route.at(0).z-c.p.z
   // Approach from the inside, then square the rear axle to the lip so
   // both tires leave together at the start of the scored barrel roll.
   if(z>106&&z<125)target.x-=.85
   if(z>125&&z<140)target.x+=.75
  }
  if(riding&&risk==='fast'&&stage===3&&traffic.length){
   // The oncoming lane turns across the mouth of the cut. Pass outside
   // the turn and hold the right lane until the oncoming car has cleared.
   const z=route.at(0).z-c.p.z
   const cut=route
   const near=traffic.some(other=>other.p.z<c.p.z+16&&other.p.z>c.p.z-68&&Math.abs(other.p.x-cut.at(cut.closest(other.p)).x)<9)
   if(near)target.x+=3.45*(clamp((z-6)/28,0)*clamp((99-z)/32,0)+clamp((z-172)/28,0)*clamp((265-z)/25,0))
   if(near)target.x+=1.8*clamp((z-90)/30,0)*clamp((173-z)/30,0)
  }
  const error=turn(direction(c.p,target)-facing(c))
  const index=Math.min(route.speed.length-1,Math.round(s+1.5))
  let limit=route.speed[index]
  // Reduce the exit speed on the steeper return to the service apron.
  if(riding&&risk==='stunt'&&!showcase&&stage>3&&route.at(0).z-c.p.z>190)limit=Math.min(limit,16)
  if(Math.abs(error)>.7)limit=Math.min(limit,8)
  const turnIn=clamp(error*3.3+c.omega.y*.19)
  const demand=clamp((limit-c.speed)*(limit>c.speed?.76:.54))
  steer+=clamp((turnIn-steer)*.34,-8/HZ,8/HZ)
  gas+=clamp((demand-gas)*.36,-8/HZ,8/HZ)
  a.steer=c.airborne?0:steer
  a.throttle=clamp(gas,0)
  a.brake=clamp(-gas,0)
  if(riding&&!c.airborne&&c.tools.kick&&risk!=='safe'&&limit-c.speed>7&&c.speed>8&&Math.abs(error)<.09&&remaining>55)a.kick=true
  if(riding&&risk!=='stunt'&&c.tools.clamp&&c.speed>15&&Math.abs(steer)>.5&&!c.airborne)a.clamp=true
  if(showcase&&riding){
   const z=route.at(0).z-c.p.z
   // Enter the fast slalom with a short rear lock. On the wider second
   // avenue the same maneuver starts earlier and allows a longer slide.
   const slalom=stage===0&&risk==='fast',sweep=stage===1&&risk==='safe'
   if((slalom||sweep)&&z>=(slalom?132:126)&&z<154&&lock<(slalom?32:26)){
    a.handbrake=true;a.steer=slalom?-.96:-.78;a.throttle=.48;a.brake=0;lock++
   }
   if(stage===2&&risk==='stunt'&&z>122){
    // Hold roll, then release before the receiver. CLAMP applies downforce
    // only after the tires contact the road again.
    if(c.airborne&&!landed){
     a.trim=c.tools.trim;a.roll=flight<189?-1:0;a.pitch=flight<36?-1:0
     a.steer=flight<8?-1:0
     flight++
    }else if(flight&&!c.airborne){
     landed=true;a.clamp=c.tools.clamp
    }
   }
  }
  return decode(encode(a))
 }
}

if(typeof process!=='undefined'&&process.argv[1]?.replaceAll('\\','/').endsWith('/endless/pilot.ts')){
 const {Run}=await import('../../src/run')
 const {gap}=await import('../world/drive')
 const run=await Run.start('fare',0,true)
 const pilot=endlessPilot(process.env.RISKS?.split(',') as Risk[]|undefined)
 const legs=Number(process.env.LEGS||4)
 const closest:Record<string,{tick:number;gap:number}>={}
 const flight={takeoff:0,touchdown:0,planted:0,verticalDrop:0,up:0}
 let lip=0
 const rows:unknown[]=[]
 const metrics={drift:0,peakSlip:0,air:0,rollDeg:0,peakSpeed:0,kicks:0,clamps:0,trims:0,damage:0}
 let last=''
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<legs*HZ*65){
   const start=run.frame.car,a=pilot(run.frame)
   const {hud:h,car:c}=run.step(a)
   for(const car of run.frame.traffic){
    if(distance(car.p,c.p)>12)continue
    const clearance=gap(c,car)
    if(!closest[car.id]||closest[car.id].gap>clearance)closest[car.id]={tick:h.tick,gap:clearance}
   }
   if(h.stage===2&&h.choice==='stunt'&&c.airborne&&!flight.takeoff){
    flight.takeoff=h.tick
    lip=c.p.y
   }
   if(flight.takeoff&&!flight.touchdown&&!c.airborne){
    flight.touchdown=h.tick
    flight.verticalDrop=lip-c.p.y
    flight.up=1-2*(c.q.x*c.q.x+c.q.z*c.q.z)
   }
   if(flight.touchdown&&h.tick-flight.touchdown<HZ/4&&stance(c))flight.planted++
   const slip=c.speed>8?turn(facing(c)-direction(v(0,0,0),c.v))*180/Math.PI:0
   if(!c.airborne){
    metrics.peakSlip=Math.max(metrics.peakSlip,Math.abs(slip))
    metrics.drift+=Number(Math.abs(slip)>15)
   }else metrics.rollDeg+=rotation(start.q,c.q).roll*180/Math.PI
   metrics.trims+=Number(a.trim)
   metrics.air+=Number(c.airborne);metrics.kicks+=+a.kick;metrics.clamps+=+a.clamp
   metrics.damage=Math.max(metrics.damage,c.severity)
   metrics.peakSpeed=Math.max(metrics.peakSpeed,c.speed)
   const event=[h.service?.phase,h.stage,h.choice,h.rider,h.deliveries,h.mistakes,h.status,h.tips,c.airborne].join('/')
   if(h.tick%HZ===0||event!==last||a.kick||a.clamp||c.impacts.some(p=>p.speed>4)){
    const num=(x:number)=>Math.round(x*100)/100
    const row={tick:h.tick,stage:h.stage,phase:h.service?.phase,passenger:h.passenger,route:h.choice,x:num(c.p.x),z:num(c.p.z),speed:num(c.speed),slip:num(slip),steer:num(a.steer),air:c.airborne,brake:num(a.brake),kick:a.kick,clamp:a.clamp,damage:num(c.severity),hits:c.impacts.map(p=>p.id),time:h.legTicks,left:h.fareTicks,total:h.legTotal,score:h.score,tips:h.tips,mistakes:h.mistakes,deliveries:h.deliveries}
    rows.push(row)
    if(!process.env.QUIET&&(process.env.DETAIL||event!==last||a.kick||c.impacts.some(p=>p.speed>4)))console.log(JSON.stringify(row))
    last=event
   }
   if((h.deliveries??0)>=legs&&!h.service)break
   if(c.wreck||h.tick>=Number(process.env.STOP||Infinity))break
  }
  const {hud:h}=run.frame
  const summary={ticks:h.tick,status:h.status,deliveries:h.deliveries,score:h.score,mistakes:h.mistakes,metrics,ledger:'ledger' in run.rules?run.rules.ledger:undefined}
  console.log(JSON.stringify({...summary,flight,closest}))
  if(process.env.PROOF==='1'){
   if(!process.env.RISKS&&legs===4){
    assert.equal(h.stage,4)
    assert.equal(h.deliveries,4)
    assert.equal(h.status,'driving')
    assert.equal(metrics.damage,0)
    assert(metrics.kicks&&metrics.trims&&metrics.clamps)
    assert(flight.touchdown-flight.takeoff>=2*HZ&&flight.verticalDrop>10&&flight.up>.9)
    assert.equal(flight.planted,HZ/4)
    assert(Math.abs(metrics.rollDeg)>=360&&Math.abs(metrics.rollDeg)<380)
    assert(Array.isArray(summary.ledger))
    assert(summary.ledger.some(e=>e.event==='rotation'&&e.value>0))
    assert(!summary.ledger.some(e=>e.event==='incident'))
    assert(Object.values(closest).length>=5&&Object.values(closest).every(x=>x.gap>0))
   }
   const fs=await import('node:fs/promises')
   const dest='docs/work/evidence/driver-r10'
   await fs.mkdir(dest,{recursive:true})
   await fs.writeFile(dest+'/endless.json',JSON.stringify({...summary,closest,flight,rows},null,2)+'\n')
  }
  if((h.deliveries??0)<legs)process.exitCode=1
 }finally{run.dispose()}
}
