import assert from 'node:assert/strict'
import {test} from 'node:test'
import {at,buildStreets,distance,trafficAt} from '../../src/world/streets'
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
