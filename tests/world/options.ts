/** Standalone bay-to-bay practice probes. Only the initial spawn is varied.
 * Every tick after release consumes the normal encoded driver controls. */
import {decode,encode} from '../../src/codec'
import {HZ,neutral,type RouteOption, type Car,type Snapshot,type V} from '../../src/contracts'
import {createPhysics} from '../../src/sim'
import {Fare,jobs} from '../../src/modes/fare'
import {forward} from '../../src/modes/style'
import {bays,direction,distance,orient,point,v} from '../../src/world/streets'
import {createTrack} from '../../src/world'
import {stuntPilot} from './stunts'
import {serviceTicks} from '../../src/modes/service'

const clamp=(x:number,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,x))
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const facing=(c:Car)=>direction(v(0,0,0),forward(c.q))
function pursue(path:V[],limit:number){
  let i=1
  return (c:Car,tick:number)=>{
    const a=neutral()
    if(tick<65)return a
    while(i<path.length-1&&distance(c.p,path[i])<Math.max(5.8,c.speed*.62))i++
    const p=path[i]
    const error=wrap(direction(c.p,p)-facing(c))
    a.steer=clamp(error*2.65+c.omega.y*.17)
    let speed=limit,remaining=distance(c.p,p)
    for(let j=i;j<path.length-1;j++){
      const angle=Math.abs(wrap(direction(path[j-1],path[j])-direction(path[j],path[j+1])))
      if(angle>.24){
        const curveSpeed=Math.min(15,Math.sqrt(58/angle))
        speed=Math.min(speed,Math.sqrt(curveSpeed**2+12*Math.max(0,remaining-11)))
      }
      remaining+=distance(path[j],path[j+1])
    }
    if(remaining<3)return {...a,handbrake:true,brake:c.speed>1?1:0}
    speed=Math.min(speed,Math.sqrt(11*Math.max(0,remaining-2.5)))
    if(Math.abs(error)>.8)speed=Math.min(speed,7)
    if(c.airborne)a.steer=0
    a.throttle=clamp((speed-c.speed)*.7,0)
    a.brake=clamp((c.speed-speed)*.45,0)
    return decode(encode(a))
  }
}

export function optionPilot(option:RouteOption,maxSpeed?:number){
  if(option.id==='valve/stunt')return stuntPilot()
  const limits:Record<string,number>={
    'valve/safe':17,'valve/fast':22,'ferry/safe':18,'ferry/fast':24,'ferry/stunt':20,
    'spices/safe':16,'spices/fast':24,'spices/stunt':21,'film/safe':23,'film/fast':21,'film/stunt':15
  }
  return pursue(option.via,maxSpeed??limits[option.id]??17)
}

export async function testRide(from:number,risk:RouteOption['risk'],maxSpeed?:number){
  const t=createTrack('fare')
  const job=jobs[from]
  const heading=from*Math.PI/2
  const datum=point(bays[from],heading,0,0,.08)
  t.spawn={p:datum,q:orient(heading)}
  const sim=await createPhysics(t),fare=new Fare(t)
  let c=sim.read(),h=fare.initial(),controller:ReturnType<typeof optionPilot>|undefined
  const collisions:string[]=[],choices=new Set<string>()
  const trace:Snapshot[]=[]
  while(h.status==='driving'&&h.tick<job.duration+HZ+serviceTicks&&!h.score){
    const a=controller?controller(c,h.tick):neutral()
    const pre=fare.before(c,a,sim.traffic?.())
    if('recover' in pre&&pre.recover)sim.recover(pre.recover)
    const plan=fare.traffic(h.tick+1)
    c=sim.step('hold' in pre&&pre.hold?{...neutral(),handbrake:true}:pre.neutral?neutral():a,plan)
    const result=fare.advance(c,a)
    if(result.refill)sim.refill()
    h=result.hud
    if(h.routes&&!controller)controller=optionPilot(h.routes.find(r=>r.risk===risk)!,maxSpeed)
    if(h.choice)choices.add(h.choice)
    if(c.impacts.length)for(const hit of c.impacts)if(hit.direct)collisions.push(hit.id)
    if(h.tick%HZ===0&&process.env.DETAIL)trace.push({mode:'fare',car:c,hud:h,traffic:[]})
  }
  sim.dispose()
  if(process.env.DETAIL)for(const r of trace)console.log(r.hud.tick/HZ,r.car.p.x.toFixed(1),r.car.p.z.toFixed(1),r.car.speed.toFixed(1),r.hud.choice,r.hud.routeHint)
  return {id:job.id+'/'+risk,score:h.score,elapsed:h.tick/HZ,damage:c.severity,choices:[...choices],
    events:fare.ledger.map(e=>e.event),hits:[...new Set(collisions)]}
}

if(typeof process!=='undefined'&&process.argv[1]?.endsWith('options.ts')){
  for(const j of jobs)for(const risk of ['safe','fast','stunt'] as const){
    if(process.env.ROUTE&&!(j.id+'/'+risk).includes(process.env.ROUTE))continue
    console.log(JSON.stringify(await testRide(j.from,risk,Number(process.env.ROUTE_SPEED)||undefined)))
  }
}
