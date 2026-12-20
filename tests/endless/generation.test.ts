import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stage,spacing,streetPoint,dropStation,commitStation,stageFall} from '../../src/world/endless'
import {matches} from '../../src/world/kit'
import {neutral} from '../../src/contracts'
import {createPhysics} from '../../src/sim'
import {project} from '../../src/art/world/endless/avenue'

test('Translated routes remain deterministic after eviction and direct starts',()=>{
  const t=stage(0)
  assert.equal(stage(0,0),t)
  const moved=stage(0,97.25)
  assert.equal(moved.pickup.x,97.25)
  for(const [i,r] of t.routes.entries()){
    const shifted=moved.routes[i]
    assert.equal(r.distance,shifted.distance)
    assert.equal(shifted.nextPickup.x,r.nextPickup.x+97.25)
    r.via.forEach((p,j)=>assert.ok(Math.abs(shifted.via[j].x-p.x-97.25)<1e-6))
  }
  for(let i=1;i<=6;i++)stage(i,100*i)
  assert.notEqual(stage(0),t)
  assert.deepEqual(stage(0),t)
  for(const i of [-1,NaN,1.5,Infinity])assert.throws(()=>stage(i))
  for(const x of [NaN,Infinity,-Infinity])assert.throws(()=>stage(0,x))
  const distant=stage(1_000_000,-672.5)
  assert.equal(distant.pickup.z,-spacing*1_000_000)
  // New arcade mouths open a different number of facade spans on each grade.
  // Verify the actual road inventory and bounded placement instead of assuming
  // every district contains an identical quantity of wall geometry.
  const roads=(s:typeof t)=>s.solids.filter(x=>x.kind==='road').map(x=>x.family).sort()
  assert.deepEqual(roads(distant),roads(t))
  assert.ok(Math.abs(distant.solids.length-t.solids.length)<t.solids.length*.1)
  assert.ok(distant.features?.every(f=>f.guide.every(p=>Math.abs(p.z-distant.pickup.z)<=spacing)))
})

