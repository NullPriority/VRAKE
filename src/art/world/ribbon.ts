import * as T from 'three/webgpu'
import type {V} from '../../contracts'
import {mix, v} from '../../world/streets'

export type Pixel=[p:V,across:number,station:number,tint?:number]
export const lerp=(a:number,b:number,t:number)=>a+t*(b-a)
export const dark=(m:number)=>Math.max(0,Math.min(255,Math.round(m*255)))*0x10101
export const bilerp=(a:V,b:V,c:V,d:V,x:number,z:number)=>mix(mix(a,b,x),mix(c,d,x),z)
export const shift=(p:V,x:number,y:number,z:number)=>v(p.x+x,p.y+y,p.z+z)
const colors=new Map<number,T.Color>()
function tint(code:number){
 let c=colors.get(code)
 if(!c){c=new T.Color(code);colors.set(code,c)}
 return c
}

/** Metric ribbon surfaces. X spans the carriageway, V follows center-line
 * station in meters. Both are continuous across each cell boundary. */
export class Ribbon {
 pos:number[]=[]
 uv:number[]=[]
 color:number[]=[]
 index:number[]=[]
 add(p:V,u:number,w:number,rgb=0xffffff){
  const c=tint(rgb)
  this.pos.push(p.x,p.y,p.z)
  this.uv.push(u,w)
  this.color.push(c.r,c.g,c.b)
 }
 grid(nx:number,nz:number,sample:(u:number,w:number)=>Pixel,reverse=false){
  const offset=this.pos.length/3
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   this.add(...sample(i/nx,j/nz))
   if(!i||!j)continue
   const d=offset+j*(nx+1)+i,a=d-nx-2
   if(reverse)this.index.push(a,a+nx+1,a+1,d,a+1,a+nx+1)
   else this.index.push(a,a+1,d,a,d,a+nx+1)
  }
 }
 tri(p:V,q:V,r:V,c1:number,c2=c1,c3=c1){
  const i=this.pos.length/3
  const a=q.x-p.x,b=q.y-p.y,c=q.z-p.z,d=r.x-p.x,e=r.y-p.y,f=r.z-p.z
  const nx=Math.abs(b*f-c*e), ny=Math.abs(c*d-a*f), nz=Math.abs(a*e-b*d)
  // Dominant-plane UVs on individual cut faces preserve vertical detail.
  const vertex=(x:V,tint:number)=>this.add(x,nx>ny&&nx>nz?x.z:x.x,ny>nx&&ny>nz?x.z:x.y,tint)
  vertex(p,c1);vertex(q,c2);vertex(r,c3)
  this.index.push(i,i+1,i+2)
 }
 mesh(name:string,material:T.Material,cast=false){
  if(!this.index.length)return
  const g=new T.BufferGeometry()
  g.setIndex(this.index)
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  const mesh=new T.Mesh(g,material)
  mesh.name=name
  mesh.receiveShadow=true
  mesh.castShadow=cast
  return mesh
 }
}

export const layers=['asphalt','dirt','gravel','grass','paint','rock','tuft','groundCover','tire'] as const
export type Band=typeof layers[number]
export type Finishes=Record<Band,T.MeshStandardNodeMaterial>
export type Cell=Record<Band,Ribbon>
export function cell():Cell{
 return Object.fromEntries(layers.map(k=>[k,new Ribbon()])) as Cell
}
export function flush(b:Cell,root:T.Group,materials:Finishes,start:number){
 const group=new T.Group()
 group.name='Tidebreak | '+Math.floor(start)+' m'
 for(const layer of layers){
  const mesh=b[layer].mesh(layer,materials[layer],layer==='rock'||layer==='tuft')
  if(mesh)group.add(mesh)
 }
 root.add(group)
 return group
}
