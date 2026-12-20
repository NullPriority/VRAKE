import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Run} from '../src/run'
import {encode,decode} from '../src/codec'
import {Tape,unpack} from '../src/tape'
import type {Actions} from '../src/contracts'
import {endlessPilot} from '../tests/endless/pilot'
import {PassengerDirector} from '../src/dialogue/dispatch'
const out=process.argv[2]||'docs/work/evidence/integration'
mkdirSync(out,{recursive:true})
async function drive(inputs?:Actions[]){
 const run=await Run.start('fare',0,true),pilot=endlessPilot()
 const tape=new Tape('fare',0,true),voice=new PassengerDirector()
 const checks=[],events=[],quotes=[]
 let last=''
 try{
  while(run.frame.hud.status==='driving'&&(run.frame.hud.stage??0)<4&&run.frame.hud.tick<24000){
   const a=inputs?inputs[run.frame.hud.tick]:decode(encode(pilot(run.frame)))
   const frame=run.step(a), h=frame.hud
   tape.append([a],frame)
   const q=voice.step(frame)
   if(q)quotes.push(q)
   const phase=[h.stage,h.rider,h.service?.phase,h.choice,h.score,h.mistakes].join('/')
   if(last!==phase){
    events.push({tick:h.tick,stage:h.stage,passenger:h.passenger,service:h.service?.phase,choice:h.choice,seconds:h.legTicks!/120,mistakes:h.mistakes,score:h.score,loaded:run.track.solids.length})
    last=phase
   }
   if(h.tick%1200===0||h.stage===4)checks.push({tick:h.tick,sha256:createHash('sha256').update(run.sim.snapshot!()).update(JSON.stringify(h)).digest('hex')})
  }
  const recording=tape.finish(run.frame,false)!
  console.log(recording.ticks,recording.score,'points',run.frame.hud.deliveries,'jobs',run.frame.hud.status)
  assert.equal(run.frame.hud.status,'driving');assert.equal(run.frame.hud.stage,4)
  return {recording,checks,events,quotes}
 }finally{run.dispose()}
}
const {recording,checks,events,quotes}=await drive()
writeFileSync(out+'/endless.vrake',JSON.stringify(recording))
const second=await drive(unpack(recording))
assert.deepEqual(checks,second.checks)
assert.deepEqual(events,second.events)
writeFileSync(out+'/endless-run.json',JSON.stringify({events,checks,quotes},null,2))
console.log('Verified',checks.length,'snapshots and',events.length,'job changes. Voice triggers',quotes.map(q=>q.id))
