import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group} from 'three/webgpu'
import {HZ,neutral,type Car,type Track} from '../../src/contracts'
import {flowStage,flowTargets,setupFlow} from '../../src/flow'
import {mountTraffic} from '../../src/flow/render'
import {Run,trackFor} from '../../src/run'
import {trafficCatalog,type TrafficFamily} from '../../src/traffic/catalog'
import {createPhysics} from '../../src/sim'
import {createEndlessTrack,createTrack} from '../../src/world'
import {spacing,stage,streetPoint} from '../../src/world/endless'
import {distance,trafficAt} from '../../src/world/streets'

const actors=(t:Track)=>t.solids.filter(s=>s.kind==='traffic')

test('Schedules are seed-bound, repeatable out of order, and leave Lowerworks intact',()=>{
 const t=trackFor('descent'),same=trackFor('descent'),other=trackFor('descent',false,{seed:43,drivetrain:'awd'})
 const initial=actors(t)
 assert.equal(initial.length,12)
 assert.equal(new Set(initial.map(s=>s.id)).size,initial.length)
 for(const s of initial){
  assert.deepEqual(s.size,trafficCatalog[s.family as TrafficFamily].size)
  assert.ok(s.velocity&&Math.hypot(s.velocity.x,s.velocity.z)>5)
 }
 setupFlow(t)
 assert.deepEqual(actors(t),initial)
 for(const tick of [7150,1,6600,0,7150]){
  assert.deepEqual(flowTargets(t,tick),flowTargets(same,tick))
  assert.notDeepEqual(flowTargets(t,tick),flowTargets(other,tick))
 }
 const practice=createTrack('fare'),prior=actors(practice)
 setupFlow(practice)
 assert.deepEqual(actors(practice),prior)
 assert.deepEqual(flowTargets(practice,924),trafficAt(practice,924))
})

test('A late dodge moves only toward the shoulder and never cuts across traffic',async()=>{
 const run=await Run.start('descent')
 try{
  const car=run.frame.car
  const p=flowTargets(run.track,0)[0].p
  function dodge(offset:number,speed:number){
   const approach:Car={...car,p:{...p,x:p.x+offset,z:p.z+14},v:{x:0,y:0,z:-speed}}
   return flowTargets(run.track,0,approach)[0].p.x-p.x
  }
  assert.ok(dodge(-1.6,35)>.16&&dodge(-1.6,35)<=.4)
  assert.equal(dodge(1.6,35),0)
  assert.ok(Math.abs(dodge(-1.6,5))<Math.abs(dodge(-1.6,35)))
  assert.equal(dodge(8,35),0)
 }finally{run.dispose()}
})

test('The lane-holding pickup leaves the centre clear. A direct hit displaces it and replays byte for byte',async()=>{
 async function trial(avoid:boolean){
  const run=await Run.start('descent')
  const hits:number[]=[]
  let deflection=0
  try{
   for(let i=0;i<5*HZ;i++){
    const c=run.frame.car
    const steer=avoid?0:Math.max(-.3,Math.min(.3,(3.15-c.p.x)*.09-.08*c.v.x))
    const {car,hud,traffic}=run.step({...neutral(),throttle:1,steer})
    if(car.impacts.some(hit=>hit.id==='traffic0'))hits.push(hud.tick)
    const target=flowTargets(run.track,hud.tick,c)[0]
    deflection=Math.max(deflection,distance(target.p,traffic[0].p))
    assert.equal(hud.status,'driving')
   }
   const {car,traffic}=run.frame
   return {hits,deflection,lead:traffic[0].p.z-car.p.z,state:run.sim.snapshot!()}
  }finally{run.dispose()}
 }
 const impact=await trial(false)
 assert.ok(impact.hits.length>0)
 assert.ok(impact.deflection>1)
 assert.deepEqual(await trial(false),impact)
 const clear=await trial(true)
 assert.deepEqual(clear.hits,[])
 assert.ok(clear.lead>10&&clear.deflection<.6)
})

