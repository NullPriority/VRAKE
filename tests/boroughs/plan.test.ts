import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {stage} from '../../src/world/endless'
import {isReserved,plan} from '../../src/urban/art/parcels'
import {boroughJobs} from '../../src/urban/boroughs'
import {lotsAt} from '../../src/scenery/endless'

test('Every city, alpine and dirt district reserves drivable lanes, bypasses and air gaps before drawing houses',()=>{
 const models=new Set<string>()
 for(const theme of ['city','dirt','snow'] as const)for(let n=0;n<7;n++){
  const leg=stage(n,53*n,theme)
  const {places}=plan(leg)
  assert(places.length>=5)
  for(const lot of places){
   models.add(lot.use)
   for(const f of leg.features??[])for(const d of f.decks)for(const pt of d.points){
    if(Math.abs(pt.z-lot.p.z)<lot.size)assert(Math.abs(pt.x-lot.p.x)>lot.size)
   }
   assert(!lotsAt(leg,lot.s).some(l=>l.a<=lot.p.x&&l.b>=lot.p.x))
  }
  for(const f of leg.features??[])for(const p of f.guide)assert(isReserved(leg,p.x,p.z,0))
  assert.deepEqual(plan({...leg}).places,places)
 }
 assert.equal(models.size,7)
})

test('Finite neighborhood batches have bounded overhead and fit their declared reservations',()=>{
 let max=0
 for(const theme of ['city','dirt','snow'] as const)for(let index=0;index<3;index++){
  const leg=stage(index,0,theme),q=new T.Group()
  for(const job of boroughJobs(leg,q))job()
  assert(q.children.length<=8)
  const reserved=plan(leg).places
  let tris=0
  const mats=new Set()
  for(const [i,m] of q.children.entries()){
   assert(m instanceof T.Mesh)
   mats.add(m.material)
   const g=m.geometry as T.BufferGeometry
   g.computeBoundingBox()
   const box=g.boundingBox!
   for(const p of [box.min,box.max]){
    assert(p.toArray().every(Number.isFinite))
    if(i<reserved.length){
     const r=reserved[i]
     assert(Math.abs(p.x-r.p.x)<=r.size+1,m.name+' x')
     assert(Math.abs(p.z-r.p.z)<=r.size+1,m.name+' z')
    }
   }
   tris+=g.index!.count/3
   g.dispose()
  }
  assert.equal(mats.size,1)
  if(theme==='snow')assert(q.children.some(v=>v.name.includes('cable cars')))
  if(theme==='city')assert(q.children.some(v=>v.name.includes('Market pennants')))
  max=Math.max(max,tris)
 }
 console.log('Max per whole district',max,'triangles, 8 batches, one material')
 assert(max<34000)
})
