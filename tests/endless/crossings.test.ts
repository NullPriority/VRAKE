import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stage,streetPoint,type EndlessStage,type Crossing} from '../../src/world/endless'
import {orient,direction,v,distance,mix} from '../../src/world/streets'
import {createPhysics} from '../../src/sim'
import {forward} from '../../src/modes/style'
import {neutral} from '../../src/contracts'

test('Both cross streets join at grade across translated, mirrored and themed stages',()=>{
 for(const theme of ['city','dirt','snow'] as const)for(let i=0;i<32;i++){
  const t=stage(i,331.875,theme)
  assert.equal(t.theme,theme)
  assert.notDeepEqual(t.routes,stage(i,331.875,theme==='city'?'dirt':'city').routes)
  const surface=theme==='city'?'asphalt':theme
  assert(t.solids.find(s=>s.surface===surface))
  assert.deepEqual(t.crossings.map(c=>c.branch),['safe','stunt'])
  for(const c of t.crossings){
   assert.equal(c.pieces.length*6,c.end-c.start)
   assert.equal(c.via.length,3)
   assert.equal(t.solids.filter(s=>s.id.startsWith(c.id+'/return/')).length,2)
   for(const m of c.pieces){
    const lane=t.pieces.find(p=>p.branch==='fast'&&!p.crossing&&p.station===m.station)!
    const wing=t.pieces.find(p=>p.branch===c.branch&&p.plaza===-c.side&&p.station===m.station)!
    assert(!t.solids.some(s=>s.id===lane.id+'/edge/'+c.side||s.id===wing.id+'/facade'))
    assert.equal(m.surface,surface)
    assert(Math.abs(m.bankA)<.2&&Math.abs(m.bankB)<.2)
    for(const f of [0,.25,.5,.75,1])for(const p of [lane,wing]){
     const edge=(x:typeof p)=>x.widthA+(x.widthB-x.widthA)*f
     const k=p===lane?c.side:-c.side
     const a=streetPoint(p,f,k*edge(p)/2),b=streetPoint(m,f,-k*edge(m)/2)
     assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-7)
    }
   }
  }
 }
})

async function drive(t:EndlessStage,c:Crossing,reverse:boolean){
 const from=reverse?c.branch:'fast',to=reverse?'fast':c.branch
 const station=(branch:string,s:number)=>t.pieces.find(m=>m.station===s&&m.branch===branch&&!m.crossing&&!m.plaza&&!m.shortcut)!
 const first=station(from,c.start-24)
 const p=streetPoint(first,0,0,.08)
 const q=orient(first.h,Math.atan2(first.b.y-first.a.y,distance(first.a,first.b)),first.bankA)
 const route=[]
 for(let s=first.station;s<=c.start+6;s+=6)route.push(station(from,s).a)
 const a=route.at(-1)!,b=station(to,c.end-6).a
 for(let j=1;j<16;j++)route.push(mix(a,b,j/16))
 for(let s=c.end-6;s<=c.end+24;s+=6)route.push(station(to,s).a)
 const sim=await createPhysics({mode:'fare',endless:true,solids:t.solids,spawn:{p,q}})
 const clamp=(n:number)=>Math.max(-1,Math.min(1,n))
 try{
  let car=sim.read(),j=0,ticks=0,air=0
  while(t.pickup.z-car.p.z<c.end+12&&ticks++<2600){
   while(j+1<route.length&&distance(car.p,route[j])<8)j++
   const angle=direction(car.p,route[j])-direction(v(0,0,0),forward(car.q))
   const input=neutral()
   input.steer=clamp(3*Math.atan2(Math.sin(angle),Math.cos(angle))+.17*car.omega.y)
   input.throttle=Math.max(0,clamp(9-car.speed))
   input.brake=Math.max(0,clamp(car.speed-9))
   car=sim.step(input,[])
   if(car.airborne)air++
  }
  console.log(t.theme,from,to,ticks,air,car.severity,car.p.x,station(to,c.end+12).a.x)
  assert(!car.wreck&&ticks<2600)
  assert.equal(air,0)
  assert.equal(car.severity,0)
  assert(Math.abs(car.p.x-station(to,c.end+12).a.x)<4)
 }finally{sim.dispose()}
}
test('A driver can take each turn and continue downhill in either direction',async()=>{
 for(const theme of ['city','dirt','snow'] as const){
  const t=stage(0,0,theme)
  for(const c of t.crossings)for(const reverse of [false,true])await drive(t,c,reverse)
 }
})