test('Streamed district convoys enter at the current tick, retire by ID and keep service pads clear',()=>{
 const t=trackFor('fare',true)
 const seed=t.seed!
 assert.equal(actors(t).length,7)
 const tick=7385
 const snapshot=flowTargets(t,tick,undefined,2,198)
 assert.equal(snapshot.length,7)
 assert.deepEqual(snapshot.map(s=>s.id),flowStage(2,seed).map(s=>s.id))
 for(const fresh of flowStage(2,seed,tick,198)){
  const next=flowTargets(t,tick+1,undefined,2,198).find(s=>s.id===fresh.id)!
  assert.deepEqual(snapshot.find(s=>s.id===fresh.id)!.p,fresh.p)
  assert.ok(Math.abs((next.p.z-fresh.p.z)*HZ-fresh.velocity!.z)<1e-7)
 }
 for(const i of [0,1,7,8,12,1000000]){
  for(let k=0;k<40*HZ;k+=HZ/4){
   for(const s of flowStage(i,seed,k)){
    const station=-s.p.z-spacing*i
    assert.ok(station>=96&&station<=662)
   }
  }
 }
 assert.deepEqual(flowTargets(t,tick,undefined,2,198),snapshot)
 assert(Math.abs(snapshot[0].p.x-flowTargets(t,tick,undefined,2)[0].p.x-198)<1e-6)
})

test('Both Fare streams hold their side, keep moving through mid-ride and park at separate curbs',()=>{
 for(const theme of ['city','snow','dirt'] as const)for(const index of [0,1,7,23]){
  const x=index*12.5-200,seed=index+42
  const course=stage(index,x,theme)
  const pieces=new Map(course.pieces.filter(m=>m.branch==='fast'&&!m.plaza&&!m.crossing).map(m=>[m.station,m]))
  const at=(tick:number)=>flowStage(index,seed,tick,x,theme)
  const initial=at(0),parked=at(HZ*72)
  assert.deepEqual(at(300*HZ),parked)
  assert.equal(initial.filter(s=>s.velocity!.z>0).length,4)
  assert(at(25*HZ).some(s=>s.velocity!.z>6&&course.pickup.z-s.p.z>340))
  let previous=initial
  for(let tick=HZ/4;tick<=72*HZ;tick+=HZ/4){
   const now=at(tick)
   for(const [i,car] of now.entries()){
    const sign=-Math.sign(initial[i].velocity!.z)
    const s=course.pickup.z-car.p.z
    const m=pieces.get(6*Math.floor(s/6))!
    const offset=(car.p.x-streetPoint(m,(s-m.station)/6).x)*sign
    assert(offset>2&&offset<6.1,car.id+' crossed into another lane at '+s)
    assert(sign*(previous[i].p.z-car.p.z)>=-1e-6)
    assert(distance(previous[i].p,car.p)<3.5)
    for(let j=0;j<i;j++){
     if(Math.sign(initial[j].velocity!.z)===-sign)assert(distance(now[j].p,car.p)>8)
    }
   }
   previous=now
  }
  for(const car of parked){
   const s=course.pickup.z-car.p.z
   assert(s<=126||s>=642)
   assert.equal(Math.hypot(car.velocity!.x,car.velocity!.z),0)
  }
 }
})

test('A streamed district survives a physics origin shift with continuous traffic positions',async()=>{
 const t=createEndlessTrack(7)
 t.seed=42
 setupFlow(t)
 const sim=await createPhysics(t)
 try{
  for(let tick=1;tick<=60;tick++)sim.step(neutral(),flowTargets(t,tick,undefined,7))
  const before=sim.traffic!()
  sim.stream!([],stage(8).solids)
  sim.step(neutral(),flowTargets(t,61,undefined,7))
  const after=sim.traffic!()
  assert.equal(after.length,7)
  for(const old of before){
   const current=after.find(a=>a.id===old.id)!
   assert.ok(distance(current.p,old.p)<.25)
   assert.ok(Math.abs(current.p.y-old.p.y)<.15)
  }
  sim.stream!([...stage(7).solids,...flowStage(7,t.seed)].map(s=>s.id),
   stage(9).solids.concat(flowStage(9,t.seed,61)))
  assert.deepEqual(sim.traffic!().map(s=>s.id),flowTargets(t,61,undefined,9).map(s=>s.id))
 }finally{sim.dispose()}
})

test('Traffic visuals use solved poses, animate signed travel and release retiring models',()=>{
 const root=new Group(),initial=flowStage(1,42)
 const fleet=mountTraffic(root,initial)
 const first=root.children[0]
 fleet.apply(flowStage(1,42,3),3)
 assert.notEqual(first.children[1].rotation.x,0)
 fleet.apply(initial,0)
 assert.equal(first.children[1].rotation.x,0)
 const next=flowStage(2,42,100)
 fleet.apply(next,100)
 assert.equal(first.parent,null)
 assert.deepEqual(root.children.map(group=>group.name),next.map(s=>s.id))
 assert.deepEqual(root.children[0].position.toArray(),[next[0].p.x,next[0].p.y,next[0].p.z])
 fleet.dispose()
 assert.equal(root.children.length,0)
})
