import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {SkinnedMesh,Vector3} from 'three/webgpu'
import {createPassenger} from '../../src/passengers/model'
import {acting,articulate,basePose,doorPose,unit,vec} from '../../src/passengers/animation/pose'
import {doorFraction,handle} from '../../src/passengers/door'

test('R10 · the same indexed garment spans the spine and both shoulders',()=>{
 for(let id=0;id<4;id++){
  const rig=createPassenger(id)
  const mesh=rig.root.getObjectByName('Tailored figure') as SkinnedMesh
  const g=mesh.geometry,ids=g.attributes.skinIndex,weights=g.attributes.skinWeight
  const parent=Array.from({length:ids.count},(_,j)=>j)
  const root=(j:number):number=>parent[j]===j?j:parent[j]=root(parent[j])
  const index=g.index!.array
  for(let j=0;j<index.length;j+=3){
   const a=root(index[j])
   parent[root(index[j+1])]=parent[root(index[j+2])]=a
  }
  const shoulders=[rig.left.arm,rig.right.arm].map(arm=>{
   const components=new Set<number>()
   for(let j=0;j<ids.count;j++){
    if(ids.getX(j)===rig.spine.userData.joint&&ids.getY(j)===arm.userData.joint&&weights.getY(j)>.4)components.add(root(j))
   }
   return components
  })
  assert.ok([...shoulders[0]].some(p=>shoulders[1].has(p)))
  rig.dispose()
 }
})

test('R10 · the eyelids close, the mouth opens and both return to rest independently of the hands',()=>{
 for(let id=0;id<4;id++){
  const rig=createPassenger(id)
  const mesh=rig.root.getObjectByName('Tailored figure') as SkinnedMesh
  const g=mesh.geometry,face=rig.head.userData.joint
  rig.grip!(1,.65)
  for(const target of [2,3]){
   const delta=g.morphAttributes.position![target]
   let moved=0
   for(let j=0;j<delta.count;j++){
    const d=new Vector3().fromBufferAttribute(delta,j).length()
    assert.ok(Number.isFinite(d))
    if(d>.002){
     assert.equal(g.attributes.skinIndex.getX(j),face)
     moved++
    }
   }
   assert.ok(moved>160)
  }
  const p=basePose(vec(),0)
  let closed=0
  for(let j=0;j<840;j++){
   acting(p,id,j/120,.9)
   rig.expression(p.blink,p.call)
   if(mesh.morphTargetInfluences![2]>.95)closed++
   assert.equal(mesh.morphTargetInfluences![1],.65)
  }
  assert.ok(closed>3&&closed<28)
  rig.expression(0,0)
  assert.deepEqual(mesh.morphTargetInfluences,[0,.65,0,0])
  rig.dispose()
 }
})

test('R10 · all four riders follow either moving handle and fit the seated pose',()=>{
 for(let id=0;id<4;id++){
  const rig=createPassenger(id)
  const mesh=rig.root.getObjectByName('Tailored figure') as SkinnedMesh
  for(const side of [-1,1] as const){
   const palm=(side===1?rig.right:rig.left).hand
   let gap=0
   for(let j=192;j<=254;j++){
    const t=j/480
    const {pose,feet}=doorPose(t,side)
    articulate(rig,unit,pose,feet)
    rig.root.updateMatrixWorld(true)
    gap=Math.max(gap,palm.localToWorld(vec(0,-.079,0)).distanceTo(handle(side,doorFraction(t))))
   }
   const {pose,feet}=doorPose(1,side)
   articulate(rig,unit,pose,feet)
   rig.root.updateMatrixWorld(true)
   mesh.computeBoundingBox()
   const crown=mesh.boundingBox!.max.y
   console.log({id,side,gap,crown})
   assert.ok(gap<.01&&crown<1.41)
  }
  rig.dispose()
 }
})
