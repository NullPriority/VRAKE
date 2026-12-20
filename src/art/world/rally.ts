import * as T from 'three/webgpu'
import type { Snapshot, Solid } from '../../contracts'
import {distance,ribbonPoint,type Streets,type Link} from '../../world/streets'
import {District} from '../../scenery/mesh'
import {shopFront} from './endless/blocks'
import {frontageMaterial} from './endless/frontage'
import {ground,stone} from '../../surfaces'
import {createTrackside} from '../../trackside'
import {generator} from './kit'
import {cell,flush,Ribbon,type Cell,type Finishes,lerp} from './ribbon'
import {course,shoulder,jump} from './descent'
import {landscape} from './terrain'
import {foliage} from '../../scenery/flora'

/** Room for lateral drift after the left kicker and a lower road on
 * either side. Preserve the centre strip and timing light hardware. */
function arcade(d:District,b:Cell,l:Link,t:Streets){
 const [a,z]=l.gallery!
 for(const side of [-1,1]){
  const solid=t.solids.find(s=>s.id==='gallery/'+l.id+'/'+side)!
  const p=ribbonPoint(l,0,side*a),q=ribbonPoint(l,1,side*z)
  shopFront(d,solid,side,(p.y+q.y)*.5,distance(p,q),Math.floor(l.start/7.75),3)
  b.asphalt.grid(2,3,(u,f)=>{
   const x=side*lerp(7,lerp(a,z,f),u)
   return [ribbonPoint(l,f,x,.002),x,l.start+l.length*f,0xcdd3d5]
  },side<0)
  for(let j=0;j<6;j++){
   b.paint.grid(1,1,(u,w)=>{
    const f=(j+.012+.976*w)/6
    const edge=lerp(a,z,f)
    const x=side*(edge-Math.min(2.45,(edge-7)*.8)*u)
    return [ribbonPoint(l,f,x,.019),u,w,j%2?0xb69d84:0xc1b09a]
   },side>0)
   if(Math.min(a,z)>10)b.paint.grid(1,1,(u,w)=>{
    const f=(j+.985*w)/6,x=side*(lerp(a,z,f)-2.43+.21*u)
    return [ribbonPoint(l,f,x,.028),u,w,(j&1)?0xf2e4c8:0xbf4433]
   },side<0)
  }
 }
}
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
 const houses=new District()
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
  if(link.gallery)arcade(houses,b,link,t)
  else landscape(b,link,r)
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
 houses.add(hardware,frontageMaterial(),'Launch arcade',true)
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
