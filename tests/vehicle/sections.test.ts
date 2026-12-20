import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {BufferAttribute,Mesh,Vector3} from 'three/webgpu'
import type {Car} from '../../src/contracts'
import {createSedan} from '../../src/art/vehicles'
import {sections} from '../../src/vehicle-visual/sections'

const parts=[
 'fender_front_left','fender_front_right','fender_rear_left','fender_rear_right',
 'bumper_front','bumper_rear','hood','trunk_lid',
 'door_front_left','door_front_right','door_rear_left','door_rear_right','roof','glass_windshield',
 'glass_rear_window','door_front_left','door_front_right','roof','roof'
]
function sample(zones:number[],amount:number){
 const state=Array.from({length:sections},(_,i)=>zones.includes(i)?amount:0)
 return {p:{x:0,y:0,z:0},q:{x:0,y:0,z:0,w:1},wheels:[],damage:[0,0,0,0],sections:state} as unknown as Car
}

test('each of the 19 section channels deforms its own panel progressively, with no wheel motion',()=>{
 const car=createSedan()
 try{
  assert.equal(parts.length,sections)
  const wheel=car.parts.wheel_pose_fl.position.clone()
  const measured=[]
  for(const [i,id] of parts.entries()){
   const geometry=(car.parts[id] as Mesh).geometry
   const pos=geometry.getAttribute('position'),rest=pos.array.slice()
   const peak=()=>{
    let displacement=0
    for(let j=0;j<pos.array.length;j+=3){
     displacement=Math.max(displacement,Math.hypot(
      pos.array[j]-rest[j],pos.array[j+1]-rest[j+1],pos.array[j+2]-rest[j+2]))
    }
    return displacement
   }
   car.apply(sample([i],.34))
   const partial=peak()
   assert.ok(partial>.008,id)
   car.apply(sample([i],.94))
   assert.ok(peak()>partial*2,id)
   measured.push([id,Math.round(peak()*1000)])
   assert.deepEqual(car.parts.wheel_pose_fl.position,wheel)
   assert.ok(geometry.getAttribute('normal').array.every(Number.isFinite))
   car.apply(sample([],0))
   assert.deepEqual(pos.array,rest,id)
  }
  console.log('R07 authored isolated max displacement at 94%, mm',JSON.stringify(measured))
 }finally{car.dispose()}
})

test('combined impacts, selective repairs, rear hinge motion and exact restoration',()=>{
 const car=createSedan()
 const meshes=Object.values(car.parts).filter((p):p is Mesh=>p instanceof Mesh)
 const saved=meshes.map(mesh=>({
  mesh,visible:mesh.visible,attrs:Object.entries(mesh.geometry.attributes).map(([name,attribute])=>
   [name,attribute.array.slice()] as const)
 }))
 try{
  const sash=car.parts.glass_door_rear_left
  const fracture=car.parts.fractures_door_rear_left as Mesh
  const screen=car.parts.fractures_windshield as Mesh
  const right=car.parts.door_front_right as Mesh
  const opposite=right.geometry.attributes.position.array.slice()
  const roof=(car.parts.roof as Mesh).geometry.attributes.position
  const front=(car.parts.door_front_left as Mesh).geometry
  const clean=front.attributes.position.array.slice()
  const left=sample([8,10],.85)
  car.apply(left)
  assert.deepEqual(right.geometry.attributes.position.array,opposite)
  assert.ok(front.attributes.abrasion.array.some((v:number)=>v>.5))
  assert.equal(fracture.visible,true)
  assert.equal(fracture.parent,sash.parent)
  const before=fracture.getWorldPosition(new Vector3())
  car.door!(-1,1)
  assert.ok(before.distanceTo(fracture.getWorldPosition(new Vector3()))>.1)
  car.door!(-1,0)
  const collapse=sample([13],.3)
  car.apply(collapse)
  const small=screen.geometry.drawRange.count
  assert.ok(small>0)
  assert.equal(fracture.visible,false)
  assert.deepEqual(front.attributes.position.array,clean)
  const roll=sample([12,13],1)
  car.apply(roll)
  assert.equal(fracture.visible,true) // Roof buckling also stresses the sash.
  const damaged=roof.array.slice()
  assert.ok(screen.geometry.drawRange.count>small)
  const all=sample(parts.map((_,i)=>i),1)
  car.apply(all)
  car.apply(roll)
  assert.deepEqual(roof.array,damaged)
  const position=screen.geometry.attributes.position
  assert.ok(position instanceof BufferAttribute)
  const version=position.version
  car.apply(roll)
  assert.equal(position.version,version)
  car.apply(sample([],0))
  assert.equal(screen.geometry.drawRange.count,0)
  for(const {mesh,visible,attrs} of saved){
   assert.equal(mesh.visible,visible,mesh.name)
   for(const [name,values] of attrs)assert.deepEqual(mesh.geometry.attributes[name].array,values,mesh.name+' / '+name)
  }
 }finally{car.dispose()}
})
