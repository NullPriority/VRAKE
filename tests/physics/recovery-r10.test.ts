import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {neutral,HZ} from '../../src/contracts'
import {Run} from '../../src/run'
import {createPhysics,Simulation} from '../../src/sim'
import {identity,invert,rotate,vec,norm,sub} from '../../src/sim/math'
import {createYard,yardRules} from '../../src/yard'
import {trials,strike} from './strikes'

test('free carriage strikes select the correct panel, normal and direction of drag',async()=>{
 const samples=new Map<string,Awaited<ReturnType<typeof strike>>>()
 for(const name in trials){
  const sample=await strike(name)
  assert.equal(sample.first,61)
  assert.equal(sample.car.sections!.length,19)
  assert(sample.car.dents!.length>0)
  for(const d of sample.car.dents!){
   assert(Math.abs(norm(d.n)-1)<.0001&&d.depth>0&&d.depth<=.26&&norm(d.shear)<=1.0001)
  }
  samples.set(name,sample)
 }
 const get=(name:string)=>samples.get(name)!.car
 const wear=(name:string,i:number)=>get(name).sections![i]
 for(const [name,hit,clean] of [
  ['left nose',0,1],['right nose',1,0],['right door',9,8],['left door',8,10],
  ['left rear door',10,8],['left tail',5,4],['left roof',17,18],
  ['rear screen',14,13],['left sill',15,16],['right quarter',1,4]
 ] as const){
  assert(wear(name,hit)>.2&&wear(name,clean)<.015,name)
 }
 const door=(name:string)=>get(name).dents!.find(d=>d.section===8)!
 assert(door('front to rear').shear.z>.98&&door('rear to front').shear.z<-.98)
 assert(door('left door').depth>door('front to rear').depth*1.6)
 assert.deepEqual(await strike('left nose'),samples.get('left nose'))
})

test('severe left sill strike changes only the left physical boundary',async()=>{
 const [target,v,size]=trials['left sill']
 const y=createYard()
 y.solids.push({kind:'traffic',id:'sled',velocity:v,size,p:sub(target,vec(v.x/2,0,0)),q:identity})
 const s=await createPhysics(y) as Simulation
 try{
  const edges=()=>{
   const c=s.parts[0].shape
   const x=rotate(invert(s.cell.rotation()),sub(c.translation(),s.cell.translation())).x
   const w=c.halfExtents()!.x+c.roundRadius()!
   return [x-w,x+w]
  }
  const before=edges()
  for(let i=0;i<128;i++)s.step(neutral(),[])
  const after=edges()
  assert(after[0]-before[0]>.02&&Math.abs(before[1]-after[1])<.0001)
 }finally{s.dispose()}
})

test('wheel loss persists until service, which restores only two sections on delivery three',async()=>{
 const y=createYard()
 y.spawn.p.x=12
 const s=await createPhysics(y) as Simulation
 try{
  for(let i=0;i<480;i++)s.step({...neutral(),throttle:1},[])
  const hit=s.read()
  assert.equal(hit.detached?.length,1)
  assert(hit.wheels[1].failed&&hit.dents!.length>=3&&!hit.wreck)
  s.recover({p:vec(-35,.04,0),q:identity})
  assert.deepEqual(s.read().dents,hit.dents)
  // Only delivery events are a fixture. The damaged car, repair, mass and
  // wheel travel use the same physics and Run.step as a complete shift.
  const rule=yardRules()
  let deliveries=0
  rule.advance=()=>({hud:{...rule.initial(),deliveries:++deliveries},refill:true})
  const drive=new Run(y,s,rule)
  for(let i=0;i<2;i++){
   const {car}=drive.step(neutral())
   assert.equal(car.repaired!.length,0)
   assert(car.wheels[1].failed)
  }
  const {car}=drive.step(neutral())
  assert.equal(car.repaired!.length,2)
  assert.equal(car.repaired![0],1)
  assert.equal(car.detached!.length,0)
  assert(!car.wheels[1].failed)
  assert.equal(s.rails[1].body.mass(),100)
  assert.equal(s.rails[1].rest,0)
  assert.equal(car.sections![1],0)
  const preserved=hit.dents!.filter(d=>!car.repaired!.includes(d.section))
  assert(preserved.length>0)
  assert.deepEqual(car.dents,preserved)
  for(let i=0;i<300;i++)s.step({...neutral(),throttle:1},[])
  assert(s.read().wheels.every(w=>w.contact)&&s.read().speed>12)
 }finally{s.dispose()}
})

for(const upsideDown of [true,false])test(upsideDown?'rock from roof with torque and no pose reset':'survive two full turns with persistent damage and accelerate',async()=>{
 const y=createYard()
 y.spawn={p:vec(-33,upsideDown?1.55:2,0),q:upsideDown?{x:0,y:0,z:1,w:0}:identity}
 const s=await createPhysics(y) as Simulation
 try{
  if(!upsideDown)for(const b of [s.cell,...s.rails.map(x=>x.body)]){
   b.setAngvel(vec(0,0,9),true);b.setLinvel(vec(-12,1,-6),true)
  }
  let active=false,turn=0,last=s.read()
  for(let i=0;i<1600;i++){
   const c=s.step({...neutral(),recover:upsideDown&&i>=270&&i<1100,throttle:i>=1100?1:0},[])
   active||=s.righting.remaining>0
   assert(norm(sub(last.p,c.p))<.35)
   turn+=rotate(invert(c.q),c.omega).z/HZ
   last=c
  }
  assert.equal(active,upsideDown)
  assert(Math.abs(turn-(upsideDown?1:4)*Math.PI)<.24)
  assert(!last.wreck&&last.wheels.every(w=>w.contact)&&last.speed>24)
  if(!upsideDown)assert(last.dents!.length>0)
 }finally{s.dispose()}
})

