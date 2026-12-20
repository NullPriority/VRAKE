import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {stage,spacing,streetPoint} from '../../src/world/endless'
import {matches} from '../../src/world/kit'
import {neutral} from '../../src/contracts'
import {createPhysics} from '../../src/sim'

test('The complete opening four stages match the demo geometry at 58da51c',()=>{
  const fingerprints=[
    '2f0009620423a08fc92decfa180bceb07288b109ecae20a8f88b7930ce91ba3d',
    '6cbc0057535696aefb5e63ee1c0cbb033ff288fa380f17642c43de7d97c0a591',
    '93863628c1337b350cc6d230ab57f7daa05adb4ffed617a0a0bb7c09b743903e',
    '72cca6e4e6cd83f3b422a29593d173ac70fea21cdc08de2fd61404c1cac9ef31'
  ]
  fingerprints.forEach((hash,i)=>assert.equal(createHash('sha256').update(JSON.stringify(stage(i))).digest('hex'),hash))
})

test('The later drop ramps follow a straight flight path into the merging plaza',()=>{
  for(let i=4;i<128;i+=2){
    const t=stage(i)
    const launch=t.pieces.filter(p=>p.kind==='launch')
    assert.equal(launch[0].station,162)
    assert.equal(launch.at(-1)!.endStation,186)
    const lip=launch.at(-1)!
    const exit=t.pieces.find(m=>m.branch==='stunt'&&m.station===222)!
    const rise=lip.b.y-exit.a.y
    assert.ok(rise>6&&rise<11)
    for(const piece of launch)assert.ok(Math.abs(piece.h-lip.h)<1e-6)
    const projectedX=lip.b.x+Math.tan(lip.h)*(222-186)
    assert.ok(Math.abs(projectedX-exit.a.x)<3)
    assert.ok(Math.abs(exit.a.z-t.drop.z)>=60)
  }
})

test('Endless modules are reproducible after eviction and addressable without generating intervening jobs',()=>{
  const t=stage(0)
  assert.equal(stage(0),t)
  for(let i=1;i<=6;i++)stage(i)
  assert.notEqual(stage(0),t)
  assert.deepEqual(stage(0),t)
  for(const i of [-1,NaN,1.5,Infinity])assert.throws(()=>stage(i))
  const distant=stage(1_000_000)
  assert.equal(distant.pickup.z,-spacing*1_000_000)
  assert.equal(distant.solids.length,t.solids.length)
})

test('128 forks have exact downhill connections, continuous support and different lines',()=>{
  const signatures=new Set<string>()
  const orientations=new Set<number>()
  for(let index=0;index<128;index++){
    const a=stage(index), b=stage(index+1)
    const ids=[...a.solids,...b.solids].map(o=>o.id)
    assert.equal(new Set(ids).size,ids.length)
    assert.equal(a.drop.z-b.pickup.z,48)
    assert.equal(a.drop.y-b.pickup.y,2)
    assert.equal(a.pickup.y-a.drop.y,24)
    assert.equal(a.routes.length,3)
    const [safe,fast,stunt]=a.routes
    assert.ok(safe.distance>stunt.distance&&stunt.distance>fast.distance)
    for(const r of a.routes){
      assert.deepEqual(r.via[0],a.pickup)
      assert.deepEqual(r.via.at(-1),a.drop)
      for(let j=1;j<r.via.length;j++){
        assert.ok(r.via[j].z<r.via[j-1].z)
        assert.ok(r.via[j].y<=r.via[j-1].y)
      }
    }
    signatures.add(JSON.stringify(a.routes.map(r=>r.via.map(p=>Math.round(100*p.x)))))
    orientations.add(Math.sign(safe.via[22].x))
    const ports=new Map(a.pieces.flatMap(m=>m.ports.map(p=>[p.id,p] as const)))
    assert.equal(a.connections.length,a.pieces.length+1)
    for(const edge of a.connections){
      assert.ok(matches(ports.get(edge.from)!,ports.get(edge.to)!),edge.from)
    }
    const end=a.pieces.find(m=>m.endStation===312)!
    const start=b.pieces.find(m=>m.station===-24)!
    assert.ok(matches(end.ports[1],start.ports[0]))
    for(const x of [-9,0,9])assert.deepEqual(streetPoint(end,1,x),streetPoint(start,0,x))
    const deck=a.solids.find(x=>x.family==='ribbon')!.points!
    assert.equal(deck.length,12*a.pieces.length)
    for(let j=0;j<deck.length;j+=3){
      const [p,q,r]=[deck[j],deck[j+1],deck[j+2]]
      const vertical=(q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)
      assert.ok(vertical>0&&Number.isFinite(vertical+p.y+q.y+r.y))
    }
    for(const m of a.pieces){
      if(m.kind==='launch')continue
      assert.ok(m.b.y<=m.a.y)
      assert.ok(Math.abs(m.bankA)<=.09)
      const gradient=(m.a.y-m.b.y)/(m.a.z-m.b.z)
      assert.ok(gradient>=0&&gradient<.15)
    }
    for(let s=22;s<266;s+=s<66||s>=222?4:6){
      const lanes=a.pieces.filter(m=>m.station===s&&m.kind!=='launch').sort((l,r)=>l.a.x-r.a.x)
      assert.equal(lanes.length,3)
      for(let i=1;i<3;i++){
        const prev=lanes[i-1],m=lanes[i]
        const gap=m.a.x-m.widthA/2-prev.a.x-prev.widthA/2
        if(s>66&&s<222)assert.ok(gap>0)
        else assert.ok(Math.abs(gap)<1e-7)
      }
    }
  }
  assert.equal(signatures.size,128)
  assert.equal(orientations.size,2)
})

test('A live vehicle crosses a streamed downhill joint without loss of support',async()=>{
  const a=stage(1),b=stage(2)
  const sim=await createPhysics({mode:'fare',solids:[...stage(0).solids,...a.solids],
    spawn:{p:{...a.drop,y:a.drop.y+.06},q:{x:0,y:0,z:0,w:1}}})
  try{
    for(let i=0;i<100;i++)sim.step(neutral(),[])
    sim.stream!(stage(0).solids.map(o=>o.id),b.solids)
    let c=sim.read()
    for(let i=0;i<720&&c.p.z>b.pickup.z;i++){
      const input=neutral()
      input.throttle=c.speed<10?.65:.1
      c=sim.step(input,[])
      assert.ok(!c.airborne&&!c.wreck)
      assert.equal(c.severity,0)
    }
    assert.ok(c.p.z<=b.pickup.z)
    assert.ok(Math.abs(c.p.y-b.pickup.y)<.08)
    assert.ok(c.wheels.every(w=>w.contact))
  }finally{sim.dispose()}
})
