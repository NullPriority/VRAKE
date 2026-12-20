import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {neutral,type Track,type Solid} from '../../src/contracts'
import {createPhysics,type Simulation} from '../../src/sim'
import {norm,sub,sum,vec,identity} from '../../src/sim/math'
import {createYard} from '../../src/yard'
import {createEndlessTrack} from '../../src/world'

const report:Record<string,unknown>={}
function tile(i:number,offset:number):Solid{
 const near=15-30*i+offset,far=near-30
 const a=vec(-8,-92,near),b=vec(8,-92,near),c=vec(8,-92,far),d=vec(-8,-92,far)
 return {id:'tile/'+i,kind:'road',p:vec(),size:vec(1,1,1),q:identity,points:[a,b,c,a,c,d]}
}

test('O1 move the Rapier origin only at stage eight, retain absolute witnesses and replay',async()=>{
 async function sample(endless:boolean){
  const offset=-2352
  const track:Track={mode:'fare',endless,spawn:{p:vec(0,-91.96,offset),q:identity},solids:[tile(0,offset),tile(1,offset)]}
  const s=await createPhysics(track) as Simulation
  const hash=createHash('sha256')
  const checkpoints=[]
  let stage=0,peakDy=0,minSupport=4
  // Stay below the endless performance map so both runs use the same thrust.
  for(let tick=0;tick<2400&&stage<12;tick++){
   const c=s.step({...neutral(),throttle:.48},[])
   const next=Math.floor((15+offset-c.p.z)/30)
   const contacts=c.wheels.filter(w=>w.contact)
   if(tick>100)minSupport=Math.min(minSupport,contacts.length)
   for(const w of contacts){
    assert(w.contactPoint!.z<offset+3)
    peakDy=Math.max(peakDy,Math.abs(w.contactPoint!.y+92))
   }
   assert(!c.wreck&&!c.airborne)
   if(next===stage)continue
   stage=next
   const anchor=s.origin?.anchor
   if(stage<=8)assert(!anchor)
   if(endless&&stage>8){
    assert(anchor)
    assert(Math.abs(s.cell.translation().z)<140)
    assert(Math.abs(s.read().p.z-c.p.z)<.0001)
   }
   s.stream(stage<2?[]:['tile/'+(stage-2)],[tile(stage+1,offset)])
   hash.update(s.snapshot())
   checkpoints.push({tick,stage,z:c.p.z,anchor,localZ:s.cell.translation().z})
  }
  assert(stage===12&&minSupport>=3&&peakDy<.003)
  s.dispose()
  return {checkpoints,peakDy,minSupport,digest:hash.digest('hex')}
 }
 const first=await sample(true),again=await sample(true),ordinary=await sample(false)
 assert.deepEqual(first,again)
 assert.deepEqual(first.checkpoints.slice(0,8),ordinary.checkpoints.slice(0,8))
 report.seams=first
})

test('O2 stage 56 and stage one million retain sub-metre braking and four-wheel rest',async()=>{
 const rows=[]
 for(const index of [56,1000000]){
  const track=createEndlessTrack(index)
  const s=await createPhysics(track) as Simulation
  assert(s.origin?.anchor)
  let c=s.read()
  for(let tick=0;tick<300;tick++)c=s.step({...neutral(),handbrake:true},[])
  const initial=c.p
  assert(norm(sub(initial,track.spawn.p))<.11&&c.speed<.035)
  for(let tick=0;tick<80;tick++)c=s.step({...neutral(),throttle:.2},[])
  const d=initial.z-c.p.z
  assert(d>.15&&d<.5)
  for(let tick=0;tick<120;tick++)c=s.step({...neutral(),handbrake:true},[])
  assert(c.speed<.09&&c.wheels.every(w=>w.contact))
  rows.push({index,origin:s.origin.anchor,creepM:d,speedAfterBrake:c.speed,local:s.cell.translation(),absolute:c.p})
  s.dispose()
 }
 report.stop=rows
})

test('O3 a moving released tire, crush, contacts and recovery remain in the same frame',async()=>{
 const t=createYard(),d=vec(0,-1366,-18816)
 t.spawn.p=sum(vec(12,.04,0),d)
 for(const o of t.solids)o.p=sum(o.p,d)
 const s=await createPhysics({...t,endless:true,startStage:55} as Track) as Simulation
 let before=s.read()
 let sawHit=false
 for(let i=0;i<394;i++){
  before=s.step({...neutral(),throttle:1},[])
  if(before.impacts.some(e=>e.id==='pole'&&e.point.z<d.z-35))sawHit=true
 }
 assert(sawHit&&before.detached?.length===1)
 const anchor0=s.origin!.anchor
 s.stream([],[])
 const after=s.step({...neutral(),throttle:1},[])
 assert.notDeepEqual(anchor0,s.origin!.anchor)
 const carDelta=norm(sub(after.p,before.p))
 const tireDelta=norm(sub(after.detached![0].p,before.detached[0].p))
 assert(carDelta<.04&&tireDelta<.06&&tireDelta>.01)
 assert(after.wheels.filter(w=>w.contact).length===3&&after.wheels[1].failed)
 const target={p:sum(d,vec(-35,.04,0)),q:identity}
 s.recover(target)
 assert(norm(sub(s.read().p,target.p))<.001)
 assert.deepEqual(s.read().damage,after.damage)
 assert.deepEqual(s.read().detached,after.detached)
 report.release={carDelta,tireDelta,anchor0,anchor1:s.origin!.anchor,damage:after.damage,recovered:s.read().p}
 s.dispose()
})

test.after(()=>{
 if(process.env.VRAKE_RECORD_PHYSICS==='1')writeFileSync('docs/work/evidence/physics/origin.json',JSON.stringify(report,null,2)+'\n')
})
