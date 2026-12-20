import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {Run} from '../src/run'
import {decode,encode} from '../src/codec'
import {Tape,unpack,type Recording} from '../src/tape'
import {type Actions,type Snapshot} from '../src/contracts'
import type {Streets} from '../src/world/streets'
import {pilot} from '../tests/world/drive'
import {circuitPilot} from '../tests/world/circuit'

const dir=process.argv[2]||'docs/work/evidence/integration'
mkdirSync(dir,{recursive:true})
const save=(path:string,data:unknown)=>writeFileSync(dir+'/'+path,JSON.stringify(data))
function checkpoint(run:Run){
 const hash=createHash('sha256')
 hash.update(run.sim.snapshot!())
 hash.update(JSON.stringify(run.rules,(_,v)=>v instanceof Set?[...v]:v instanceof Map?[...v.entries()]:v))
 hash.update(JSON.stringify(run.frame))
 return hash.digest('hex')
}
async function simulate(mode:'fare'|'descent',playback?:Recording){
 const run=await Run.start(mode),tape=new Tape(mode,0)
 const input=playback?unpack(playback):null
 tape.append([],run.frame)
 const checks=[],cost=[],milestones:Snapshot[]=[]
 const taxi=circuitPilot()
 let minUp=1,maxRoll=0
 while(run.frame.hud.status==='driving'&&run.frame.hud.tick<run.frame.hud.limit){
  const {car,hud}=run.frame
  let a:Actions
  if(input)a=input[hud.tick]
  else if(mode==='fare')a=taxi(run.frame)
  else a=pilot(run.track as Streets,car,hud.tick)
  a=decode(encode(a))
  const start=performance.now()
  const frame=run.step(a)
  cost.push(performance.now()-start)
  tape.append([a],frame)
  const {q,omega,airborne}=frame.car
  if(airborne){
   minUp=Math.min(minUp,1-2*(q.x*q.x+q.z*q.z))
   maxRoll+=-(2*(q.x*q.z+q.w*q.y)*omega.x+2*(q.y*q.z-q.w*q.x)*omega.y+(1-2*(q.x*q.x+q.y*q.y))*omega.z)*180/Math.PI/120
  }
  if(frame.hud.tick%600===0||frame.hud.status!=='driving')checks.push({tick:frame.hud.tick,sha256:checkpoint(run)})
  if(frame.hud.tick%1200===0||frame.hud.status!=='driving'||frame.hud.score>hud.score||!!frame.hud.passenger!==!!hud.passenger)milestones.push(frame)
 }
 const recording=tape.finish(run.frame,false)!
 const end=run.frame
 cost.sort((a,b)=>a-b)
 const stats={p50:cost[Math.floor(.5*cost.length)],p95:cost[Math.floor(.95*cost.length)],p99:cost[Math.floor(.99*cost.length)],max:cost.at(-1)}
 run.dispose()
 return {checks,end,recording,milestones,minUp,maxRoll,stats}
}
for(const mode of ['descent','fare'] as const){
 const {checks,end,recording,milestones,minUp,maxRoll,stats}=await simulate(mode)
 console.log(mode,end.hud.status,end.hud.tick,end.hud.score,minUp,maxRoll,stats)
 assert.equal(end.hud.status,'finished')
 if(mode==='descent')assert(end.hud.tick>=7200&&end.hud.tick<=10800)
 else {assert(end.hud.score>2000&&(end.hud.deliveries??0)>=3);assert.equal(end.hud.tick,10800)}
 save(mode+'.vrake',recording)
 const second=await simulate(mode,recording)
 assert.deepEqual(second.checks,checks)
 assert.deepEqual(second.end,end)
 save(mode+'-replay.json',{ruleId:recording.rules,checks,scope:'Node, same locked WASM, new world from tick zero, complete physics + enumerable rules + frame at each checkpoint',tickMs:stats,milestones,minUp,rollDegrees:maxRoll})
 console.log(mode,'matched',checks.length,'state checkpoints')
}
