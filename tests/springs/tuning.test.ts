import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {matrix,drive} from './trial'
import {launch} from './lip'
import {flat,baseline} from './baseline'
import {Simulation,createPhysics} from '../../src/sim'
import {createYard} from '../../src/yard'
import {neutral} from '../../src/contracts'
import {norm} from '../../src/sim/math'

test('The stock garage state matches untouched inputs. Repeating a custom drive reproduces its mechanical state.',async()=>{
 const stock=await baseline(flat())
 const run=(height:number,roll:number,tires:number)=>baseline({...flat(),tune:{height,roll,tires}})
 assert.equal(await run(0,0,0),stock)
 assert.equal(await run(66,.87,NaN),stock)
 const high=await run(1,1,1)
 assert.notEqual(high,stock)
 assert.equal(high,await run(1,1,1))
})

test('Every ride, tread and axle pair settles, stays clear of the road, and changes handling predictably',async()=>{
 const rows=await matrix()
 assert.equal(rows.length,33)
 for(const row of rows){
  assert.equal(row.contacts,4)
  assert(row.scuff<.001&&row.minLoad>=0)
  assert(Math.abs(row.ride-.04*row.height-.02*row.tires)<.002)
  assert(row.lean<10&&row.lean>0)
 }
 for(let i=0;i<27;i+=3){
  assert(rows[i].lean<rows[i+1].lean&&rows[i+1].lean<rows[i+2].lean)
 }
 for(let i=0;i<27;i+=9){
  assert(rows[i].speed>rows[i+3].speed&&rows[i+3].speed>rows[i+6].speed)
 }
 assert.deepEqual(rows[13],await drive({height:0,roll:0,tires:0}))
})

test('The same input trims a flat lip, carries a one-sided launch or catches its rotation',async()=>{
 const flat=await launch(0,-1),side=await launch(.75,0),carry=await launch(.75,-1),catching=await launch(.75,1)
 assert.equal(carry.rollRate,side.rollRate)
 assert.equal(catching.rollRate,side.rollRate)
 assert(flat.angle>=15&&flat.angle<30)
 assert(side.rollRate>2&&side.angle>80)
 assert(carry.angle>side.angle+45)
 assert(Math.abs(catching.end!)<.1&&catching.angle<side.angle*.3)
})

test('Released custom wheels retain their sized collider, mass and momentum',async()=>{
 for(const tires of [-1,1]){
  const track=createYard()
  track.spawn.p.x=12
  track.tune={height:0,roll:0,tires}
  const sim=await createPhysics(track) as Simulation
  try{
   for(let i=0;i<500&&!sim.debris.length;i++)sim.step({...neutral(),throttle:1},[])
   const wheel=sim.debris[0]
   assert(wheel)
   const shape=wheel.collider
   assert(Math.abs(shape.radius()+shape.roundRadius()-(.375+.02*tires))<.0001)
   assert(Math.abs(2*(shape.halfHeight()+shape.roundRadius())-(.225+.02*tires))<.0001)
   assert.equal(wheel.body.mass(),18)
   assert(norm(wheel.release.angularError)<.001&&norm(wheel.release.momentumError)<.001)
  }finally{sim.dispose()}
 }
})
