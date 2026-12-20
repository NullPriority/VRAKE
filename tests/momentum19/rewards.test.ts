import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Flight,flushAngle} from '../../src/sim/flight'
import {Rally} from '../../src/sim/rally'
import type {Rail} from '../../src/sim/rail'
import {createPhysics,profile} from '../../src/sim'
import {identity,vec} from '../../src/sim/math'
import {neutral,type Track} from '../../src/contracts'

const rails=Array.from({length:4},()=>({wheel:{contact:true,surface:'asphalt'}})) as unknown as Rail[]
function bankTest(degrees:number,yaw:number=0,impact=10){
 const f=new Flight()
 f.charge=0;f.free=60
 const bank=.27,theta=bank+degrees*Math.PI/180
 f.normal=vec(-Math.sin(bank),Math.cos(bank),0)
 const q={...identity,z:Math.sin(theta/2),w:Math.cos(theta/2)}
 const a={...neutral(),throttle:1}
 for(let tick=60;tick<66;tick++){
  f.update(null!,vec(),q,vec(yaw,0,-20),rails,false,false,tick,impact,true,true)
  f.finish(a,tick,0,0,20,true,true)
 }
 return f
}
test('A flush bank landing returns the full boost, including at 3°, only after stable forward touchdown',()=>{
 assert.equal(flushAngle(3),true)
 assert.equal(flushAngle(3.01),false)
 for(const angle of [-3,0,3]){
  const f=bankTest(angle,0,18)
  assert.equal(f.landing?.grade,'Clean')
  assert.equal(f.charge,1)
  assert.equal(f.surge,profile.course.landingTicks)
 }
 const ordinary=bankTest(5)
 assert.equal(ordinary.landing?.grade,'Clean')
 assert.ok(ordinary.charge>=.5&&ordinary.charge<.51)
 for(const f of [bankTest(0,14),bankTest(10),bankTest(2,0,24)]){
  assert.notEqual(f.landing?.grade,'Clean')
  assert.equal(f.surge,0)
  assert.ok(f.charge<.01)
 }
})
test('A powered arc gets one finite pulse, with no bonus above its speed target or on a repeated nearby exit',()=>{
 const r=new Rally()
 const a={...neutral(),throttle:1}
 const corner=(x:number,yaw=1.3)=>{
  for(let i=0;i<74;i++){
   r.finish(a,vec(x,0,-i*.17),identity,vec(i<60?-9:0,0,-19),vec(0,i<60?-yaw:0),rails,false,true)
  }
 }
 corner(0)
 assert.ok(r.read().perfect)
 assert.ok(r.extraThrust(19)>profile.precision.exitN)
 assert.equal(r.extraThrust(r.target),profile.precision.exitN)
 const wait=()=>{for(let i=0;i<370;i++)r.finish(a,vec(),identity,vec(0,0,-18),vec(),rails,false,true)}
 wait()
 assert.equal(r.extraThrust(19),0)
 corner(1)
 assert.equal(r.pulse,0)
 corner(40,.31)
 assert.ok(r.pulse&&!r.read().perfect)
})
async function slide(plateau:boolean,held:number){
 const track:Track={mode:'fare',endless:true,plateau,spawn:{p:vec(0,.04,0),q:identity},solids:[{
  id:'testbed',kind:'road',p:vec(0,-.5,-125),q:identity,size:vec(100,1,330)}]}
 const sim=await createPhysics(track)
 try{
  let c=sim.read(),entry=0,exit=0,pulse=0,perfect=false,gain=0
  for(let i=1;i<520&&c.speed<22;i++)c=sim.step({...neutral(),throttle:1,kick:i===30},[])
  for(let i=0;i<420;i++){
   const before=c
   c=sim.step({...neutral(),throttle:i<78?.85:i<110?.5:.85,handbrake:i<held,steer:i<78?.85:i<110?-.5:0},[])
   if(!entry&&c.drift?.active)entry=c.speed
   if(c.drift?.boost){
    pulse++;exit=c.speed;perfect||=!!c.drift.perfect
    gain=Math.max(gain,c.boostCharge!-before.boostCharge!)
   }
  }
  return {entry,exit,pulse,perfect,gain}
 }finally{sim.dispose()}
}
test('Rapier corner: powered handbrake exit beats the same controls with the legacy reward',async()=>{
 const control=await slide(false,44),race=await slide(true,44)
 console.log({control,race})
 assert.equal(race.pulse,profile.rally.boostTicks)
 assert.ok(race.perfect&&race.exit>control.exit+1&&race.exit>race.entry)
 assert.ok(race.gain>=profile.course.skillCredit)
})
