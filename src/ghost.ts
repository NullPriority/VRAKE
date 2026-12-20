import * as T from 'three/webgpu'
import {createSedan} from './art/vehicles'
import type {Recording} from './tape'
/** Pose only. Never inserted into the Worker or its collision queries. */
export function createGhost(scene:T.Scene,record:Recording){
 const car=createSedan(),samples=record.poses
 const mat=new T.MeshBasicNodeMaterial({color:0x69edff,opacity:.26,depthWrite:false,transparent:true,side:T.FrontSide})
 const originals=new Set<T.Material>()
 car.root.traverse(o=>{
  if(o instanceof T.Mesh){
   originals.add(o.material);o.material=mat;o.castShadow=false;o.receiveShadow=false
  }
 })
 car.root.name='Personal ghost'
 car.root.visible=false
 scene.add(car.root)
 let i=0
 const p=new T.Vector3(),q=new T.Quaternion()
 return {
  show(tick:number,opacity:number){
   while(i+1<samples.length&&samples[i+1][0]<=tick)i++
   const a=samples[i],b=samples[i+1]
   if(!a||!b||tick<a[0]||tick>=record.ticks||opacity===0){car.root.visible=false;return}
   const t=(tick-a[0])/(b[0]-a[0])
   mat.opacity=opacity
   car.root.visible=tick>12
   car.root.position.fromArray(a,1).lerp(p.fromArray(b,1),t)
   car.root.quaternion.fromArray(a,4).slerp(q.fromArray(b,4),t)
  },
  dispose(){originals.forEach(m=>m.dispose());car.dispose();mat.dispose()}
 }
}
