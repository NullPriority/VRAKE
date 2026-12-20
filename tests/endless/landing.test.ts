import {conflicts} from '../../src/urban/clearance'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stage,streetPoint} from '../../src/world/endless'
import {orient,direction,distance} from '../../src/world/streets'
import {forward} from '../../src/modes/style'
import {neutral} from '../../src/contracts'
import {createPhysics,type Simulation} from '../../src/sim'
import {rotate,vec} from '../../src/sim/math'

const lips=[['safe',222],['safe',486],['stunt',228],['stunt',480]] as const

test('Plazas meet the unmodified deck and have an upright physical building on every closed outer edge',()=>{
  let checked=0
  for(const index of [0,1,6,8,19,32,84,127]){
    const course=stage(index,index*173-80)
    const solids=new Map(course.solids.map(s=>[s.id,s]))
    const roads=new Map(course.pieces.filter(m=>!m.crossing&&!m.plaza&&!m.shortcut&&m.kind!=='launch').map(m=>[m.branch+'/'+m.station,m]))
    const plazas=course.pieces.filter(m=>m.plaza)
    assert.equal(plazas.filter(m=>m.leftWall||m.rightWall).length,course.solids.filter(s=>s.family==='facade'&&s.id.endsWith('/facade')).length)
    for(const wing of plazas){
      const side=wing.plaza!
      const main=roads.get(wing.branch+'/'+wing.station)!
      assert.equal(side<0?main.leftWall:main.rightWall,false)
      assert(!solids.has(main.id+'/edge/'+side))
      assert.equal(wing.surface,'asphalt')
      const box=solids.get(wing.id+'/facade')!
      if(!wing.leftWall&&!wing.rightWall){
        assert(!box)
        if(wing.access){
          const a=streetPoint(wing,0,side*wing.widthA/2),b=streetPoint(wing,1,side*wing.widthB/2)
          const p=streetPoint(wing,.5,side*(wing.widthA+wing.widthB)/4)
          const radius=.65*(Math.hypot(b.x-a.x,b.z-a.z)+.85)+2.32
          assert(conflicts(course.features??[],p,radius+.001),wing.id)
          continue
        }
        const cross=course.crossings.some(c=>c.branch===wing.branch&&c.side===-side&&c.start<=wing.station&&c.end>=wing.endStation)
        if(!cross){
          const turnout=course.features?.find(f=>f.kind==='transfer')?.decks.filter(d=>!d.visualOnly&&d.role!=='wall')
          for(const t of [0,1]){
            const edge=streetPoint(wing,t,side*(t?wing.widthB:wing.widthA)/2)
            assert(turnout?.some(d=>d.points.some(p=>Math.hypot(p.x-edge.x,p.y-edge.y,p.z-edge.z)<.01)),wing.id)
          }
        }
        continue
      }
      assert.equal(box.kind,'wall')
      assert.equal(box.family,'facade')
      assert.equal(box.q.x,0)
      assert(Math.abs(box.q.z)<1e-10)
      const h=-2*Math.atan2(box.q.y,box.q.w)
      for(const f of [0,.25,.5,.75,1]){
        const w=wing.widthA+(wing.widthB-wing.widthA)*f
        const p=streetPoint(main,f,side*(main.widthA+(main.widthB-main.widthA)*f)/2)
        const q=streetPoint(wing,f,-side*w/2)
        assert(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1e-7)
        const outer=streetPoint(wing,f,side*w/2)
        const x=outer.x-box.p.x,z=outer.z-box.p.z
        // Both ends of each front include their shared corner.
        assert(Math.abs(x*Math.cos(h)+z*Math.sin(h))<box.size.x/2)
        assert(Math.abs(x*Math.sin(h)-z*Math.cos(h))<box.size.z/2)
        assert(box.p.y-box.size.y/2<outer.y)
        const receiver=wing.branch!=='fast'&&lips.some(([branch,lip])=>branch===wing.branch&&wing.station>=lip&&wing.station<lip+90)
        assert(box.p.y+box.size.y/2>=outer.y+(receiver?23.99:10.99))
      }
      checked++
    }
  }
  console.log('Matched plaza edges',checked)
})

