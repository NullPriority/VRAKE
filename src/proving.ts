import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Environment} from './assets'
import type {Track} from './contracts'

export function proving(track:Track):Environment{
 const root=new T.Group(),queue=new Map<number,T.BufferGeometry[]>()
 function add(color:number,g:T.BufferGeometry){
  if(!queue.has(color))queue.set(color,[])
  queue.get(color)!.push(g)
 }
 const amber=0xff742c,cream=0xfff0cf,teal=0x124555,grey=0x627785
 const v=new T.Vector3(),q=new T.Quaternion()
 function box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0){
  add(color,new T.BoxGeometry(w,h,d).rotateY(yaw).translate(x,y,z))
 }
 for(const s of track.solids){
  const {id,p,size}=s
  q.copy(s.q)
  const block=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>{
   v.set(x,y,z).applyQuaternion(q).add(p)
   add(c,new T.BoxGeometry(w,h,d).applyQuaternion(q).translate(v.x,v.y,v.z))
  }
  const top=size.y*.5
  if(id==='testbed')block(0x495562,0,0,0,size.x,size.y,size.z)
  else if(s.kind==='road'){
   block(id==='curb'?amber:grey,0,0,0,size.x,size.y,size.z)
   for(const side of [-1,1]){
    block(amber,side*(size.x/2-.1),top+.005,0,.2,.012,size.z)
    if(id.includes('launch')){
     for(let i=0;i<6;i++)block(cream,side*(i*.67+.33),top+.006,1-i*.43,.73,.018,.46)
    }
   }
  }else{
   block(teal,0,0,0,size.x,size.y,size.z)
   for(const sign of [-1,1])block(amber,0,top*sign*.66,0,size.x+.01,.16,size.z+.01)
   if(id==='pole'||id==='crash')for(let j=0;j<4;j++)block(cream,0,(j-1.5)*.31,.608,size.x,.12,.025)
  }
 }
 for(const x of [-30,-18,-6,6,18,30])for(let d=0;d<298;d+=6)box(cream,x,.008,15-d,.105,.012,3)
 for(let d=0;d<=250;d+=10)for(const side of [-1,1])box(d%50===0?amber:cream,side*38,.008,-d,d%50===0?8:3,.01,.15)
 for(const x of [0,12,24,-12,-24]){
  box(cream,x,.01,-6,9,.012,.18)
  for(let i=0;i<2;i++)for(const side of [-1,1])box(x>0?amber:cream,x+side*.48,.012,-11-i*2,.27,.012,1.5,-side*.75)
 }
 for(let i=0;i<15;i++){
  const z=12-21*i
  const h=7+Math.sin(i*21)*2
  box(i%3===0?teal:0xb2a08b,-67,h*.5,z,24,h,20)
  box(cream,-67,h,z,25,.5,21)
  box(0x395265,-54.94,h*.55,z,.2,3.6,16)
  for(let j=-3;j<=3;j++)box(0xabbac3,-54.8,h*.55,z+j*2.1,.4,3.7,.2)
  if(i%3===0)for(const side of [-1,1]){
   box(grey,side*50,5,z,.24,10,.24)
   box(teal,side*48,10,z,4.5,.2,.4)
   box(cream,side*46.25,9.8,z,1.5,.2,.65)
  }
  box([amber,teal,0x50879b][i%3],56,1.3,z,3,2.6,13)
 }
 for(let i=0;i<21;i++){
  const t=i*Math.PI/10
  add(i%2?0x558390:0x719897,new T.ConeGeometry(92,72+36*Math.sin(41*t),8).translate(235*Math.sin(t),-12,-135+315*Math.cos(t)))
 }
 box(0x318b9d,0,-4,-120,900,.1,1100)
 for(const [color,parts] of queue){
  const geom=mergeGeometries(parts)
  const mesh=new T.Mesh(geom,new T.MeshStandardNodeMaterial({color,roughness:.82}))
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
  parts.forEach(g=>g.dispose())
 }
 return {root,apply(){},dispose(){
  root.removeFromParent()
  root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
 }}
}
