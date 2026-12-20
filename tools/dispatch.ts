import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Run} from '../src/run'
import {encode,decode} from '../src/codec'
import {Tape,unpack} from '../src/tape'
import {HZ,type Actions} from '../src/contracts'
import {endlessPilot,showcaseOrder,sidewaysPilot} from '../tests/endless/pilot'
import {PassengerDirector} from '../src/dialogue/dispatch'
const out=process.argv[2]||'docs/work/evidence/integration'
const sideways=process.argv[3]==='sideways'
const name=sideways?'sideways':'endless'
const order=sideways?['safe']:showcaseOrder
mkdirSync(out,{recursive:true})
async function drive(inputs?:Actions[]){
 const run=await Run.start('fare',0,true),pilot=sideways?sidewaysPilot():endlessPilot()
 const tape=new Tape('fare',0,true),voice=new PassengerDirector()
 const checks=[],events=[],quotes=[],landings=[]
 const committed:string[]=[]
 const jobs=order.length
 let last=''
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<600*HZ){
   const a=inputs?inputs[run.frame.hud.tick]:decode(encode(pilot(run.frame)))
   assert(a&&!a.recover&&!a.trim&&!a.clamp)
   const previous=run.frame.hud
   const frame=run.step(a), h=frame.hud
   tape.append([a],frame)
   if(!previous.locked&&h.locked)committed.push(h.choice!)
   if(frame.car.landing?.tick===h.tick)landings.push({stage:h.stage,choice:h.choice,...frame.car.landing})
   const q=voice.step(frame)
   if(q)quotes.push(q)
   const phase=[h.stage,h.rider,h.service?.phase,h.choice,h.locked,h.score,h.mistakes].join('/')
   if(last!==phase){
    events.push({tick:h.tick,stage:h.stage,originX:h.stageX,nextX:h.nextX,locked:h.locked,passenger:h.passenger,service:h.service?.phase,
     choice:h.choice,seconds:h.legTicks!/HZ,mistakes:h.mistakes,score:h.score,loaded:run.track.solids.length})
    last=phase
   }
   // Complete the final empty drive as well. The next passenger must
   // actually start boarding, so a missed connector fails this check.
   const done=h.stage===jobs&&h.service?.phase==='boarding'
   if(h.tick%(10*HZ)===0||done)checks.push({tick:h.tick,sha256:createHash('sha256').update(run.sim.snapshot!()).update(JSON.stringify(h)).digest('hex')})
   if(done)break
  }
  const recording=tape.finish(run.frame,false)!
  console.log(recording.ticks,recording.score,'points',run.frame.hud.deliveries,'jobs',run.frame.hud.status)
  assert.equal(run.frame.hud.status,'driving')
  assert.equal(run.frame.hud.stage,jobs)
  assert.equal(run.frame.hud.deliveries,jobs)
  assert.equal(run.frame.hud.service?.phase,'boarding')
  assert.deepEqual(committed,order)
  assert.equal(landings.length,sideways?2:4)
  assert(landings.every(l=>l.grade==='Clean'))
  const ledger='ledger' in run.rules?run.rules.ledger:undefined
  assert(Array.isArray(ledger))
  assert(ledger.some(e=>e.event==='Roll'))
  if(sideways)assert(ledger.some(e=>e.event==='Sideways launch'))
  return {recording,checks,events,quotes,landings,ledger}
 }finally{run.dispose()}
}
const {recording,checks,events,quotes,landings,ledger}=await drive()
const second=await drive(unpack(recording))
assert.deepEqual(checks,second.checks)
assert.deepEqual(events,second.events)
assert.deepEqual(landings,second.landings)
assert.deepEqual(ledger,second.ledger)
assert.deepEqual(recording,second.recording)
writeFileSync(out+'/'+name+'.vrake',JSON.stringify(recording))
writeFileSync(out+'/'+name+'-run.json',JSON.stringify({events,checks,quotes,landings,ledger},null,2)+'\n')
console.log('Verified',checks.length,'snapshots and',events.length,'job changes. Voice triggers',quotes.map(q=>q.id))
