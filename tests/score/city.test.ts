import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Run} from '../../src/run'
import {unpack,type Recording} from '../../src/tape'
import {bracket,ladderKey} from '../../src/score/runline'
import {verifyRun} from '../../src/score/verify'
import {Endless} from '../../src/modes/endless'

const recording=(id:string):Recording=>JSON.parse(readFileSync('src/recordings/special-'+id+'.json','utf8'))
test('Tuned setups have distinct local ghosts and never enter shared stock verification',async()=>{
 const tape=recording('garage')
 const stock=bracket('fare',tape.options!)
 const keys=new Set<string>()
 for(const height of [-1,0,1])for(const roll of [-1,0,1])for(const tires of [-1,0,1]){
  const options={...tape.options!,tune:{height,roll,tires}}
  const key=ladderKey(bracket('fare',options))
  assert.equal(key===ladderKey(stock),!height&&!roll&&!tires)
  keys.add(key)
  if(height||roll||tires)await assert.rejects(verifyRun({...tape,options},'untrusted'))
 }
 assert.equal(keys.size,27)
 assert.throws(()=>unpack({...tape,options:{...tape.options!,tune:{height:30,roll:-1,tires:0}}}))
})
for(const name of ['crossover','garage'])test(name+' has a real entrance, clean receiver and paid fare',async()=>{
 const tape=recording(name)
 const run=await Run.start('fare',0,true,tape.options)
 try{
  let air=0,route:string[]=[],cleared=false,garage=false,shutter=false
  for(const a of unpack(tape)){
   const {car:c,hud:h}=run.step(a)
   if(c.airborne)air++
   if(h.stage===0&&h.locked&&h.choice&&route.at(-1)!==h.choice)route.push(h.choice)
   if(c.airborne&&Math.abs(c.p.x)<2&&Math.abs(c.p.z+421)<4&&c.p.y>43)cleared=true
   if(h.diversion?.label==='Sunset Parking'&&h.diversion.active)garage=true
   if(h.smashed?.some(id=>id.includes('/roof/screen/')))shutter=true
   assert(!h.roadReturn&&!c.wreck,'recording had to be rescued')
  }
  const h=run.frame.hud,ledger=(run.rules as Endless).ledger
  assert.equal(h.score,tape.score)
  assert.equal(h.tick,tape.ticks)
  assert(air>180)
  assert.equal(h.deliveries,name==='crossover'?2:1)
  if(name==='crossover'){
   assert(cleared)
   assert.deepEqual(route,['safe','stunt'])
   assert(ledger.some(e=>e.event==='switch'&&e.source==='stunt'))
   assert.equal(ledger.filter(e=>e.event==='sky transfer').length,1)
   assert.equal(ledger.filter(e=>e.event==='alley cut').length,2)
   assert(ledger.some(e=>e.event==='Valet express'))
  }else{
   assert(garage&&shutter)
   assert(ledger.some(e=>e.event==='Sunset Parking'))
  }
 }finally{run.dispose()}
})
