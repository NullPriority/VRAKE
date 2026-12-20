import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import * as T from 'three/webgpu'
import type {Car,HUD} from '../../src/contracts'
import {createEndlessTrack} from '../../src/world'
import {stage} from '../../src/world/endless'
import {createEndlessWayfinding} from '../../src/trackside/endless'
import {createDownhill} from '../../src/art/world/endless'

test('Street guidance limits paint to the decision and preserves the two destination markers',()=>{
 const leg=stage(0)
 const route=leg.routes[0]
 for(const guidance of [undefined,'street','full'] as const){
  const guide=createEndlessWayfinding({...createEndlessTrack(),guidance})
  const car={p:leg.pickup,q:{x:0,y:0,z:0,w:1}} as Car
  const hud={tick:0,stage:0,stageX:0,targets:[{type:'pickup',p:leg.pickup}],dwell:0} as HUD
  guide.apply(car,hud)
  assert(guide.root.getObjectByName('Pickup · curb box')!.visible)
  hud.targets=[{type:'drop',p:route.destination,label:'Stop'}]
  hud.routes=leg.routes
  guide.apply(car,hud)
  const arrows=guide.root.getObjectByName('Guide paint · '+route.risk) as T.Mesh
  assert(arrows.visible)
  const count=arrows.geometry.drawRange.count/36
  assert(guidance==='full'?count>30:count>=3&&count<=6)
  guide.apply({...car,p:route.via[36]},hud)
  assert.equal(arrows.visible,guidance==='full')
  guide.apply({...car,p:route.destination},hud)
  assert(guide.root.getObjectByName('Delivery · stop inside')!.visible)
 }
})

test('Street crests share the asphalt and distant detail is culled without rebuilding facade geometry',()=>{
 const env=createDownhill(createEndlessTrack())
 try{
  const camera=new T.PerspectiveCamera()
  let groups=0,saved=0
  env.root.traverse(o=>{
   if(o instanceof T.Mesh)assert(!o.name.endsWith('/plate'))
   if(!(o instanceof T.LOD))return
   groups++
   const near=o.levels[0].object
   const detail=near.children[0] as T.Mesh
   camera.position.copy(o.position)
   camera.updateMatrixWorld()
   o.updateWorldMatrix(true,true)
   o.update(camera)
   assert(near.visible)
   camera.position.z+=178
   camera.updateMatrixWorld()
   o.update(camera)
   assert(!near.visible)
   saved+=detail.geometry.index!.count/3
  })
  assert(groups>10&&saved>10000&&saved<300000,'District detail must stay within 300k culled triangles')
  console.log('Facade groups and cullable triangles',groups,saved)
 }finally{env.dispose()}
})
