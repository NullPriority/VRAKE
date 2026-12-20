import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stage} from '../../src/world/endless'
import {roads,sidewalks} from '../../src/plateau/streets'
import {StreetHits} from '../../src/chaos/contact'
import type {Car} from '../../src/contracts'
import {identity} from '../../src/sim/math'

test('A tree on a fork island breaks once without applying impulse or a solid hit',()=>{
 const s=stage(0,0,'city',42)
 const tree=sidewalks(s).find(o=>o.id.includes('/island/tree/'))!
 assert(tree)
 const hits=new StreetHits([tree])
 const c={p:{x:tree.x,y:tree.y,z:tree.z},q:identity,speed:27,wear:0} as unknown as Car
 const before=structuredClone(c)
 assert.equal(hits.step(c),20)
 assert.equal(hits.step(c),0)
 assert.deepEqual(hits.broken,[tree.id])
 assert.deepEqual(c,before)
})
test('Red service lanes have staggered bends, a narrow interior and flush mouths on both sides',()=>{
 const signs=new Set<number>(),shapes=new Set<string>()
 let count=0
 for(const seed of [42,44,48,74,99,131])for(let i=0;i<5;i++){
  const s=stage(i,18,'city',seed)
  assert(!s.solids.some(o=>o.id.includes('/block/')))
  const r=roads(s).find(f=>f.id.endsWith('/fast-spur'))
  if(!r)continue
  count++
  const inner=r.sections.filter(a=>{const t=s.pickup.z-a.p.z;return t>=244&&t<=378})
  assert(inner.length>30&&inner.every(a=>Math.abs(a.width-6.85)<.001))
  const turns=inner.filter((p,i)=>i&&inner[i-1].right.z*p.right.z<0)
  assert(turns.length>=4)
  signs.add(Math.sign(r.guide[0].x-s.pickup.x))
  shapes.add(turns.map(p=>Math.round(s.pickup.z-p.p.z)).join(','))
  assert.equal(r.sections[0].width,14)
 }
 assert(count>=10&&shapes.size>=4&&signs.size===2)
})
