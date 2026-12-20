import assert from 'node:assert/strict'
import {test} from 'node:test'
import {assemble,extendStreet,lowerworks,matches} from '../../src/world/kit'
import {buildStreets,distance,mix,orient,bays,stops} from '../../src/world/streets'
import {options,Guidance} from '../../src/modes/routes'
import {jobs,waypoint} from '../../src/modes/fare'
import type {Car} from '../../src/contracts'

test('Every street piece connects both ways, with stable chunk IDs and usable open ends',()=>{
  const {pieces,connections}=lowerworks()
  assert.equal(pieces.length,21)
  assert.equal(connections.length,24)
  const groups=pieces.map(m=>new Set([m.id]))
  const owners=new Map(pieces.flatMap(m=>m.ports.map(port=>[port.id,m.id] as const)))
  for(const {from,to} of connections){
    const a=groups.find(g=>g.has(owners.get(from)!))!
    const b=groups.find(g=>g.has(owners.get(to)!))!
    if(a===b)continue
    for(const id of b)a.add(id)
    groups.splice(groups.indexOf(b),1)
  }
  assert.equal(groups.length,1)
  assert.equal(groups[0].size,21)
  const open=pieces[0].ports[2]
  const form={kind:'grade',zone:'market',length:40,width:open.width,rise:3} as const
  const next=extendStreet(open,'next/branch',form)
  assert.ok(matches(open,next.ports[0]))
  assert.equal(assemble([...pieces,next]).connections.length,25)
  assert.deepEqual(next,extendStreet(open,'next/branch',form))
  assert.throws(()=>extendStreet(open,'oops',{...form,width:4}),/mismatch/)
  assert.throws(()=>assemble([...pieces,pieces[0]]),/Duplicate/)
})
test('Every Fare module bakes its real ground and matches its street-render descriptor',()=>{
  const map=buildStreets('fare')
  assert.equal(map.links.length,map.modules!.length)
  assert.equal(map.modules!.length,34)
  map.modules!.forEach((m,i)=>{
    assert.equal(map.links[i].module,m)
    assert.ok(map.solids.some(s=>s.kind==='road'&&s.id===m.id))
    assert.ok(distance(map.links[i].a,m.a)<1e-8&&distance(map.links[i].b,m.b)<1e-8)
  })
})

for(const j of jobs)test(j.id+' has passable, recognizable routes to the same destination',()=>{
  const streets=buildStreets('fare')
  const walls=streets.solids.filter(s=>s.kind==='wall')
  const routes=options(j.from,j.to,j.id)
  assert.deepEqual(routes.map(r=>r.risk),['safe','fast','stunt'])
  assert.ok(routes[0].distance>routes[1].distance)
  for(const r of routes){
    const nav=new Guidance(j.from,j.to,j.id)
    let selected=0
    assert.equal(r.via[0],bays[j.from])
    assert.equal(r.via.at(-1),stops[j.to])
    for(let i=1;i<r.via.length;i++){
      const a=r.via[i-1],b=r.via[i]
      const count=Math.ceil(distance(a,b)*2)
      for(let k=0;k<count;k++){
        const p=mix(a,b,k/count)
        const c={p,q:orient(Math.atan2(b.x-a.x,a.z-b.z)),speed:14} as Car
        nav.read(c,waypoint)
        if(nav.choice===r.id)selected++
        for(const s of walls){
          const h=-2*Math.atan2(s.q.y,s.q.w)
          const dx=p.x-s.p.x,dz=p.z-s.p.z
          const x=Math.abs(dx*Math.cos(h)+dz*Math.sin(h))-s.size.x/2
          const z=Math.abs(dx*Math.sin(h)-dz*Math.cos(h))-s.size.z/2
          const room=Math.hypot(Math.max(0,x),Math.max(0,z))
          assert.ok(room>=1.16,r.id+' too near '+s.id+' at '+p.x+', '+p.z)
        }
      }
    }
    assert.ok(selected>20,r.id+' was not inferred')
  }
})
