import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {neutral,type Solid,type Track} from '../../src/contracts'
import {createPhysics,profile,type Simulation} from '../../src/sim'
import {vec,identity} from '../../src/sim/math'
import {createYard} from '../../src/yard'

function stage(id:number):Solid[]{
  const z=-30*id, start=z+15, end=z-15
  const a=vec(-7,0,start),b=vec(7,0,start),c=vec(7,0,end),d=vec(-7,0,end)
  const solids:Solid[]=[
    {id:id+'/road',p:vec(0,0,z),size:vec(14,.5,30),q:identity,kind:'road',surface:'asphalt',points:[a,b,c,a,c,d]},
    {id:id+'/wall',p:vec(-7,1,z),size:vec(.5,2,30),q:identity,kind:'wall'},
    {id:id+'/crate',p:vec(id===0?0:5,.4,z-8),size:vec(1,.8,1),q:identity,kind:'prop',family:'crate'},
  ]
  if(!id)solids.push({id:'0/traffic',kind:'traffic',p:vec(5,1,5),size:vec(1.8,1.5,4),q:identity})
  return solids
}

test('S1 three-stage streaming retains ground support and bounds collider and episode sets',async()=>{
 async function drive(reverse:boolean){
  const t:Track={mode:'fare',spawn:{p:vec(0,.04,0),q:identity},solids:stage(0).concat(stage(1))}
  const sim=await createPhysics(t) as Simulation
  const history=[]
  let current=0,spent=false
  const digest=createHash('sha256')
  for(let n=0;n<1200;n++){
   const car=sim.step({...neutral(),throttle:1},[])
   spent||=car.broken.includes('0/crate')
   const next=Math.floor((15-car.p.z)/30)
   assert(!car.wreck&&!car.airborne)
   if(next===current)continue
   assert.equal(next,current+1)
   current=next
   const out=next<2?[]:stage(next-2).map(s=>s.id)
   const add=stage(next+1)
   const before=sim.cell.handle
   sim.stream(reverse?out.reverse():out,reverse?add.reverse():add)
   assert.equal(before,sim.cell.handle)
   assert.equal(sim.solids.size,sim.handles.size)
   assert.equal(sim.solids.size+sim.parts.length,sim.world.colliders.len())
   assert(sim.handles.size<=10)
   if(next>=2){
    assert(!sim.actors.size&&!sim.broken.size&&!sim.breaks.length&&!sim.pendingRemoval.length)
    assert.equal(sim.world.bodies.len(),5)
    assert(![...sim.contacts.pairs.keys()].some(key=>key.includes('/'+(next-2)+'/')))
   }
   const bytes=sim.snapshot()
   const offset=4+new DataView(bytes.buffer).getUint32(0,true)
   const json=JSON.parse(new TextDecoder().decode(bytes.subarray(offset)))
   assert.deepEqual(json.track.solids.map((s:Solid)=>s.id),[...sim.handles.keys()])
   digest.update(bytes)
   history.push({n,current,speed:car.speed,solids:sim.solids.size,pairs:sim.contacts.pairs.size,bytes:bytes.length})
  }
  assert(spent&&current>=6)
  assert.throws(()=>sim.stream([],stage(current)),/Duplicate stream/)
  sim.dispose()
  return {history,sha256:digest.digest('hex')}
 }
 const forward=await drive(false),reverse=await drive(true)
 assert.deepEqual(forward,reverse)
 if(process.env.VRAKE_RECORD_PHYSICS==='1')
  writeFileSync('docs/work/evidence/physics/stream.json',JSON.stringify({profile:profile.id,forward,reverse},null,2)+'\n')
})

test('S2 retiring distant static colliders cannot move a damaged assembly or its released wheel',async()=>{
 const y=createYard()
 y.spawn.p.x=12
 const sim=await createPhysics(y) as Simulation
 let c=sim.read()
 for(let n=0;n<425;n++)c=sim.step({...neutral(),throttle:1},[])
 assert.equal(c.detached?.length,1)
 const wheel=sim.debris[0].body.handle
 sim.stream(['crash','curb'],stage(80))
 assert.deepEqual(c,sim.read())
 assert.equal(sim.debris[0].body.handle,wheel)
 assert(!sim.handles.has('crash')&&sim.handles.has('80/road'))
 sim.dispose()
})
