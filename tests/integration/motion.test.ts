import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {Motion} from '../../src/interpolation'
import {Run} from '../../src/run'
import {neutral,HZ,type Snapshot} from '../../src/contracts'

test('144 Hz camera sampling reduces held positions without writing back to the 120 Hz solver',async()=>{
 const run=await Run.start('yard')
 try{
  const m=new Motion()
  for(let j=0;j<80;j++)run.step({...neutral(),throttle:1})
  m.reset(run.frame,true)
  const dt=1/144
  let last=run.frame.car.p.z,raw=last,same=0,held=0
  for(let i=1;i<=288;i++){
   const due=80+Math.floor(i*HZ/144)
   while(run.frame.hud.tick<due)m.push(run.step({...neutral(),throttle:1}))
   const snap=JSON.stringify(run.frame)
   const visible=m.sample(dt,run.frame)
   const z=visible.car.p.z
   if(run.frame.car.p.z===raw)same++
   if(z===last)held++
   assert(z>=run.frame.car.p.z-1e-8&&z<=last+1e-8)
   assert(m.time<=due&&m.time>=due-4)
   assert.equal(JSON.stringify(run.frame),snap)
   last=z;raw=run.frame.car.p.z
  }
  assert(same>=47&&held<5)
 }finally{run.dispose()}
})

test('interpolation follows short wheel rotation, does not repeat impacts and snaps after recovery',async()=>{
 const run=await Run.start('yard')
 try{
  const m=new Motion()
  const a:Snapshot=structuredClone(run.frame),b=structuredClone(a)
  a.car.wheels[0].spin=Math.PI*2-.08;b.car.wheels[0].spin=.08
  b.hud.tick=1
  b.car.impacts=[{id:'rail',direct:true,point:b.car.p,impulse:31,speed:7}]
  m.reset(a,true);m.push(b)
  const half=m.sample(.5/HZ,b)
  assert(Math.abs(Math.cos(half.car.wheels[0].spin)-1)<.001)
  assert.equal(half.car.impacts.length,0)
  assert.equal(m.sample(1/HZ,b).car.impacts.length,1)
  assert.equal(m.sample(1/HZ,b).car.impacts.length,0)
  const recovered=structuredClone(b)
  recovered.hud.tick=2;recovered.car.p.x=7
  m.push(recovered)
  assert.equal(m.sample(1/HZ,recovered).car.p.x,7)
 }finally{run.dispose()}
})
