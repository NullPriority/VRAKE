import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Box3,Mesh,Vector3} from 'three/webgpu'
import {createTrack} from '../../src/world'
import {createTraffic,resetTraffic,spinTraffic} from '../../src/traffic'

const plans=createTrack('descent').solids.filter(s=>s.kind==='traffic')
test('Three distinct bodies and two rolling axles fit each authoritative OBB',()=>{
 assert.equal(plans.length,3)
 assert.deepEqual(createTrack('fare').solids.filter(s=>s.kind==='traffic').map(s=>[s.id,s.size]),plans.map(s=>[s.id,s.size]))
 const models=new Set<string>()
 for(const s of plans){
  const group=createTraffic(s)
  models.add(group.userData.model)
  assert.equal(group.name,s.id)
  assert.equal(group.children.length,3)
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
   assert.ok(c.castShadow&&c.receiveShadow)
  }
  assert.ok(triangles<14000)
  for(let j=0;j<12;j++){
   assert.ok(envelope.containsBox(new Box3().setFromObject(group,true)),s.id+' mesh beyond physical envelope')
   spinTraffic(group,.173)
  }
  console.log(JSON.stringify({id:s.id,name:group.userData.model,triangles,min:bounds.min,max:bounds.max}))
 }
 assert.equal(models.size,3)
})
test('Wheel spin is signed, reversible and isolated from world pose, body and collision',()=>{
 for(const s of plans){
  const original=structuredClone(s)
  const group=createTraffic(s)
  group.position.copy(s.p);group.quaternion.copy(s.q)
  const position=group.position.clone(),q=group.quaternion.clone()
  const [body,front,rear]=group.children
  const radius=group.userData.tireRadius
  spinTraffic(group,radius*Math.PI)
  assert.ok(Math.abs(front.rotation.x+Math.PI)<1e-7)
  assert.equal(front.rotation.x,rear.rotation.x)
  spinTraffic(group,-radius*Math.PI)
  assert.ok(Math.abs(front.rotation.x)<1e-7)
  spinTraffic(group,27000)
  assert.ok(Math.abs(front.rotation.x)<Math.PI*2)
  resetTraffic(group)
  assert.equal(front.rotation.x,0);assert.equal(rear.rotation.x,0)
  assert.equal(body.rotation.x,0)
  assert.ok(group.position.equals(position));assert.ok(group.quaternion.equals(q))
  assert.deepEqual(original,s)
 }
})