test('128 districts each have three distinct destinations and three valid successor streets',()=>{
  const signatures=new Set<string>(),orientations=new Set<number>()
  for(let index=0;index<128;index++){
    const a=stage(index,127.25)
    assert.equal(a.routes.length,3)
    assert.equal(new Set(a.solids.map(s=>s.id)).size,a.solids.length)
    const [safe,fast,stunt]=a.routes
    assert.deepEqual(a.drop,safe.destination)
    assert.deepEqual(a.routes.map(r=>[r.risk,r.multiplier]),[['safe',1],['fast',1.5],['stunt',1.75]])
    assert.ok(fast.distance<Math.min(safe.distance,stunt.distance))
    assert.equal(new Set(a.routes.map(r=>r.title)).size,3)
    const ports=new Map(a.pieces.flatMap(m=>m.ports.map(p=>[p.id,p] as const)))
    for(const edge of a.connections)assert.ok(matches(ports.get(edge.from)!,ports.get(edge.to)!),edge.from)
    // The departure, grass chord and transverse junctions are separate
    // runs. Count each additional contiguous frontage strip exactly once.
    const ends=new Map<string,number>()
    let runs=0
    for(const p of a.pieces)if(p.plaza){
      const key=p.branch+'/'+p.plaza
      if(ends.get(key)!==p.station)runs++
      ends.set(key,p.endStation)
    }
    assert.equal(a.connections.length,a.pieces.length-2-runs-a.crossings.length)
    for(const r of a.routes){
      const {destination:drop,connector,nextPickup}=r
      assert.deepEqual(r.via[0],a.pickup)
      assert.deepEqual(r.via.at(-1),drop)
      assert.deepEqual(connector[0],drop)
      assert.deepEqual(connector.at(-1),nextPickup)
      const cut=r.shortcut!
      assert.deepEqual(cut[0],drop)
      assert.deepEqual(cut.at(-1),nextPickup)
      const island=a.solids.find(o=>o.id.endsWith('/'+r.risk+'/island'))!
      const length=(path:typeof cut)=>path.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-path[i].x,p.z-path[i].z),0)
      assert(length(cut)<length(connector)-3)
      const shoulder=a.pieces.filter(p=>p.branch===r.risk&&p.alley)
      assert.equal(shoulder.length,26)
      for(const m of shoulder){
        const j=(m.station-dropStation)/6
        const p=cut[j],road=connector[j]
        assert.equal(p.z,road.z)
        assert(Math.abs(p.y-cut[j+1].y)<2.4)
        const side=m.alley!
        const edge=m.a.x+side*m.widthA/2
        assert(side*(edge-p.x)>5)
        if(m.station===810){
          assert(side*(island.p.x-road.x)>15)
          assert(side*(p.x-island.p.x)>5.5)
        }
      }
      assert.equal(a.pickup.z-drop.z,dropStation)
      assert.equal(a.pickup.y-drop.y,102)
      assert.equal(drop.z-nextPickup.z,spacing-dropStation)
      assert.equal(a.pickup.y-nextPickup.y,stageFall)
      assert.ok(Math.abs(drop.x-nextPickup.x)>=8)
      for(const q of a.routes)if(q!==r){
        assert.ok(Math.abs(q.destination.x-drop.x)>120)
        assert.ok(Math.abs(q.nextPickup.x-nextPickup.x)>90)
      }
      for(const path of [r.via,r.connector]){
        for(let j=1;j<path.length;j++)assert.ok(path[j].z<path[j-1].z)
      }
      const end=a.pieces.find(m=>m.branch===r.risk&&m.endStation===spacing-24)!
      const next=stage(index+1,nextPickup.x)
      const start=next.pieces.find(m=>m.station===-24)!
      assert.deepEqual(next.pickup,nextPickup)
      assert.ok(matches(end.ports[1],start.ports[0]))
      assert.equal(end.widthB,24)
      for(const x of [-12,0,12])assert.deepEqual(streetPoint(end,1,x),streetPoint(start,0,x))
    }
    signatures.add(a.routes.map(r=>r.via.map(p=>Math.round(100*p.x))).join('|'))
    orientations.add(Math.sign(safe.destination.x-a.pickup.x))
    const rows=new Map<number,typeof a.pieces>()
    const prior=new Map<string,typeof a.pieces[number]>()
    const pitch=(piece:typeof a.pieces[number],side:number)=>{
      const p=streetPoint(piece,0,side*piece.widthA/2),q=streetPoint(piece,1,side*piece.widthB/2)
      return Math.atan2(q.y-p.y,Math.hypot(q.x-p.x,q.z-p.z))
    }
    for(const m of a.pieces){
      if(m.kind==='launch'||m.branch==='shared')continue
      if(!rows.has(m.station))rows.set(m.station,[])
      rows.get(m.station)!.push(m)
      assert.ok(Math.abs(m.bankA)<=.20)
      assert.ok(Math.abs(m.a.x-a.pickup.x)+m.widthA/2<250)
      assert.ok(Math.abs((m.a.y-m.b.y)/(m.a.z-m.b.z))<(m.plaza?.56:.45))
      if(!m.shortcut&&!m.plaza&&!m.crossing){
        const last=prior.get(m.branch)
        // The width and bank must change gently enough for the outside
        // rail. A smooth centreline alone does not bound its gradient.
        const edgeRise=Math.tan(m.bankB)*m.widthB/2-Math.tan(m.bankA)*m.widthA/2
        assert.ok(Math.abs(edgeRise)<.62,m.id+' abrupt change in bank')
        if(last){
          assert.equal(last.bankB,m.bankA)
          assert.equal(last.widthB,m.widthA)
          for(const side of [-1,1]){
            const angle=Math.abs(pitch(m,side)-pitch(last,side))
            assert.ok(angle<Math.PI/30,m.id+' rail pitch changes by more than six degrees')
          }
        }
        prior.set(m.branch,m)
      }
      if(m.station>=dropStation-18&&m.endStation<=dropStation+18){
        assert.equal(m.a.y,m.b.y)
        assert.equal(m.a.x,m.b.x)
        assert.equal(m.bankA,0)
      }
    }
    for(const [s,row] of rows){
      row.sort((l,r)=>l.a.x-r.a.x)
      assert.equal(row.filter(m=>!m.shortcut&&!m.plaza&&!m.crossing).length,3)
      for(let j=1;j<row.length;j++){
        const prev=row[j-1],m=row[j]
        const gap=m.a.x-m.widthA/2-prev.a.x-prev.widthA/2
        if(s<=commitStation||m.branch===prev.branch||m.crossing||prev.crossing)assert.ok(Math.abs(gap)<1e-7)
        else assert.ok(gap>.35)
      }
    }
  }
  assert.equal(signatures.size,128)
  assert.equal(orientations.size,2)
})

