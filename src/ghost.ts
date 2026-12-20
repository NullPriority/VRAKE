import * as T from 'three/webgpu'
import {createSedan} from './art/vehicles'
import type {RunLine} from './score/types'
import type {HUD} from './contracts'
import type {Recording} from './tape'
/** Pose only. Never inserted into the Worker or its collision queries. */
export function createGhost(scene:T.Scene,record:Recording|RunLine){
 const car=createSedan(),samples=record.poses
 car.taxi(record.mode==='fare')
 const mat=new T.MeshBasicNodeMaterial({color:0x69edff,opacity:.26,depthWrite:false,transparent:true,side:T.FrontSide})
 const diamond=new T.Mesh(new T.OctahedronGeometry(.24),new T.MeshBasicNodeMaterial({color:0x4bffff,transparent:true,opacity:.92,depthWrite:false}))
 diamond.position.y=2.53
 const originals=new Set<T.Material>()
 car.root.traverse(o=>{
  if(o instanceof T.Mesh){
   originals.add(o.material);o.material=mat;o.castShadow=false;o.receiveShadow=false
  }
 })
 car.root.add(diamond)
 car.root.name='Leader ghost'
 car.root.visible=false
 scene.add(car.root)
 let i=0
 const p=new T.Vector3(),q=new T.Quaternion()
 return {
  show(tick:number,opacity:number,h?:HUD){
   while(i+1<samples.length&&samples[i+1][0]<=tick)i++
   const a=samples[i],b=samples[i+1]
   const same=!h?.endless||a?.[9]===h.stage&&Math.abs((a?.[10]??0)-(h.stageX??0))<.1
   if(!same||!a||!b||tick<a[0]||tick>=record.ticks||opacity===0){car.root.visible=false;return}
   const t=(tick-a[0])/(b[0]-a[0])
   mat.opacity=opacity
   diamond.rotation.y=tick*.012
   diamond.material.opacity=Math.min(1,opacity*4)
   car.root.visible=tick>(h?.endless?480:12)
   car.root.position.set(a[1],a[2],a[3]).lerp(p.set(b[1],b[2],b[3]),t)
   car.root.quaternion.set(a[4],a[5],a[6],a[7]).normalize().slerp(q.set(b[4],b[5],b[6],b[7]).normalize(),t)
  },
  target(){return car.root.visible?car.root.position:undefined},
  info(){return {visible:car.root.visible,index:i,score:record.score,ticks:record.ticks}},
  dispose(){diamond.removeFromParent();diamond.geometry.dispose();diamond.material.dispose();car.root.removeFromParent();originals.forEach(m=>m.dispose());car.dispose();mat.dispose()}
 }
}
