import {Run} from '../../src/run'
import {stage} from '../../src/world/endless'
import type {PlateauRoad} from '../../src/plateau/geometry'
import {Tape,unpack} from '../../src/tape'
import {endlessPilot} from '../endless/pilot'
import {decode,encode} from '../../src/codec'
import type {Actions} from '../../src/contracts'
import type {Endless} from '../../src/modes/endless'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const options={plateau:true,seed:42,drivetrain:'awd' as const,theme:'city' as const}
const route=stage(0,0,'city',42)
const cut=(route.features! as PlateauRoad[]).find(f=>f.type==='cut')!
const via=route.routes[0].via
const smooth=(a:number)=>{const t=Math.min(1,Math.max(0,a));return t*t*(3-2*t)}
const plan=via.filter(p=>p.z> -210).map(p=>({...p,x:p.x+26*smooth((-p.z-157)/53)}))
plan.push(...cut.guide,...via.filter(p=>p.z< -444).map(p=>({...p,x:p.x+26*(1-smooth((-p.z-444)/50))})))
const max=Number(process.env.MAX??29)
// Only the pilot sees this choice of waypoint list. The game consumes
// quantized controller input, and the second run consumes just that tape.
const events=async (input?:Actions[])=>{
 const game=await Run.start('fare',0,true,options)
 const pilot=endlessPilot(['safe'],false,{corner:8,max,brake:6.8,alley:21,look:.68,stop:7,center:0})
 const tape=new Tape('fare',0,true,options)
 const trace=[];let duration=0,peak=0
 try{
  while(game.frame.hud.tick<8300&&game.frame.hud.status==='driving'){
   const frame=game.frame,h=frame.hud
   const a=input?input[h.tick]:pilot({...frame,hud:{...h,routes:h.routes?.map(r=>r.risk==='safe'?{...r,via:plan}:r)}})
   if(!a)break
   const next=game.step(decode(encode(a)))
   tape.append([a],next)
   const c=next.car,t=next.hud.tick
   if(c.airborne&&c.p.z< -275&&c.p.z> -418)duration++
   peak=Math.max(peak,c.severity)
   if(t%120===0||c.airborne!==frame.car.airborne||c.landing?.tick===t||next.hud.deliveries!==h.deliveries||next.hud.roadReturn===t){
    const p=[t,...[c.p.x,c.p.y,-c.p.z,c.speed,c.v.y,c.severity].map(x=>+x.toFixed(3)),c.airborne?'air':'',c.landing?.tick===t?c.landing.grade:'',next.hud.message]
    trace.push(p)
    if(!input)console.log(...p)
   }
   if(next.hud.deliveries)break
  }
  const record=tape.finish(game.frame,false)!
  return {record,report:{duration,peak,delivered:game.frame.hud.deliveries,trace,ticks:game.frame.hud.tick,score:game.frame.hud.score,ledger:(game.rules as Endless).ledger}}
 }finally{game.dispose()}
}
const first=await events()
console.log(first.report.peak,first.report.duration,first.report.delivered,first.report.ticks,first.report.score)
if(!process.env.PROBE){
 assert.equal(first.report.delivered,1)
 assert(first.report.duration>180&&first.report.ledger.some(row=>row.event==='Gullwing Gap'))
 assert(!first.report.ledger.some(row=>row.event==='road recovery'))
 const replay=await events(unpack(first.record))
 assert.deepEqual(first,replay)
 const dir=process.argv[2]??'scratch/r16tapes'
 mkdirSync(dir,{recursive:true})
 writeFileSync(dir+'/drop.vrake',JSON.stringify(first.record))
 writeFileSync(dir+'/drop.json',JSON.stringify(first.report,null,2))
}