test('Two blue jumps, two yellow transfers, a continuous downtown street and five breakable obstacles',()=>{
  for(let i=0;i<64;i++){
    const t=stage(i)
    const jumps=t.pieces.filter(m=>m.kind==='launch')
    assert.equal(jumps.length,16)
    assert.equal(t.solids.filter(s=>s.family==='crate').length,5)
    for(const [branch,stations] of [['safe',[222,486]],['stunt',[228,480]]] as const){
      for(const lip of stations){
        const ramps=jumps.filter(m=>m.branch===branch&&m.station>=lip-24&&m.station<lip)
        assert.equal(ramps.length,4)
        const exit=ramps.at(-1)!
        for(const ramp of ramps){
          const street=t.pieces.find(m=>m.station===ramp.station&&m.branch===branch&&m.kind!=='launch')!
          assert.ok(ramp.a.y>=street.a.y&&ramp.b.y>street.b.y)
          assert.ok(Math.abs(ramp.h-exit.h)<1e-6)
        }
        const target=t.pieces.find(m=>m.branch===branch&&m.station===lip+(branch==='safe'?54:42))!
        assert.ok(exit.b.y-target.a.y>10)
        const projected=exit.b.x+(target.station-lip)*Math.tan(exit.h)
        assert.ok(Math.abs(projected-target.a.x)<target.widthA/2-3)
        assert.ok(Math.abs(target.bankA)>.09)
        if(i===0&&lip===228){
          assert.ok(exit.h>.31&&target.h<-.08)
          assert.ok(target.a.x-exit.b.x>12)
        }
      }
    }
    const uphill=t.pieces.filter(m=>m.kind!=='launch'&&m.branch==='safe'&&m.b.y>m.a.y)
    assert.ok(uphill.reduce((rise,m)=>rise+m.b.y-m.a.y,0)>12)
  }
})

test('Both material meshes, traffic and the road paint follow the same triangles',()=>{
  for(let i=0;i<4;i++){
    const t=stage(i,71.375)
    for(const surface of ['grass','asphalt']){
      const deck=t.solids.find(o=>o.surface===surface)!.points!
      const pieces=t.pieces.filter(m=>m.surface===surface)
      assert.equal(deck.length,12*pieces.length)
      for(let j=0;j<deck.length;j+=3){
        const [p,q,r]=[deck[j],deck[j+1],deck[j+2]]
        const vertical=(q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)
        assert.ok(vertical>0&&Number.isFinite(vertical+p.y+q.y+r.y))
      }
      for(const m of pieces){
        const painted=project(m)
        for(const u of [0,.22,.5,.72,1])for(const f of [.2,.5,.84]){
          const p=painted(u,f)
          const q=streetPoint(m,f,p.x-m.a.x-f*(m.b.x-m.a.x))
          assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1e-7)
        }
        if(m.shortcut){
          const road=t.pieces.find(p=>p.branch===m.branch&&p.station===m.station&&!p.shortcut)!
          assert.equal(m.surface,'grass')
          const sign=Math.sign(m.a.x-road.a.x)
          assert.ok(sign<0?!road.leftWall&&!m.rightWall:!road.rightWall&&!m.leftWall)
          for(const f of [0,1]){
            const p=streetPoint(road,f,sign*road.width/2)
            const q=streetPoint(m,f,-sign*(f?m.widthB:m.widthA)/2)
            assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1e-7)
          }
        }
      }
    }
  }
})

test('A live vehicle can enter the next district on every branch without losing support',async()=>{
  const t=stage(0)
  for(const r of t.routes){
    const next=stage(1,r.nextPickup.x)
    const p={...r.nextPickup,y:r.nextPickup.y+.06,z:r.nextPickup.z+30}
    const sim=await createPhysics({mode:'fare',endless:true,solids:t.solids,spawn:{p,q:{x:0,y:0,z:0,w:1}}})
    try{
      for(let i=0;i<100;i++)sim.step(neutral(),[])
      sim.stream!([],next.solids)
      let c=sim.read()
      for(let i=0;i<640&&c.p.z>next.pickup.z;i++){
        const input=neutral()
        input.throttle=c.speed<10?.65:.1
        c=sim.step(input,[])
        assert.ok(!c.airborne&&!c.wreck)
        assert.equal(c.severity,0)
      }
      assert.ok(c.p.z<=next.pickup.z)
      assert.ok(Math.abs(c.p.y-next.pickup.y)<.08)
      assert.ok(c.wheels.every(w=>w.contact))
    }finally{sim.dispose()}
  }
})
