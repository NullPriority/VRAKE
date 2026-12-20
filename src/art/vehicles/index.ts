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
 const panels:Part[]=[]
 const add:Add=(id,pivot,category)=>{
  const panel=new Part(id,pivot,category)
  panels.push(panel)
  return panel
 }
 body(add)
 fascias(add)
 cabin(add)
 floor(add)
 const bindings=panels.map(p=>bindCrush(build(p,chassis)))
 const wheels=strake.wheels.map((tag,i)=>{
  const pose=group('wheel_pose_'+tag,root)
  const [x,y,z]=center(i)
  pose.position.set(x,y,z)
  const socket=group('socket_suspension_'+tag,chassis)
  socket.position.set(x,strake.socketY,z)
  const rotor=new Part('wheel_'+tag,[0,0,0],'wheel'), brake=new Part('brake_'+tag,[0,0,0],'metal')
  wheel(rotor,brake,side(i))
  build(brake,pose)
  return {pose,socket,restMount:socket.position.clone(),spin:build(rotor,pose)}
 })
 parts.taxi_sign.visible=false
 const shifts=wheels.map(()=>new T.Vector3())
 const shift=new T.Vector3()
 const last=[0,0,0,0]
 function setDamage(damage:number[],rails?:Car['rails']){
  let dirty=0,active=0
  for(let i=0;i<4;i++){
   const {socket,restMount}=wheels[i]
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
  root,parts,revision:strake.revision,
  taxi(active){parts.taxi_sign.visible=active},
  probe(amount){setDamage([T.MathUtils.clamp(amount,0,1),0,0,0])},
  apply(car){
   root.position.copy(car.p)
   root.quaternion.copy(car.q)
   for(const [i,state] of car.wheels.entries()){
    const {pose,spin}=wheels[i]
    pose.position.copy(state.center)
    pose.rotation.set(0,state.steer,state.failed?side(i)*.28:0,'YXZ')
    spin.rotation.x=state.spin
   }
   setDamage(car.damage,car.rails)
  },
  dispose(){
   for(const mesh of meshes)mesh.geometry.dispose()
   for(const material of materials.values())material.dispose()
   root.removeFromParent()
  }
 }
}
