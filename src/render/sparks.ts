import * as T from 'three/webgpu'
import {Fn, float, instanceIndex, instancedArray, positionLocal, sin, cos, uniform, vec3} from 'three/tsl'
import type {Snapshot} from '../contracts'

/** One reusable pool. Positions are evaluated in compute from impact age, never read by the simulation. */
export function sparks(renderer:T.WebGPURenderer,scene:T.Scene){
 const count=128,positions=instancedArray(count,'vec3'),age=uniform(0),speed=uniform(1)
 const compute=Fn(()=>{
  const i=float(instanceIndex)
  const angle=i.mul(2.39996)
  const r=age.mul(speed).mul(sin(i.mul(17)).add(1.65))
  const lift=age.mul(speed).mul(cos(i.mul(74)).add(1.4)).sub(age.mul(age).mul(6))
  positions.element(instanceIndex).assign(vec3(sin(angle).mul(r),lift,cos(angle).mul(r)))
 })().compute(count)
 const mat=new T.MeshBasicNodeMaterial({color:new T.Color(6,1.8,.19)})
 mat.positionNode=positionLocal.mul(age.oneMinus()).add(positions.toAttribute())
 const mesh=new T.InstancedMesh(new T.OctahedronGeometry(.04),mat,count)
 mesh.frustumCulled=false;mesh.visible=false;mesh.name='Impact sparks'
 scene.add(mesh)
 let tick=-1,bursts=0
 return {
  reset(){tick=-1;mesh.visible=false},
  info:()=>({bursts,count:mesh.visible?mesh.count:0}),
  apply(f:Snapshot,n:number){
   const hit=f.car.impacts.find(i=>i.speed>3)
   if(n&&hit&&tick!==f.hud.tick){
    mesh.position.copy(hit.point)
    speed.value=Math.min(3.5,.95+hit.speed*.17);tick=f.hud.tick;bursts++
   }
   age.value=(f.hud.tick-tick)/120
   mesh.count=n
   mesh.visible=!!n&&tick>=0&&age.value<.68&&age.value>=0
   if(mesh.visible)renderer.compute(compute)
  }
 }
}
