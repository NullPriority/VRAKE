import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {createPhysics,Simulation} from '../../src/sim'
import {neutral,HZ,type Track} from '../../src/contracts'
import {identity,vec,dot,rotate} from '../../src/sim/math'

async function wall(side:number,closing:number){
 const t:Track={mode:'fare',endless:true,spawn:{p:vec(0,.05,0),q:identity},solids:[
  {kind:'road',surface:'asphalt',p:vec(0,-.5,-60),q:identity,size:vec(160,1,240),id:'apron'},
  {id:'shop',kind:'wall',family:'facade',p:vec(side*5,10,-50),size:vec(3,25,180),q:identity}
 ]}
 const s=await createPhysics(t) as Simulation
 const hits=[],velocities=[]
 try{
  // Offset the whole assembly four metres above the landing. The solver
  // sees a ballistic side strike with no direction input or reverse gear.
  for(const b of [s.cell,...s.rails.map(r=>r.body)]){
   const p=b.translation()
   b.setTranslation({...p,y:p.y+4},true)
   b.setLinvel(vec(side*closing,-1,-21),true)
  }
  s.world.propagateModifiedBodyPositionsToColliders()
  let minUp=1
  for(let i=1;i<=2.5*HZ;i++){
   const c=s.step(neutral(),[])
   minUp=Math.min(minUp,rotate(c.q,vec(0,1,0)).y)
   if(c.rebound?.tick===i)hits.push({hit:c.rebound,air:c.airborne,dy:c.v.y,impacts:c.impacts})
   if(c.rebound&&i===c.rebound.tick+5)velocities.push(dot(c.rebound.normal,c.v))
  }
  const end=s.read()
  return {hits,velocities,end,minUp}
 }finally{s.dispose()}
}
test('Each building face reflects inward, takes speed out and does not erase falling velocity',async()=>{
 for(const k of [-1,1]){
  const {hits,velocities,end,minUp}=await wall(k,9)
  assert.equal(hits.length,1)
  const strike=hits[0]
  assert(strike.air&&strike.impacts.some(e=>e.id==='shop'))
  assert(strike.hit.normal.x*k<-.98)
  assert(strike.dy<-2&&strike.hit.incoming>7&&strike.hit.outgoing>2)
  assert(strike.hit.after<strike.hit.before*.92&&strike.hit.after>strike.hit.before*.5)
  assert(velocities[0]>1)
  assert(!end.wreck&&end.p.x*k<1&&end.p.z< -27&&end.speed>5)
  assert(end.wheels.filter(w=>w.contact).length>=3&&minUp>.72)
  assert(end.landing?.grade!=='Clean'&&!end.flowBoost)
 }
})
test('The same glancing contact is repeatable. A clear line has no side impulse',async()=>{
 const a=await wall(1,7)
 assert.deepEqual(a,await wall(1,7))
 const clear=await wall(1,0)
 assert(!clear.hits.length&&Math.abs(clear.end.p.x)<.05)
})

test('The recovery input can back away from a real obstruction but cannot propel a parked car on an open road',async()=>{
 async function stopped(hit:boolean){
  const t:Track={mode:'fare',endless:true,spawn:{p:vec(0,.04,0),q:identity},solids:[
   {kind:'road',surface:'asphalt',p:vec(0,-.5,0),q:identity,size:vec(60,1,60),id:'parking'}]}
  if(hit)t.solids.push({kind:'wall',family:'facade',p:vec(0,8,-3.23),size:vec(20,20,2),q:identity,id:'corner'})
  const s=await createPhysics(t)
  try{
   let held=false
   for(let i=0;i<160;i++){
    const c=s.step({...neutral(),recover:i>=36},[])
    held||=!!c.recovery
   }
   return {held,c:s.read()}
  }finally{s.dispose()}
 }
 const open=await stopped(false),wall=await stopped(true)
 assert(open.c.speed<.12&&!open.held)
 assert(wall.held&&wall.c.p.z>1)
})
