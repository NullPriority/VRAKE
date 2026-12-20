import {Run} from '../../src/run'
import {Tape,unpack,ruleId} from '../../src/tape'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {neutral,type Actions} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {stage} from '../../src/world/endless'
import {strict as assert} from 'node:assert'
import type {Endless} from '../../src/modes/endless'

const t=JSON.parse(readFileSync('src/recordings/special-plunge.json','utf8'))
const dir=process.argv[2]??'scratch/r17'
mkdirSync(dir,{recursive:true})
const goal=stage(0,0,'city',42).drop
async function drive(replay?:Actions[]){
 const run=await Run.start(t.mode,0,true,t.options),tape=new Tape(t.mode,0,true,t.options)
 const actions=replay??unpack({...t,rules:ruleId})
 let start=0
 const timeline=[]
 try{
  for(const [i,inp] of actions.entries()){
   const {car:c,hud:h}=run.frame
   let a=inp
   if(!replay){
    if(c.p.z< -645&&h.passenger&&!start){
     // Line up slightly off centre to leave room for the lateral arc.
     const error=(goal.x-1.36-c.p.x)/16-c.v.x/Math.max(1,-c.v.z)
     a={...neutral(),steer:Math.max(-1,Math.min(1,error*1.5)),throttle:Math.max(0,Math.min(1,(26.8-c.speed)*.5))}
     if(c.p.z-goal.z<29)start=i
    }
    if(start){
     const held=i-start<160
     a={...neutral(),handbrake:held,steer:held?1:0,brake:1}
    }
   }
   const action=decode(encode(a))
   const f=run.step(action)
   tape.append([action],f)
   const {car:n,hud:k}=f
   if(n.spinStop)timeline.push({tick:k.tick,phase:n.spinStop.phase,degrees:n.spinStop.degrees,x:n.p.x-goal.x,z:n.p.z-goal.z,speed:n.speed,yaw:n.omega.y})
   if(k.deliveries)break
  }
  const result=tape.finish(run.frame,false)!
  const ledger=(run.rules as Endless).ledger
  assert.equal(run.frame.hud.deliveries,1)
  assert.equal(run.frame.car.severity,0)
  assert.equal(ledger.filter(e=>e.event==='360 stop'&&e.value===360).length,1)
  assert.equal(ledger.filter(e=>e.event==='precision stop'&&e.value===125).length,1)
  return {result,report:{ruleId,timeline,ledger}}
 }finally{run.dispose()}
}
const first=await drive()
assert.deepEqual(first,await drive(unpack(first.result)))
writeFileSync(dir+'/spin.vrake',JSON.stringify(first.result))
writeFileSync(dir+'/spin.json',JSON.stringify(first.report,null,1))
console.log('Verified',first.result.ticks,first.result.score,first.report.timeline.find(f=>f.phase==='stopped'))
