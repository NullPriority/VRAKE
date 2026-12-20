import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Box3,SkinnedMesh,Vector3 } from 'three/webgpu'
import {createPassenger} from '../../src/passengers/model'

for(let id=0;id<4;id++)test('adult passenger '+id+' has weighted limbs, a shoulder-to-wrist chain and a seat-compatible height',()=>{
 const rig=createPassenger(id)
 const mesh=rig.root.children.find(o=>o instanceof SkinnedMesh) as SkinnedMesh
 const g=mesh.geometry
 assert.equal(mesh.skeleton.bones.length,16)
 const index=g.attributes.skinIndex.array
 const weight=g.attributes.skinWeight.array
 const live=new Set<number>()
 let blends=0
 for(let i=0;i<index.length;i+=4){
  let sum=0
  for(let j=0;j<4;j++){
   const value=weight[i+j]
   assert.ok(value>=0&&value<=1)
   if(value>0)live.add(index[i+j])
   sum+=value
  }
  if(weight[i+1]>0)blends++
  assert.ok(Math.abs(sum-1)<1e-5)
 }
 assert.equal(live.size,16)
 assert.ok(blends>=48)
 const arm=rig.right.arm.userData.joint
 const vertex=index.findIndex((n,i)=>i%4===0&&n===arm)/4
 assert.ok(vertex>=0)
 const before=mesh.getVertexPosition(vertex,new Vector3())
 rig.right.arm.rotation.z=1.3
 rig.root.updateMatrixWorld(true)
 const posed=mesh.getVertexPosition(vertex,new Vector3())
 assert.ok(before.distanceTo(posed)>.041)
 rig.right.arm.rotation.z=0
 rig.root.updateMatrixWorld(true)
 assert.ok(before.distanceTo(mesh.getVertexPosition(vertex,new Vector3()))<1e-6)
 const rest=new Box3().setFromObject(rig.root,true)
 assert.ok(rest.min.y>-.001&&rest.min.y<.001)
 assert.ok(rest.max.y>1.63&&rest.max.y<1.78)
 rig.gear.visible=false
 rig.hips.position.set(.388,.522,.677)
 for(const side of [rig.left,rig.right]){
  side.thigh.rotation.x=1.8
  side.shin.rotation.x=-1.67
  side.foot.rotation.x=-.13
 }
 rig.spine.rotation.x=-.104
 rig.root.updateMatrixWorld(true)
 const seat=new Box3().setFromObject(mesh,true)
 assert.ok(seat.max.y<1.41)
 console.log(rig.root.name,{joints:live.size,blends,vertices:g.attributes.position.count,triangles:g.index!.count/3,heightM:rest.max.y,seatedTopM:seat.max.y})
 let disposed=0
 g.addEventListener('dispose',()=>disposed++)
 rig.dispose()
 assert.equal(disposed,1)
})
