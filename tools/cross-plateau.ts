import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {Run} from '../src/run'
import {Tape,unpack} from '../src/tape'
import type {Actions,V} from '../src/contracts'
import {stage} from '../src/world/endless'
import {roads} from '../src/plateau/streets'
import {endlessPilot} from '../tests/endless/pilot'
import type {Endless} from '../src/modes/endless'

const options={seed:42,plateau:true,theme:'city',drivetrain:'awd',driver:5} as const
const out=process.argv[2]??'scratch/r16tapes'
mkdirSync(out,{recursive:true})
const s=stage(0,0,options.theme,options.seed)
const from=s.routes.find(r=>r.risk==='safe')!,to=s.routes.find(r=>r.risk==='fast')!
const street=roads(s).find(r=>r.type==='cross'&&r.from===from.risk&&r.to===to.risk)!
const station=street.guide[0].z
const turn=(a:V,b:V,c:V)=>Array.from({length:11},(_,i)=>{
 const u=i/10,t=1-u
 return {x:a.x*t*t+2*b.x*u*t+c.x*u*u,y:b.y,z:a.z*t*t+2*b.z*u*t+c.z*u*u}
})
// Cut two right-angle corners through the open mouths of Station Cut.
// These points inform the input driver only. The mode chooses its own
// pickup, crossing eligibility, active route and destination on every tick.
const start=from.via.find(p=>p.z===station)!,end=to.via.find(p=>p.z===station)!
const dist=27,side=Math.sign(end.x-start.x)
const a={...start,z:start.z+dist},b={...start,x:start.x+side*dist}
const c={...end,x:end.x-side*dist},d={...end,z:end.z-dist}
// Carry a slight inward angle off the blind crest instead of demanding
// a sudden steering correction immediately after the tires settle.
const crest=from.via.find(p=>p.z===-444)!
const approach=from.via.filter(p=>p.z>a.z).map(p=>{
 if(p.z>crest.z+9)return p
 const u=(crest.z+10-p.z)/(crest.z+10-a.z)
 return {...p,x:crest.x+(start.x-crest.x)*u}
})
const via=[...approach,...turn(a,start,b),
 ...street.guide.filter(p=>(p.x-b.x)*side>0&&(c.x-p.x)*side>0),...turn(c,end,d),...to.via.filter(p=>p.z<d.z)]
const path=[{...from,via}]

async function drive(inputs?:Actions[]){
 const run=await Run.start('fare',0,true,options)
 const pilot=endlessPilot(['safe'],false)
 const tape=new Tape('fare',0,true,options)
 const trace=[]
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<11000){
   const prev=run.frame
   const action=inputs?inputs[prev.hud.tick]:pilot({...prev,hud:{...prev.hud,routes:path}})
   const f=run.step(action),{car,hud}=f
   tape.append([action],f)
   if(hud.tick%60===0||prev.hud.choice!==hud.choice||prev.hud.deliveries!==hud.deliveries||
    prev.hud.mistakes!==hud.mistakes||car.impacts.some(h=>h.speed>4)){
    trace.push({tick:hud.tick,p:car.p,speed:car.speed,damage:car.severity,route:hud.choice,
     crossing:hud.crossroad,contacts:car.impacts.map(i=>i.id),input:action})
   }
   if(hud.deliveries&&hud.service?.elapsed===454)break
  }
  const tapeResult=tape.finish(run.frame,false)!
  const {tick,deliveries,score,mistakes,shiftTicks}=run.frame.hud
  return {tape:tapeResult,report:{options,tick,score,deliveries,mistakes,shiftTicks,damage:run.frame.car.severity,ledger:(run.rules as Endless).ledger,trace}}
 }finally{run.dispose()}
}

const {report,tape}=await drive()
writeFileSync(out+'/transfer.json',JSON.stringify(report,null,2))
console.log(report.tick,report.score,report.deliveries,report.damage,report.ledger)
assert.equal(report.deliveries,1)
assert.deepEqual(report.ledger.filter(e=>e.event==='route'||e.event==='switch').map(e=>e.source),['safe','fast'])
assert(report.ledger.some(e=>e.event==='cross street'&&e.source===street.id))
assert(!report.ledger.some(e=>e.event==='road recovery'))
const repeat=await drive(unpack(tape))
assert.deepEqual(repeat.report,report)
assert.deepEqual(repeat.tape,tape)
writeFileSync(out+'/transfer.vrake',JSON.stringify(tape))
