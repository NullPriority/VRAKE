import { neutral,HZ,type Car } from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {createPhysics} from '../../src/sim'
import {createRules,createTrack} from '../../src/world'
import {at,location,v,direction,type Streets} from '../../src/world/streets'
import {forward} from '../../src/modes/style'
const clip=(n:number,min=0)=>Math.max(min,Math.min(1,n))
export function pilot(t:Streets,c:Car,tick:number){
  const input=neutral()
  const loc=location(t,c.p)
  const future=at(t,loc.s+Math.max(9,.67*c.speed),.1)
  const h=direction(v(0,0,0),forward(c.q))
  const error=direction(c.p,future.p)-h
  const turn=Math.atan2(Math.sin(error),Math.cos(error))
  input.steer=clip(turn*3.3+c.omega.y*.14,-1)
  let target=25
  for(let k=0;k<55;k+=4){
    const sample=at(t,loc.s+k)
    if(sample.l.bend)target=Math.min(target,Math.sqrt(15.5**2+2*7*k))
  }
  if(t.mode==='fare'){
    if(tick<HZ*.65)return neutral()
    input.steer=clip(-c.p.x*.15-h*1.4,-1)
    target=Math.min(19,Math.sqrt(2*7*Math.max(0,124+c.p.z)))
    if(target<.5)return {...neutral(),handbrake:true}
  }
  input.throttle=clip((target-c.speed)*.7)
  input.brake=clip((c.speed-target)*.5)
  return input
}

export async function measure(mode:'descent'|'fare'){
  const t=createTrack(mode),sim=await createPhysics(t),rules=createRules(t)
  let c=sim.read(),hud=rules.initial()
  const record=[]
  for(let i=0;i<hud.limit;i++){
    const a=decode(encode(pilot(t,c,i)))
    const pre=rules.before?.(c,a,sim.traffic?.())
    if(pre?.recover)sim.recover(pre.recover)
    c=sim.step(pre?.neutral?neutral():a,rules.traffic(i+1))
    const response=rules.advance(c,a)
    hud=response.hud
    if(response.refill)sim.refill()
    if(i%HZ===0||hud.status!=='driving'||response.refill||c.impacts.some(j=>j.speed>6)){
      const row={tick:i+1,x:c.p.x,y:c.p.y,z:c.p.z,mps:c.speed,air:c.airborne,damage:c.damage,
        message:hud.message,score:hud.score,impacts:c.impacts.map(j=>j.id)}
      if(!process.env.SILENT)console.log((i/HZ).toFixed(2),c.p.x.toFixed(1),c.p.z.toFixed(1),c.speed.toFixed(1),c.severity.toFixed(2),hud.message,row.impacts)
      record.push(row)
    }
    if(hud.status!=='driving'||response.refill)break
  }
  sim.dispose()
  return {mode,elapsed:hud.tick/HZ,score:hud.score,status:hud.status,record}
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('drive.ts')){
  for(const mode of ['fare','descent'] as const){
    const run=await measure(mode)
    if(process.env.SILENT)console.log(JSON.stringify(run))
  }
}
