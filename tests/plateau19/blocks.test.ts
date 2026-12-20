import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stage} from '../../src/world/endless'
import {roads} from '../../src/plateau/streets'

test('District races contain multiple bypasses, works and compact carriageways with landing catches',()=>{
 let count=0,berms=0,landings=0,third=0,busy=0
 for(const theme of ['city','dirt','snow'] as const)for(let i=0;i<10;i++){
  const leg=stage(i,i*73-.25,theme,42)
  const ways=roads(leg)
  const alleys=ways.filter(f=>f.type==='cut')
  assert(alleys.length>=2&&alleys.length<=3)
  if(alleys.length===3)third++
  count+=alleys.length
  for(const road of ways){
   if(road.type==='main'){
    const lane=road.sections.filter(q=>q.drive<12)
    assert(lane.length)
    if(lane.some(q=>Math.abs(q.median??0)>.15))berms++
    busy+=road.solids!.filter(s=>s.id.includes('/works/')).length
   }
   if(road.launch){
    assert(road.landing)
    const q=road.sections.find(a=>a.p===road.landing)!
    assert(q.width<=17.3&&q.width-q.drive>=5&&q.drive<=7&&q.leftWall&&q.rightWall&&q.span)
    const i=road.sections.indexOf(q)
    for(const k of [-1,1]){
     const side=road.solids!.find(s=>s.id.endsWith('/barrier/'+i+'/'+k))
     assert(side&&side.size.y>=1.25&&side.size.y<8,"open truss tapers into the landing rail")
     assert(!road.boxes!.some(b=>b.size.y>2.1),'no solid panels in the air')
    }
    assert(road.decks.some(d=>d.role==='paving'&&!d.visualOnly))
    landings++
   }
  }
 }
 assert(berms>=24&&landings>=15&&busy>=40)
 console.log({count,berms,landings,third,busy})
})

test('Seed 42 alternates Foundry entry side and reduces the long arc without changing delivery',()=>{
 const a=stage(0,0,'city',42),b=stage(1,a.routes[0].nextPickup.x,'city',42)
 for(const leg of [a,b]){
  const yellow=leg.routes[2]
  const alley=roads(leg).find(f=>f.id.endsWith('/alley'))!
  const side=Math.sign(alley.guide[0].x-leg.pickup.x)
  assert.equal(side,leg.index===0?1:-1)
  assert(yellow.brief!.cut>350)
  assert.equal(alley.guide[0].z,leg.pickup.z-203)
  assert.equal(alley.guide.at(-1)!.z,leg.pickup.z-504)
  assert.equal(yellow.destination,leg.drop)
 }
})
