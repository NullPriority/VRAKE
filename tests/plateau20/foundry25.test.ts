import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stage,warmStage} from '../../src/world/endless'
import {roads} from '../../src/plateau/streets'
import {offset,walkEdge,edgeWidth} from '../../src/plateau/geo/ribbon'
import {buildPlateau} from '../../src/plateau/geometry'

test('Foundry Row grows continuously from the bend and opens onto Station Cut',()=>{
 const s=stage(0,0,'city',42)
 const road=(name:string)=>roads(s).find(f=>f.id.endsWith('/'+name))!
 const parent=road('yellow'),alley=road('alley'),cross=road('link-stunt')
 const throat=parent.sections.filter(q=>q.flare)
 assert(throat.length>6)
 const a=throat.at(-1)!,b=alley.sections[0]
 assert.deepEqual(offset(a,-edgeWidth(a,-1)),offset(b,-6))
 assert.deepEqual(offset(a,-9),offset(b,6))
 assert(!a.leftWall&&!b.rightWall)
 for(const [i,q] of throat.entries()){
  if(i)assert(edgeWidth(q,-1)>edgeWidth(throat[i-1],-1))
  assert(walkEdge(q,-1)<edgeWidth(q,-1))
 }
 const outlet=alley.sections.at(-1)!
 assert.deepEqual(offset(cross.sections[0],-12),offset(outlet,6))
 assert.deepEqual(offset(cross.sections[4],-12),offset(outlet,-6))
 assert(cross.sections.slice(0,4).every(p=>!p.leftWall))
 assert(cross.sections[4].leftWall)
})
test('Orchard Way carries a climbable lip around both sides through the delivery seam',()=>{
 for(const seed of [42,57,74])for(const id of [0,3,5]){
  const s=stage(id,21,'city',seed),road=roads(s).find(f=>f.type==='out')!
  const deck=road.solids!.find(m=>m.id.endsWith('/deck'))!.points!
  const keys=new Set(deck.map(p=>[p.x,p.y,p.z].join('/')))
  for(const q of road.sections)for(const k of [-1,1]){
   const h=q.rise![k<0?0:1]
   assert(h>.17)
   const p=offset(q,k*(walkEdge(q,k)+.36),h)
   assert(keys.has([p.x,p.y,p.z].join('/')))
  }
  const prev=roads(s).find(f=>f.type==='finish')!.sections.at(-1)!
  const next=roads(stage(id+1,s.routes[0].nextPickup.x,'city',seed)).find(f=>f.type==='start')!.sections[0]
  for(const [a,b] of [[prev,road.sections[0]],[road.sections.at(-1)!,next]]){
   assert(Math.abs(a.curb!-b.curb!)<1e-5);assert.deepEqual(a.rise,b.rise)
  }
 }
})
test('A warmed district matches the synchronous collision mesh and guide',()=>{
 const work=warmStage(4,17,'city',99)
 assert(Array.from(work).length>20)
 const s=stage(4,17,'city',99),direct=buildPlateau(4,17,'city',99)
 assert.deepEqual(s.solids,direct.solids)
 assert.deepEqual(s.routes.map(r=>r.via),direct.routes.map(r=>r.via))
})
