import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Vector3,Raycaster,Mesh,type Object3D} from 'three/webgpu'
import {createSedan} from '../../src/art/vehicles'
import {doorFraction,handle,hinge,seat,swing} from '../../src/passengers/door'
import type {Car} from '../../src/contracts'

test('D1 moving panel, handle and glass rotate together around each fixed jamb',()=>{
 const sedan=createSedan()
 sedan.taxi(true)
 const meshes:Object3D[]=[]
 sedan.root.traverseVisible(o=>{if(o instanceof Mesh)meshes.push(o)})
 for(const side of [-1,1] as const){
  const suffix=side===-1?'left':'right'
  const pin=sedan.parts['hinge_rear_'+suffix]
  const glass=sedan.parts['glass_door_rear_'+suffix]
  const door=sedan.parts['door_rear_'+suffix]
  assert.equal(door.parent,pin)
  assert.equal(glass.parent,pin)
  assert.deepEqual(pin.position,new Vector3().copy(hinge(side)))
  sedan.root.updateMatrixWorld(true)
  const rest=door.matrixWorld.clone(),fixed=sedan.parts.glass_rear_window.matrixWorld.clone()
  const grab=door.worldToLocal(new Vector3().copy(handle(side)))
  const hit=(y:number,z:number)=>{
   const ray=new Raycaster(new Vector3(2*side,y,z),new Vector3(-side,0,0),0,1.47)
   return ray.intersectObjects(meshes,false).map(o=>o.object.name)
  }
  assert(hit(.61,.58).includes(door.name))
  assert(hit(1.17,.58).includes(glass.name))
  for(const f of [0,.125,.25,.5,.75,1]){
   sedan.door!(side,f)
   sedan.root.updateMatrixWorld(true)
   assert(Math.abs(pin.rotation.y-side*f*swing)<1e-10)
   assert(door.localToWorld(grab.clone()).distanceTo(handle(side,f))<1e-6)
   assert(sedan.parts.glass_rear_window.matrixWorld.equals(fixed))
  }
  for(const y of [.525,.6,.79,.95,1.08,1.21])for(const z of [.56,.615,.68]){
   assert.deepEqual(hit(y,z),[],side+' '+y+' '+z+' clear entry')
  }
  sedan.door!(side,0)
  sedan.root.updateMatrixWorld(true)
  assert(door.matrixWorld.equals(rest))
  sedan.door!(side,1)
  sedan.taxi(false)
  assert.equal(Math.abs(pin.rotation.y),0)
  sedan.taxi(true)
 }
 sedan.dispose()
})
test('D2 seated hips, footwell and roof measured from visible geometry',()=>{
 const s=createSedan()
 s.root.updateMatrixWorld(true)
 const meshes:Object3D[]=[]
 s.root.traverseVisible(o=>{if(o instanceof Mesh)meshes.push(o)})
 for(const side of [-1,1] as const){
  const {x,y,z}=seat(side)
  function height(h:number,d:number,sign=-1){
   return new Raycaster(new Vector3(x,h,d),new Vector3(0,sign,0)).intersectObjects(meshes,false)[0].point.y
  }
  const cushion=height(y,z),floor=height(.408,.226),roof=height(1.31,z,1)
  console.log({side,cushion,floor,roof})
  assert(cushion>.419&&cushion<.47)
  assert(floor>.259&&floor<.289)
  assert(roof>1.38)
 }
 s.dispose()
})
test('D3 normalized service clock, moving root, deformation and reset',()=>{
 const sedan=createSedan()
 const p=sedan.parts.hinge_rear_left
 assert.equal(doorFraction(.4),0)
 assert.equal(doorFraction(.53),1)
 assert.equal(doorFraction(.85),1)
 assert.equal(doorFraction(1),0)
 const c={p:{x:518,y:18,z:-852},q:{x:0,y:1,z:0,w:0},wheels:[],damage:[0,0,.5,0]} as unknown as Car
 sedan.door!(-1,1)
 sedan.apply(c)
 sedan.root.updateMatrixWorld(true)
 assert.equal(p.rotation.y,-swing)
 assert(Math.abs(p.getWorldPosition(new Vector3()).x-518.805)<1e-6)
 sedan.probe(0)
 assert.equal(p.rotation.y,0)
 sedan.dispose()
})
