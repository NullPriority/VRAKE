import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Box3,Group,Mesh,Vector3} from 'three/webgpu'
import type {Solid} from '../../src/contracts'
import {createTrack} from '../../src/world'
import {createTraffic,resetTraffic,spinTraffic,disposeTraffic,trafficCatalog,trafficFamilies} from '../../src/traffic'

const plans:Solid[]=trafficFamilies.map((family,i)=>({
 family,id:'traffic'+i,kind:'traffic',size:trafficCatalog[family].size,
 p:{x:6,y:2,z:-3},q:{x:0,y:.6,z:0,w:.8}
}))

test('Each scheduled traffic body maps to its matching vehicle',()=>{
 for(const mode of ['descent','fare'] as const){
  const traffic=createTrack(mode).solids.filter(s=>s.kind==='traffic')
  assert.ok(traffic.length>=3)
  for(const s of traffic){
   const actor=createTraffic(s)
   const plan=plans.find(o=>o.family===actor.userData.family)
   assert.ok(plan)
   if(s.family)assert.equal(actor.userData.family,s.family)
   assert.deepEqual(plan.size,s.size)
   disposeTraffic(actor)
  }
 }
})

test('The five bodies, windows and rolling axles fit each authoritative OBB',()=>{
 const models=new Set<string>()
 for(const s of plans){
  const group=createTraffic(s)
  models.add(group.userData.model)
  assert.equal(group.name,s.id)
  assert.equal(group.children.length,4)
  assert.deepEqual(group.position,new Vector3())
  const bounds=new Box3().setFromObject(group,true)
  assert.ok(Math.abs(bounds.min.y+s.size.y/2+.06)<1e-5)
  const envelope=new Box3(
    new Vector3(-s.size.x/2,-s.size.y/2-.06,-s.size.z/2),
    new Vector3(s.size.x/2,s.size.y/2,s.size.z/2)
  ).expandByScalar(1e-5)
  const size=bounds.getSize(new Vector3())
  assert.ok(size.x>.95*s.size.x&&size.z>.95*s.size.z&&size.y>.95*s.size.y)
  let triangles=0
  for(const c of group.children){
   assert.ok(c instanceof Mesh)
   const geometry=c.geometry
   const n=geometry.getAttribute('position').count
   assert.ok(geometry.index&&geometry.index.array.every((i:number)=>i>=0&&i<n))
   for(const name of ['position','color','normal','finish']){
    const a=geometry.getAttribute(name)
    assert.equal(a.count,n)
    assert.ok(a.array.every(Number.isFinite))
   }
   triangles+=geometry.index.count/3
   assert.ok(c.receiveShadow)
   if(c.name==='glazing'){
    assert.ok(!c.castShadow&&c.material.transparent&&!c.material.depthWrite)
    assert.ok(c.material.opacity>0&&c.material.opacity<.65)
   }else assert.ok(c.castShadow)
  }
  assert.ok(triangles<14000)
  for(let j=0;j<12;j++){
   assert.ok(envelope.containsBox(new Box3().setFromObject(group,true)),s.id+' mesh beyond physical envelope')
   spinTraffic(group,.173)
  }
  disposeTraffic(group)
  console.log(JSON.stringify({id:s.id,name:group.userData.model,triangles,min:bounds.min,max:bounds.max}))
 }
 assert.equal(models.size,5)
})
test('Wheel spin is signed, reversible and isolated from world pose, body and collision',()=>{
 for(const s of plans){
  const original=structuredClone(s)
  const group=createTraffic(s)
  group.position.copy(s.p);group.quaternion.copy(s.q)
  const position=group.position.clone(),q=group.quaternion.clone()
  const [body,front,rear]=group.children
  const radius=group.userData.tireRadius
  const originalBodyRotation=body.rotation.clone()
  spinTraffic(group,radius*Math.PI)
  assert.ok(Math.abs(front.rotation.x+Math.PI)<1e-7)
  assert.equal(front.rotation.x,rear.rotation.x)
  spinTraffic(group,-radius*Math.PI)
  assert.ok(Math.abs(front.rotation.x)<1e-7)
  spinTraffic(group,27000)
  assert.ok(Math.abs(front.rotation.x)<Math.PI*2)
  resetTraffic(group)
  assert.equal(front.rotation.x,0);assert.equal(rear.rotation.x,0)
  assert.ok(body.rotation.equals(originalBodyRotation))
  assert.ok(group.position.equals(position));assert.ok(group.quaternion.equals(q))
  assert.deepEqual(original,s)
  disposeTraffic(group)
 }
})


test('15 active cars share one buffer set per family with independent pose and retirement',()=>{
 const scene=new Group()
 const cars=Array.from({length:15},(_,i)=>{
  const actor=createTraffic({...plans[i%5],id:'district/1900/car/'+i})
  scene.add(actor)
  return actor
 })
 const buffers=new Set(cars.flatMap(o=>o.children.map(c=>(c as Mesh).geometry)))
 assert.equal(buffers.size,15)
 const stats={disposed:0}
 for(const g of buffers)g.addEventListener('dispose',()=>{stats.disposed++})
 for(let i=0;i<5;i++){
  const a=cars[i],b=cars[i+5],c=cars[i+10]
  assert.ok(new Set([a,b,c].map(g=>g.userData.color)).size>=2)
  spinTraffic(a,.4)
  assert.notEqual(a.children[1].rotation.x,b.children[1].rotation.x)
  for(let j=0;j<4;j++)assert.equal((a.children[j] as Mesh).geometry,(c.children[j] as Mesh).geometry)
  disposeTraffic(a)
  disposeTraffic(a)
  disposeTraffic(b)
  assert.equal(a.parent,null)
  assert.equal(c.parent,scene)
  assert.equal(stats.disposed,0)
 }
 for(const actor of cars.slice(10))disposeTraffic(actor)
 assert.equal(scene.children.length,0)
 assert.equal(stats.disposed,15)
 for(const actor of cars.slice(0,5)){
  const d=createTraffic({...plans.find(p=>p.family===actor.userData.family)!,id:actor.name})
  assert.equal(d.userData.color,actor.userData.color)
  for(const c of d.children)assert.ok(!buffers.has((c as Mesh).geometry))
  disposeTraffic(d)
 }
})
