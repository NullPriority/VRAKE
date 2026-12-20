import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Vector3,Group,Mesh} from 'three/webgpu'
import {createTrack} from '../../src/world'
import {islandHeight,uplandHeight} from '../../src/scenery/relief/field'
import {point,v} from '../../src/world/streets'
import {passage,shipping} from '../../src/scenery/water/plan'
import {stageWater} from '../../src/scenery/marina'
import type {V} from '../../src/contracts'

for(const mode of ['descent','fare'] as const)test(mode+' pilot channel and static vessel placement',()=>{
 const t=createTrack(mode),f=mode==='fare',plan=shipping(f)
 const grade=({x,z}:V)=>Math.max(islandHeight(x,z,f),uplandHeight(t,x,z))
 const samples=plan.lanes.flatMap(lane=>Array.from({length:160},(_,i)=>passage(lane,i*(2*Math.PI/Math.abs(lane[5]))/160)))
 const depth=Math.max(...samples.flatMap(({p,h})=>[-2,2].flatMap(x=>[-6,0,6].map(z=>grade(point(p,h,x,z))))))
 const piers=plan.piers.map(([x,z,h])=>{
  const center=v(x,0,z)
  const points=Array.from({length:13},(_,i)=>point(center,h,i*8-48,0))
  const pier=Math.max(...points.map(grade))
  const hull=Math.max(...points.slice(2,-2).flatMap(p=>[17,34].map(q=>grade(point(p,h,0,q)))))
  const pilot=Math.min(...samples.flatMap(({p})=>{
    const dx=p.x-x,dz=p.z-z,a=dx*Math.cos(h)+dz*Math.sin(h),b=dx*Math.sin(h)-dz*Math.cos(h)
    return Math.hypot(Math.max(0,Math.abs(a)-55),Math.max(0,b-35,-14-b))
  }))
  return {x,z,pier,hull,pilot}
 })
 const beacon=plan.beacons.map(([x,z])=>grade(v(x,0,z)))
 const sail=plan.slips.map(([x,z])=>Math.max(...[0,1,2].map(i=>grade(v(x+9*Math.sin(i*2.4),0,z+9*(i-1))))))
 console.log(JSON.stringify({mode,depth,piers,beacon,sail}))
 assert.ok(depth<0)
 assert.ok(piers.every(p=>p.pilot>7&&p.hull<0))
 assert.ok(beacon.every(h=>h<0))
 assert.ok(sail.every(h=>h<0))
})

test('Stage water covers only coast and meets adjoining stage',()=>{
 const a=new Group(),b=new Group()
 stageWater(a,v(0,121,-168)); stageWater(b,v(0,95,-504))
 const get=(g:Group)=>{
  const terrain=g.children[0] as Mesh
  const points=terrain.geometry.attributes.position
  const v=new Vector3()
  let lo=Infinity,hi=-Infinity
  for(const i of terrain.geometry.index!.array){
   v.fromBufferAttribute(points,i)
   assert.ok(Math.abs(v.x)>=80)
   hi=Math.max(hi,v.y);lo=Math.min(lo,v.y)
  }
  return {lo,hi}
 }
 assert.equal(get(a).lo,get(b).hi)
})
