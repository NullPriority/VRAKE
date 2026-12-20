import * as T from 'three/webgpu'
import type { Snapshot, Solid } from '../../contracts'
import type { Streets } from '../../world/streets'
import {ground,stone} from '../../surfaces'
import {createTrackside} from '../../trackside'
import {generator} from './kit'
import {cell,flush,Ribbon,type Finishes} from './ribbon'
import {course,shoulder,jump} from './descent'
import {landscape} from './terrain'
import {foliage} from '../../scenery/flora'

export function rally(t:Streets,root:T.Group){
 const r=generator(109357)
 const base=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94})
 const surfaces=ground()
 const materials:Finishes={...surfaces,rock:stone(),tuft:foliage(),groundCover:base,
  tire:new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.43,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide})}
 const shoulders=new Map<string,Solid[]>()
 for(const s of t.solids){
  if(s.family!=='berm'&&s.family!=='shoulder'&&s.family!=='rumble')continue
  const link=s.id.split('/')[1],list=shoulders.get(link)??[]
  list.push(s)
  shoulders.set(link,list)
 }
 const lights=[new Ribbon(),new Ribbon(),new Ribbon()]
 const tiles:T.Group[]=[],launch=cell()
 let b=cell(),from=0
 for(const link of t.links){
  if(link.id.startsWith('leap')){
   jump(launch,link)
   continue
  }
  if(link.start-from>145){
   tiles.push(flush(b,root,materials,from))
   from=link.start
   b=cell()
  }
  course(b,link,t,r,lights)
  for(const s of shoulders.get(link.id)??[])shoulder(b,link,s)
  landscape(b,link,r)
 }
 tiles.push(flush(b,root,materials,from))
 const phases=lights.map((r,i)=>{
  const m=new T.MeshStandardNodeMaterial({vertexColors:true,emissive:0x56dbdf,roughness:.41})
  const mesh=r.mesh('Transponder '+i,m)
  if(mesh)root.add(mesh)
  return m
 })
 flush(launch,root,materials,734)
 const hardware=createTrackside(t)
 root.add(hardware)
 const viewer=new T.Vector3()
 // Keep the deck and terrain silhouette present at every distance. Small
 // procedural detail and event hardware have conservative local cutoffs.
 const limits:Record<string,number>={groundCover:89,tuft:167,tire:119,paint:253}
 const near=tiles.flatMap(tile=>tile.children.filter(o=>o.name in limits)).map(o=>({
  mesh:o as T.Mesh,radius:limits[o.name]
 }))
 for(const mesh of hardware.children)if(mesh instanceof T.Mesh){
  mesh.geometry.computeBoundingBox()
  near.push({mesh,radius:mesh.name.startsWith('Catch mesh')?165:319})
 }
 return (frame:Snapshot)=>{
  viewer.copy(frame.car.p)
  for(const {mesh,radius} of near)mesh.visible=mesh.geometry.boundingBox!.distanceToPoint(viewer)<radius
  for(let i=0;i<phases.length;i++)phases[i].emissiveIntensity=.095+.91*Math.max(0,Math.cos(i*2.094-frame.hud.tick*.078))**5
 }
}
