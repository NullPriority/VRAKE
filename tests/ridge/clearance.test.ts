import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildPlateau,type PlateauRoad} from '../../src/plateau/geometry'
import {offset} from '../../src/plateau/geo/ribbon'
import {lotClear} from '../../src/plateau/art/street'
import {invert,rotate,sub} from '../../src/sim/math'

test('Cut openings are flush, return into a catch and leave both approach and running lanes unobstructed',()=>{
 let shortcuts=0,probes=0
 for(const theme of ['city','dirt','snow'] as const)for(const seed of [48,74,42,49,57,131,231,812,330,1270,101,222]){
  const i=seed===48||seed===74?0:seed%7
  const leg=buildPlateau(i,i*11.125,theme,seed)
  const roads=leg.features as PlateauRoad[]
  for(const cut of roads.filter(x=>x.id.endsWith('-spur'))){
   shortcuts++
   const road=roads.find(x=>x.type==='main'&&x.branch===cut.branch)!
   const first=cut.sections[0],position=leg.pickup.z-first.p.z
   const main=road.sections.find(q=>Math.abs(first.p.z-q.p.z)<.01)!
   assert(214-position>=34.6)
   assert.equal(first.width,14)
   assert(Math.abs(cut.sections.at(-1)!.width-.42)<1e-8)
   const side=Math.sign(first.p.x-main.p.x)
   const solids=leg.solids.filter(s=>s.kind==='wall')
   for(const q of cut.sections){
    const along=leg.pickup.z-q.p.z
    const mouth=along<214||along>=408
    if(mouth){
     assert.equal(side===1?q.leftWall:q.rightWall,false)
     const a=offset(q,-side*q.width*.5)
     const j=road.sections.find(m=>Math.hypot(a.x-m.p.x-side*m.width*m.right.x*.5,a.z-m.p.z-side*m.width*m.right.z*.5)<1e-4)
     assert(j,'inner edge must match a parent road section '+JSON.stringify({seed,theme,along,a,q,side}))
     const b=offset(j,side*j.width*.5)
     assert(Math.abs(a.y-b.y)<1e-4)
    }
    if(along>438)continue
    assert(!lotClear(leg,q.p.x,q.p.z,6,6.74))
    for(const k of [-1,0,1]){
     const p=offset(q,k*(q.drive*.5-1.12),.8)
     for(const s of solids){
      if(Math.abs(p.z-s.p.z)>9||Math.abs(p.x-s.p.x)>9)continue
      const local=rotate(invert(s.q),sub(p,s.p))
      const d=Math.hypot(Math.max(0,Math.abs(local.x)-s.size.x/2),Math.max(0,Math.abs(local.z)-s.size.z/2))
      assert(d>=.97,cut.id+' seed '+seed+' '+theme+' s'+along+' barrier '+s.id+' gap '+d)
     }
     probes++
    }
   }
  }
 }
 assert(shortcuts>=10&&probes>1000)
 console.log({shortcuts,probes})
})
