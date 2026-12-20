import test from 'node:test'
import assert from 'node:assert/strict'
import {stage} from '../../src/world/endless'
import {vertical} from '../../src/urban/vertical'

test('Terraces mirror onto the upper side and link all driving decks, with a drivable fallback below the landslide',()=>{
 for(const theme of ['city','dirt','snow'] as const)for(const i of [0,1,3,8]){
  const leg=stage(i,i*173.25,theme)
  const [valet,...chain]=vertical(leg)
  assert.deepEqual(chain.map(f=>f.kind),['split','roof','cut','stairs','slide'])
  const k=Math.sign(leg.routes.find(r=>r.risk==='safe')!.destination.x-leg.pickup.x)
  for(const [index,f] of chain.entries()){
   if(index)assert.deepEqual(chain[index-1].guide.at(-1),f.guide[0])
   assert(f.guide.every(p=>k*(p.x-leg.pickup.x)>40))
   for(const d of f.decks){
    assert.equal(d.points.length%3,0)
    assert(d.points.every(p=>Number.isFinite(p.x+p.y+p.z)))
   }
  }
  const garage=chain[1],slide=chain.at(-1)!
  assert.equal(garage.solids!.filter(b=>b.id.includes('/post/')).length,22)
  const parked=garage.solids!.filter(b=>b.id.includes('parked'))
  assert(parked.length>=12)
  for(const car of parked){
   let closest=Infinity
   for(let j=1;j<garage.guide.length;j++){
    const a=garage.guide[j-1],b=garage.guide[j]
    const u=Math.max(0,Math.min(1,(car.p.z-a.z)/(b.z-a.z)))
    closest=Math.min(closest,Math.hypot(car.p.x-a.x-(b.x-a.x)*u,car.p.z-a.z-(b.z-a.z)*u))
   }
   assert(closest>5)
  }
  assert(slide.launch!.y>slide.landing!.y+12)
  assert(slide.decks.some(d=>d.role==='dirt'&&!d.visualOnly&&d.points.length>=36))
  const goal=leg.routes.find(r=>r.risk==='stunt')!.destination
  assert.equal(valet.landing!.x,goal.x)
  assert.equal(valet.landing!.z-goal.z,21)
  assert(Math.abs(valet.launch!.y-goal.y-8.5)<1e-6)
 }
})