test('The high-speed line and moderate yaw have pavement beyond each launch',()=>{
  for(let index=0;index<32;index++){
    const {pieces,solids}=stage(index)
    const faces=solids.find(m=>m.family==='ramp-face')!.points!
    // Two tapered side returns and a vertical face at each lip.
    assert.equal(faces.length,4*(2*7+2)*3)
    for(const [branch,lip] of lips){
      const ramp=pieces.find(m=>m.branch===branch&&m.kind==='launch'&&m.endStation===lip)!
      for(const side of [-1,1]){
        const row=pieces.filter(m=>m.branch===branch&&m.plaza===side&&m.station>=lip-24&&m.station<=lip+90)
        assert.equal(row.length,20)
        for(const m of row){
          const d=m.station-lip
          if(d<=0)assert(m.widthA>=12)
          if(d<0)continue
          const x=ramp.b.x+d*Math.tan(ramp.h)
          const edge=m.a.x+side*m.widthA/2
          assert(side*(edge-x)>3,m.id+' overshoot')
          if(d>60)continue
          const heading=ramp.h+side*12*Math.PI/180
          const drift=x+(d+12)*(Math.tan(heading)-Math.tan(ramp.h))
          assert(side*(edge-drift)>2,m.id+' off-axis departure')
        }
      }
    }
  }
})

test('Lower bypasses support a coasting car past all four lips from either side',async()=>{
  const course=stage(0)
  for(const [branch,lip] of lips)for(const k of [-1,1]){
    const approach=course.pieces.find(m=>m.branch===branch&&m.plaza===k&&m.station===lip-30)!
    const main=course.pieces.find(m=>m.branch===branch&&!m.plaza&&m.station===lip-30)!
    const p=streetPoint(approach,0,k*(5-approach.widthA/2),.045)
    const q=orient(main.h,Math.atan2(main.b.y-main.a.y,Math.hypot(main.b.x-main.a.x,6)))
    const sim=await createPhysics({mode:'fare',endless:true,drivetrain:'awd',solids:course.solids,spawn:{p,q}}) as Simulation
    try{
      const velocity=rotate(q,vec(0,0,-22))
      for(const body of [sim.cell,...sim.rails.map(r=>r.body)])body.setLinvel(velocity,true)
      let s=lip-30
      for(let i=0;i<360&&s<lip+12;i++){
        const car=sim.step(neutral(),[])
        s=course.pickup.z-car.p.z
        assert(!car.airborne&&!car.wreck,approach.id+' lost support at '+s)
        assert(!car.impacts.some(e=>e.id.includes('/facade')||e.id.includes('ramp-face')))
      }
      assert(s>=lip+12&&sim.read().severity===0)
    }finally{sim.dispose()}
  }
})

test('Three city alleys reach their own next district on ordinary controls',async()=>{
 const t=stage(0)
 for(const r of t.routes){
  const path=r.shortcut!
  const next=stage(1,r.nextPickup.x)
  const sim=await createPhysics({mode:'fare',endless:true,solids:t.solids,spawn:{
   p:{...r.destination,y:r.destination.y+.06},q:orient(0)}})
  try{
   sim.stream!([],next.solids)
   let car=sim.read(),j=0,tick=0
   const clamp=(x:number)=>Math.max(-1,Math.min(1,x))
   while(car.p.z>next.pickup.z+4&&tick++<2000){
    while(j+1<path.length&&distance(car.p,path[j])<10)j++
    const input=neutral()
    const facing=direction(vec(0,0,0),forward(car.q))
    input.steer=clamp(3*(direction(car.p,path[j])-facing)+.18*car.omega.y)
    input.throttle=Math.max(0,clamp(19-car.speed))
    input.brake=Math.max(0,clamp(car.speed-19))
    car=sim.step(input,[])
    assert.equal(car.severity,0)
    assert(!car.wreck&&!car.airborne)
    assert(!car.impacts.some(i=>i.id.includes('/island')||i.id.includes('/facade')))
    if(Math.abs(t.pickup.z-car.p.z-810)<.1){
     const apex=path.find(p=>t.pickup.z-p.z===810)!
     assert(Math.abs(car.p.x-apex.x)<2)
    }
   }
   assert(tick<2000)
   assert(Math.abs(car.p.x-next.pickup.x)<2)
   console.log(r.risk,'alley to next pickup approach',tick,'ticks')
  }finally{sim.dispose()}
 }
})
