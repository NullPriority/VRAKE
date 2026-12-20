import * as T from 'three/webgpu'
import type {Sedan} from '../../assets'
import type { Car } from '../../contracts'
import { bindCrush, displacement } from '../../vehicle-visual/crush'
import { body } from './body'
import { cabin } from './cabin'
import { fascias } from './fascia'
import { floor } from './floor'
import { type Add, paint, Part } from './forge'
import { center, side, strake } from './spec'
import { wheel } from './wheel'
import { scars, tornMount } from './damage'
import {bounded,hinge,swing} from '../../passengers/door'
export { strake } from './spec'

export function createSedan():Sedan{
 const parts:Sedan['parts']={}
 const materials=new Map<string,T.Material>()
 const meshes:T.Mesh[]=[]
 const group=(name:string,parent?:T.Object3D)=>{
  const node=new T.Group()
  node.name=name
  if(parent)parent.add(node)
  parts[name]=node
  return node
 }
 const root=group('vehicle_root'),chassis=group('chassis_visual',root)
 const build=(part:Part,parent:T.Object3D)=>{
  if(!materials.has(part.category))materials.set(part.category,paint(part.category))
  const mesh=part.build(materials.get(part.category)!)
  parts[part.id]=mesh
  meshes.push(mesh)
  parent.add(mesh)
  return mesh
 }
 const debris=new T.Group()
 debris.name='detached_wheels'
 const panels:Part[]=[]
 const add:Add=(id,pivot,category)=>{
  const panel=new Part(id,pivot,category)
  panels.push(panel)
  return panel
 }
 const doors=body(add)
 fascias(add)
 cabin(add,doors)
 floor(add)
 const scarIds=strake.wheels.map((tag,i)=>{
  const id='scars_'+tag
  scars(add(id,center(i),'trim'),i)
  return id
 })
 const bindings=panels.map(p=>bindCrush(build(p,chassis)))
 // Bind in rest coordinates before reparenting. Deformation stays local to
 // the panel and the complete sash follows the same physical hinge pivot.
 const pivots=([-1,1] as const).map(side=>{
  const name=side<0?'left':'right'
  const pin=group('hinge_rear_'+name,chassis)
  pin.position.copy(hinge(side))
  for(const id of ['door_rear_'+name,'glass_door_rear_'+name]){
   const part=parts[id]
   part.position.sub(pin.position)
   pin.add(part)
  }
  return pin
 })
 function close(){for(const pin of pivots)pin.rotation.y=0}
 const wheels=strake.wheels.map((tag,i)=>{
  const pose=group('wheel_pose_'+tag,root)
  const [x,y,z]=center(i)
  pose.position.set(x,y,z)
  const socket=group('socket_suspension_'+tag,chassis)
  socket.position.set(x,strake.socketY,z)
  const rotor=new Part('wheel_'+tag,[0,0,0],'wheel'), brake=new Part('brake_'+tag,[0,0,0],'metal')
  const brakeDisc=new Part('disc_'+tag,[0,0,0],'metal')
  wheel(rotor,brake,side(i),brakeDisc)
  const disc=build(brakeDisc,pose)
  build(brake,pose)
  const spin=build(rotor,pose)
  const mountPart=new Part('torn_mount_'+tag,[0,0,0],'metal')
  tornMount(mountPart,i)
  const mount=build(mountPart,pose)
  mount.visible=false
  const scuffs=parts[scarIds[i]]
  scuffs.visible=false
  // Both wheel instances share one geometry. Only one can be visible.
  const loose=spin.clone()
  loose.name='detached_'+tag
  loose.visible=false
  debris.add(loose)
  return {pose,socket,restMount:socket.position.clone(),spin,disc,loose,mount,scuffs}
 })
 parts.taxi_sign.visible=false
 function ownership(lost:Car['detached']=[]){
  for(let i=0;i<wheels.length;i++){
   const {loose,spin,mount}=wheels[i]
   const detached=lost.find(w=>w.index===i)
   mount.visible=loose.visible=!!detached
   spin.visible=!detached
   if(detached){
    // Authoritative world transform includes both the hub steering and
    // wheel spin at release. Do not inherit the chassis or postmultiply.
    loose.position.copy(detached.p)
    loose.quaternion.copy(detached.q)
    loose.userData.epoch=detached.epoch
    loose.userData.tick=detached.tick
   }else if(loose.userData.epoch!==undefined){
    loose.position.set(0,0,0)
    loose.quaternion.identity()
    delete loose.userData.epoch
    delete loose.userData.tick
   }
  }
 }
 const shifts=wheels.map(()=>new T.Vector3())
 const shift=new T.Vector3()
 const last=[0,0,0,0]
 function setDamage(damage:number[],rails?:Car['rails']){
  let dirty=0,active=0
  for(let i=0;i<4;i++){
   const {socket,restMount,scuffs}=wheels[i]
   scuffs.visible=damage[i]>=.23
   displacement(shift,i,damage[i],rails)
   socket.position.copy(restMount).add(shift)
   // Preserve exact socket locations. Avoid re-uploading dense paint and
   // chassis buffers for elastic motions under two millimeters.
   if(damage[i]===0&&shift.lengthSq()<4e-6)shift.set(0,0,0)
   const moved=shift.distanceToSquared(shifts[i])>=4e-6
   if(moved||last[i]!==damage[i]||(!rails&&shifts[i].lengthSq()>0)){
    shifts[i].copy(shift)
    last[i]=damage[i]
    dirty|=1<<i
   }
   if(shifts[i].lengthSq()>0||damage[i]>0)active|=1<<i
  }
  if(dirty)for(const binding of bindings)binding?.(dirty,active,shifts,damage)
 }
 return {
  root,debris,parts,revision:strake.revision,
  door(side,fraction){pivots[side<0?0:1].rotation.y=side*swing*bounded(fraction)},
  taxi(active){parts.taxi_sign.visible=active;if(!active)close()},
  probe(amount){close();ownership();setDamage([T.MathUtils.clamp(amount,0,1),0,0,0])},
  apply(car){
   root.position.copy(car.p)
   root.quaternion.copy(car.q)
   ownership(car.detached)
   for(const [i,state] of car.wheels.entries()){
    const {pose,spin,disc}=wheels[i]
    pose.position.copy(state.center)
    pose.rotation.set(0,state.steer,state.failed?side(i)*.28:0,'YXZ')
    spin.rotation.x=disc.rotation.x=state.spin
   }
   setDamage(car.damage,car.rails)
  },
  dispose(){
   for(const mesh of meshes)mesh.geometry.dispose()
   for(const material of materials.values())material.dispose()
   root.removeFromParent()
   debris.removeFromParent()
   debris.clear()
  }
 }
}
