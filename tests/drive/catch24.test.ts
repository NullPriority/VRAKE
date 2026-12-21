import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPhysics} from '../../src/sim'
import {createYard} from '../../src/yard'
import {neutral} from '../../src/contracts'
import {encode,decode} from '../../src/codec'

async function trial(side:number,counter:number,hold:number){
 const t=createYard()
 t.mode='fare';t.plateau=t.endless=true;t.drivetrain='rwd'
 t.solids=t.solids.filter(s=>s.id==='testbed')
 t.solids[0].size.x=320
 const sim=await createPhysics(t)
 try{
  let c=sim.read()
  for(let i=0;i<550&&c.speed<17;i++)c=sim.step({...neutral(),throttle:1},[])
  let entry=0,peak=0,lock=0,front=0,steer=0
  for(let i=-86;i<125;i++){
   if(i===0)entry=side*(c.drift?.slip??0)
   const handbrake=i>=0&&i<hold
   const a={...neutral(),steer:side*(i<0?.88:i<83?-counter:0),throttle:i<0?1:.45,handbrake}
   c=sim.step(decode(encode(a)),[])
   if(i<0)continue
   peak=Math.max(peak,Math.abs(c.drift?.slip??0))
   if(handbrake&&c.wheels.slice(2).every(w=>w.locked))lock++
   if(c.wheels.slice(0,2).some(w=>w.locked))front++
   if(i===19)steer=side*c.wheels[0].steer
  }
  return {entry,peak,lock,front,steer,final:side*(c.drift?.slip??0),speed:c.speed}
 }finally{sim.dispose()}
}
test('An opposite input during a mid-slide tap can catch either side without automatic steering',async()=>{
 for(const side of [1,-1]){
  const tap=await trial(side,.56,14),coast=await trial(side,0,14),held=await trial(side,.56,54)
  console.log({side,tap,coast,held})
  assert.equal(tap.front,0)
  assert.equal(tap.lock,14)
  assert(Math.abs(coast.steer)<.03)
  assert(tap.entry>9&&tap.steer>.16)
  assert(tap.peak<coast.peak&&tap.peak<held.peak)
  assert(Math.abs(tap.final)<8&&tap.speed>14)
 }
})
