import * as T from 'three/webgpu'
import type {RunLine} from '../score/types'
import {Batch} from '../art/world/kit'

/** A single batched, rigid spectator model per recording. The roof
 * stripe, short boot and lamp clusters keep heading legible from above. */
export function taxi(tint:string,run:RunLine){
 const color=parseInt(tint.slice(1),16),dark=0x102434,glass=0x244763,trim=0xc9d8db
 const batch=new Batch()
 const {piece:p}=batch.local({x:0,y:0,z:0})
 p(0,.46,0,1.86,.52,4.53,color)
 p(0,.66,0,1.77,.29,4.65,color)
 p(0,.82,-1.58,1.75,.11,1.22,color,0,.085)
 p(0,.81,1.74,1.73,.13,.91,color)
 p(0,1.01,.13,1.66,.49,2.36,glass)
 p(0,1.13,-.86,1.61,.14,.99,glass,0,.62)
 p(0,1.1,1.14,1.62,.13,.83,glass,0,-.74)
 p(0,1.36,.16,1.57,.18,1.62,color)
 p(0,.45,-2.33,1.16,.23,.04,dark)
 for(const k of [-1,1]){
  p(k*.8,1.08,.11,.09,.56,.14,dark)
  p(k*.97,.95,-.87,.2,.12,.21,color)
  p(k*.68,.69,-2.325,.42,.17,.07,0xfff8c7)
  p(k*.65,.68,2.322,.5,.17,.08,0xff3522)
  p(k*.88,.86,.06,.045,.04,2.58,trim)
  for(const z of [-1.47,1.44]){
   p(k*.86,.32,z,.63,.24,.63,0x0c1623,0,0,Math.PI/2,'barrel')
   p(k*.988,.32,z,.39,.025,.39,trim,0,0,Math.PI/2,'barrel')
  }
 }
 if(run.mode==='fare'){
  p(0,1.52,.1,.82,.16,.31,0xffedb1)
  for(const k of [-2,0,2])p(k*.16,1.605,.1,.16,.012,.17,dark)
 }else for(const k of [-1,1])p(k*.22,1.454,.16,.18,.02,1.57,dark)
 const material=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.45,metalness:.18})
 const mesh=batch.mesh('Replay car',material,false)
 mesh.receiveShadow=false
 const trace=new T.BufferGeometry()
 const count=32
 const positions=new T.BufferAttribute(new Float32Array(count*3),3)
 trace.setAttribute('position',positions)
 const line=new T.Line(trace,new T.LineBasicNodeMaterial({color,transparent:true,opacity:.81,depthWrite:false,depthTest:false}))
 line.frustumCulled=false
 line.renderOrder=89
 // When two routes lead to different streets at the same station,
 // draw only the other recording's path, never a second overlapping city.
 const track=new T.BufferGeometry()
 const verts:number[]=[],faces:number[]=[],indices:number[]=[]
 let prior:T.Vector3|undefined
 for(const key of run.poses){
  indices.push(faces.length)
  const pt=new T.Vector3(key[1],key[2],key[3])
  if(!prior){prior=pt;continue}
  const tangent=pt.clone().sub(prior)
  if(tangent.x**2+tangent.z**2<9)continue
  const normal=new T.Vector3(-tangent.z,0,tangent.x).normalize().multiplyScalar(4.5)
  const base=verts.length/3
  if(tangent.length()<40){
   for(const center of [prior,pt])for(const sign of [-1,1])verts.push(center.x+sign*normal.x,center.y,center.z+sign*normal.z)
   faces.push(base,base+1,base+3,base,base+3,base+2)
  }
  prior=pt
 }
 track.setIndex(faces)
 track.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 const ribbon=new T.Mesh(track,new T.MeshBasicNodeMaterial({color,side:T.DoubleSide,transparent:true,opacity:.32,depthTest:false,depthWrite:false}))
 ribbon.renderOrder=85
 function alternate(index:number,on:boolean){
  ribbon.visible=on
  material.transparent=on
  material.depthTest=!on
  material.depthWrite=!on
  mesh.renderOrder=on?90:0
  if(!on)return
  const at=indices[index]
  const first=Math.max(0,at-210)
  track.setDrawRange(first,at-first+210)
 }
 return {mesh,line,positions,ribbon,alternate,dispose(){
  track.dispose();ribbon.material.dispose()
  mesh.geometry.dispose();material.dispose()
  trace.dispose();line.material.dispose()
 }}
}
