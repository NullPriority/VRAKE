import * as T from 'three/webgpu'
import type {Car,HUD,V} from '../contracts'
import {distance,point} from '../world/streets'
import {badge,inks} from './farePaint'
import type {Ground} from './trails'

/** Floating signs remain in the scene's depth buffer. They cannot label a
 * street through a facing building. Keep the plane upright on steep roads. */
export function faceSign(m:T.Mesh<T.PlaneGeometry,T.MeshBasicNodeMaterial>,p:V,car:Car,h:number,width:number,opacity:number){
 m.visible=opacity>.015
 if(!m.visible)return
 m.position.copy(p)
 m.position.y+=h
 const q=car.q
 const sin=2*(q.y*q.w+q.z*q.x),cos=1-2*(q.x*q.x+q.y*q.y)
 m.rotation.y=Math.atan2(car.p.x+sin*5.9-p.x,car.p.z+cos*5.9-p.z)
 m.scale.set(width,width/3,1)
 m.material.opacity=opacity
}

const SEG=144,TAU=Math.PI*2
/** The painted ring encloses the 9 m service radius. Every vertex follows the
 * street including the grade just beyond the landing apron. */
function band(root:T.Group,name:string,color:string,alpha:number){
 const mat=new T.MeshBasicNodeMaterial({color,transparent:true,opacity:alpha,side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
 const g=new T.BufferGeometry()
 const attr=new T.BufferAttribute(new Float32Array(2*(SEG+1)*3),3)
 const ix:number[]=[]
 for(let i=0;i<SEG;i++){
  const k=i*2
  ix.push(k,k+1,k+2,k+2,k+1,k+3)
 }
 g.setIndex(ix)
 g.setAttribute('position',attr)
 const mesh=new T.Mesh(g,mat)
 mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=3
 root.add(mesh)
 function set(p:V,ground:Ground,lo:number,hi:number,y0:number,y1:number){
  for(let i=0;i<=SEG;i++)for(let j=0;j<2;j++){
   const a=TAU*i/SEG,r=j?hi:lo,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r
   attr.setXYZ(i*2+j,x,ground(x,z)+(j?y1:y0),z)
  }
  attr.needsUpdate=true
 }
 return {mesh,set}
}
export function delivery(parent:T.Group,ground:Ground){
 const root=new T.Group(),tag=badge()
 root.name='Delivery · stop inside'
 root.add(tag.mesh)
 parent.add(root)
 const slab=band(root,'Service zone',inks.goal,.14)
 const edge=band(root,'Nine metre stop line',inks.goal,.97)
 const progress=band(root,'Boarding progress','#fffce2',1)
 const rail=band(root,'Stop beacon',inks.goal,.21)
 const pillars=new T.MeshBasicNodeMaterial({color:inks.goal,transparent:true,opacity:.56,depthWrite:false})
 const pin=new T.CylinderGeometry(.126,.045,2,8)
 const cloth=new T.MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 const pennant=new T.BufferGeometry()
 const positions:number[]=[],colors:number[]=[]
 for(let i=0;i<4;i++)for(let j=0;j<6;j++){
  const c=new T.Color(j<2?inks.goal:(i+j)%2?'#1C1639':'#FFFBED')
  for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
   const x=(i+u)*.263,y=(j+v)*.263
   positions.push(x,y-1.115,.14*Math.sin(x*4.12))
   colors.push(c.r,c.g,c.b)
  }
 }
 pennant.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 pennant.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const flags=[-1,1].map(()=>{
  const m=new T.Mesh(pin,pillars)
  const flag=new T.Mesh(pennant,cloth)
  m.name='Drop gate'
  root.add(m,flag)
  return {m,flag}
 })
 let last=''
 function apply(car:Car,hud:HUD){
  const dest=hud.targets.find(target=>target.type==='drop')
  root.visible=!!dest
  if(!dest)return
  const p=dest.p,id=dest.label+'|'+p.x+'|'+p.z
  if(id!==last){
   edge.set(p,ground,8.61,9,.08,.08)
   rail.set(p,ground,9,9,.084,.46)
   slab.set(p,ground,0,8.61,.061,.061)
   progress.set(p,ground,8.03,8.48,.09,.09)
   tag.set('goal','Stop here')
   last=id
  }
  const d=distance(p,car.p)
  const heading=Math.atan2(p.x-car.p.x,car.p.z-p.z)
  const t=hud.tick/120
  const bounce=.11*Math.sin(4*t)
  const height=Math.min(12,5.26+.081*d)
  const width=Math.min(9.8,3.81+.085*d)
  const visibility=T.MathUtils.smoothstep(d,2.2,8)*(1-T.MathUtils.smoothstep(d,66,89))
  faceSign(tag.mesh,p,car,height+bounce,width,visibility)
  for(const [i,{m,flag}] of flags.entries()){
   const q=point(p,heading,(i===0?-1:1)*5.2)
   m.visible=flag.visible=d>6&&d<90
   const span=Math.min(4.35,height*.75)
   m.position.set(q.x,p.y+span*.5,q.z)
   m.scale.y=span*.5
   flag.position.set(q.x,p.y+span,q.z)
   flag.rotation.y=-heading
   flag.scale.x=i===0?-1:1
  }
  pillars.opacity=visibility*.72
  cloth.opacity=visibility
  rail.mesh.material.opacity=.18+.072*Math.sin(4*t)
  const count=6*Math.floor(Math.min(1,hud.dwell)*SEG)
  progress.mesh.visible=count>0
  if(count)progress.mesh.geometry.setDrawRange(0,count)
 }
 return {root,apply}
}
