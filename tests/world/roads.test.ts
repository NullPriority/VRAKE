import assert from 'node:assert/strict'
import {test} from 'node:test'
import {at,buildStreets,distance,trafficAt,location} from '../../src/world/streets'
import {HZ} from '../../src/contracts'
import {createPhysics} from '../../src/sim'
import {pilot} from './drive'
import {encode,decode} from '../../src/codec'
for(const mode of ['fare','descent'] as const)test(mode+' deterministic rebake and unique identities',()=>{
  const t=buildStreets(mode)
  assert.deepEqual(t,buildStreets(mode))
  assert.equal(new Set(t.solids.map(s=>s.id)).size,t.solids.length)
  assert.equal(trafficAt(t,0).length,3)
  assert.deepEqual(trafficAt(t,0),t.solids.filter(s=>s.kind==='traffic'))
  for(const l of t.links)assert.ok(Math.abs(l.grade)<(l.id.startsWith('leap')?.29:.18))
})
test('Descent connectors and surface extents',()=>{
  const t=buildStreets('descent')
  const path=t.links.filter(l=>!l.id.startsWith('leap'))
  path.slice(1).forEach((l,i)=>{
    assert.ok(distance(l.a,path[i].b)<1e-9)
    assert.equal(l.a.y,path[i].b.y)
  })
  assert.ok(t.finish>1450)
  assert.ok(at(t,18).p.y-at(t,t.finish).p.y>80)
})

test('Traffic merges across both lanes and the uphill car approaches the market',()=>{
  const t=buildStreets('descent')
  const where=(id:number,sec:number)=>location(t,trafficAt(t,sec*HZ)[id].p)
  assert.ok(where(0,0).across>2.5&&where(0,6).across<0)
  assert.ok(where(1,2).across< -2&&where(1,20).across>0)
  assert.ok(where(2,49).s>where(2,52).s+20)
  for(let sec=0;sec<=90;sec++){
    const start=trafficAt(t,sec*HZ),next=trafficAt(t,sec*HZ+1)
    for(let i=0;i<3;i++)assert.ok(distance(start[i].p,next[i].p)*HZ<13)
  }
})

test('Pickup contact is derived by Rapier and changes the vehicle trajectory',async()=>{
  const t=buildStreets('descent')
  async function firstPass(avoid:boolean){
    const sim=await createPhysics(t)
    let c=sim.read(),hit=-1
    try{
      for(let tick=0;tick<6*HZ;tick++){
        c=sim.step(decode(encode(pilot(t,c,tick,avoid?'tour':false))),trafficAt(t,tick+1))
        if(hit<0&&c.impacts.some(i=>i.id==='traffic0'&&i.direct))hit=tick
      }
      return {hit,actor:sim.traffic!()[0].p}
    }finally{sim.dispose()}
  }
  const hit=await firstPass(false)
  assert.ok(hit.hit>0)
  assert.deepEqual(hit,await firstPass(false))
  const pass=await firstPass(true)
  assert.equal(pass.hit,-1)
  assert.ok(distance(hit.actor,pass.actor)>.25)
})
