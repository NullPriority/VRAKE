import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {Snapshot} from '../../src/contracts'
import {Trail,bracket,unique} from '../../src/score/runline'
import {challenge,grid} from '../../server/challenge'
import {ruleId} from '../../src/tape'
import {verifyRun} from '../../src/score/verify'
import {readFileSync} from 'node:fs'
const options={seed:42,drivetrain:'awd' as const}
const run=(mode:'descent'|'fare',tick:number,score:number):Snapshot=>({
 mode,hud:{tick,score,stage:0,status:tick?'finished':'driving',endless:mode==='fare',deliveries:Number(tick>0)},
 car:{p:{x:tick/5,y:0,z:-tick},q:{x:0,y:0,z:0,w:1}}
} as Snapshot)
function drive(mode:'descent'|'fare',tick:number,score:number){
 const track=new Trail()
 track.append(run(mode,0,0))
 for(let i=1;i<tick;i++)track.append(run(mode,i,0))
 return track.finish(run(mode,tick,score),options,mode+tick+'-'+score)
}
test('Clock samples remain ordered across a stage switch, including last tick',()=>{
 const trail=new Trail()
 const s=run('fare',0,0)
 for(let i=0;i<=24;i++){
  s.hud.tick=i
  if(i===13)s.hud.stage=1
  if(i===15)s.hud.score=75
  trail.append(s)
 }
 assert.deepEqual(trail.poses.map(p=>p[0]),[0,12,13,15,24])
 assert.throws(()=>trail.finish(s,options,'zero'))
 s.hud.deliveries=1;s.hud.sandbox=true
 assert.throws(()=>trail.finish(s,options,'free'))
})
test('Fare orders by banked points, Descent by finish time, and other seed, class or map runs stay out',()=>{
 for(const mode of ['descent','fare'] as const){
  const fast=drive(mode,73,940),high=drive(mode,110,1300)
  const rank=unique([high,fast,high,{...fast,id:'a',theme:'snow'},{...high,id:'b',seed:28},{...fast,id:'c',drive:'rwd'}],bracket(mode,options))
  assert.deepEqual(rank,mode==='fare'?[high,fast]:[fast,high])
  assert.equal(fast.poses.at(-1)![0],73)
 }
})
test('Shared submission only accepts the pinned grid and throws away client points, timestamps, poses and extra settings',()=>{
 const key=grid('fare','city','awd')
 const body={mode:'fare',theme:'city',seed:42,drive:'awd',driver:0,ticks:2400,rules:ruleId,inputs:Buffer.alloc(2400*11).toString('base64'),score:99999,poses:[[1]],sandbox:true}
 const tape=challenge(body,key)
 assert.equal(challenge({...body,driver:8},key).options?.driver,8)
 assert.equal(tape.alias,undefined)
 assert.equal(challenge({...body,alias:'   Jack   O-2_   '},key).alias,'Jack O-2_')
 for(const alias of ['','  ','--_','🚗','<b>','bad\nname',null,2,['Max'],'a'.repeat(17)])assert.throws(()=>challenge({...body,alias},key))
 assert.equal(tape.score,0)
 assert.equal(tape.poses.length,0)
 assert.equal(tape.options?.sandbox,undefined)
 for(const bad of [{ticks:100},{ticks:1e7},{seed:9},{driver:9},{drive:'rwd'},{theme:'snow'},{rules:'other'},{inputs:'a'}])assert.throws(()=>challenge({...body,...bad},key))
})
test('A fresh solve of uploaded controls recovers the real fare value and ignores an invented total',async()=>{
 const t=JSON.parse(readFileSync('src/recordings/special-red.json','utf8'))
 const actual=await verifyRun({...t,score:1234567,poses:[[0,-1e9]]},'proof')
 assert.equal(actual.score,t.score)
 assert.equal(actual.deliveries,1)
 assert.equal(actual.ticks,t.ticks)
 assert.equal(actual.poses[0][1],0)
 await assert.rejects(()=>verifyRun({...t,options:{...options,sandbox:true}},'free'))
})
