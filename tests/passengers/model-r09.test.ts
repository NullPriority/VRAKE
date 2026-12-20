import { test } from 'node:test'
import {strict as assert} from 'node:assert'
import {SkinnedMesh,Vector3} from 'three/webgpu'
import {createPassenger} from '../../src/passengers/model'

test('R09 each hand articulates independently with finite skin, woven cloth and reversible finger curls',()=>{
 const widths=new Set<number>()
 for(let i=0;i<4;i++){
  const rig=createPassenger(i)
  const mesh=rig.root.children.find(n=>n instanceof SkinnedMesh) as SkinnedMesh
  const geom=mesh.geometry
  widths.add(rig.right.arm.position.x)
  for(const [name,attribute] of Object.entries(geom.attributes)){
   assert.equal(attribute.count,geom.attributes.position.count,name)
   assert.ok(attribute.array.every(Number.isFinite),name)
  }
  for(const side of [-1,1] as const){
   const bone=(side<0?rig.left:rig.right).hand.userData.joint
   const morph=geom.morphAttributes.position![side<0?0:1]
   const delta=new Vector3()
   let affected=0,peak=0,tip=0
   for(let j=0;j<morph.count;j++){
    delta.fromBufferAttribute(morph,j)
    assert.ok(Number.isFinite(delta.lengthSq()))
    if(delta.lengthSq()===0)continue
    assert.equal(geom.attributes.skinIndex.getX(j),bone)
    if(peak<delta.length()){peak=delta.length();tip=j}
    affected++
   }
   const rest=mesh.getVertexPosition(tip,new Vector3())
   rig.grip!(side,1)
   const moved=mesh.getVertexPosition(tip,new Vector3())
   assert.ok(rest.distanceTo(moved)>.04)
   rig.grip!(side,0)
   assert.ok(rest.distanceTo(mesh.getVertexPosition(tip,new Vector3()))<1e-7)
   assert.ok(affected>140)
   console.log({rider:i,side,affected,peakM:peak})
  }
  rig.dispose()
 }
 assert.equal(widths.size,3)
})
