import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import * as T from 'three/webgpu'
import {terminal} from '../../src/trackside/terminal'
import {badge} from '../../src/trackside/farePaint'

for(const pickup of [false,true])test((pickup?'Pickup':'Drop')+' station follows grade, owns no collision and clears the sweep',()=>{
 const parent=new T.Group(),sign=badge().mesh
 const draw=terminal(parent,pickup)
 assert.equal(parent.children.length,2)
 const [canopy,lights]=parent.children as T.Mesh[]
 const p={x:12,y:8,z:-17}
 let reads=0
 const ground=(x:number,z:number)=>{reads++;return 8+(z+17)*.08}
 sign.visible=true;sign.scale.set(7,2,1);sign.position.set(12,16,-17)
 draw(sign,p,ground,21,900)
 assert.equal(reads,pickup?4:8)
 assert(canopy.visible&&lights.visible)
 assert(canopy.position.equals(sign.position))
 for(const mesh of [lights,canopy]){
  const g=mesh.geometry
  assert(g.index&&g.index.count<4200)
  assert(g.attributes.position.array.every(Number.isFinite))
  g.computeBoundingBox()
  const size=g.boundingBox!.getSize(new T.Vector3())
  assert(Math.min(size.x,size.y,size.z)>.035)
 }
 const prior=lights.position.y
 draw(sign,p,ground,19,920)
 assert.equal(reads,pickup?4:8)
 assert.notEqual(lights.position.y,prior)
 draw(sign,p,ground,5,944,true)
 assert(!lights.visible&&!canopy.visible)
 draw(sign,{...p,z:-44},ground,21,1000)
 assert.equal(reads,pickup?8:16)
})
