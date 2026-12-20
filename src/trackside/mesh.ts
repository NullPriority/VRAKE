import * as T from 'three/webgpu'
import type {POSE,V} from '../contracts'
import {orient} from '../world/streets'
import {Batch} from '../art/world/kit'
import {coords,type Print} from './graphics'

export const offwhite=0xece1cc,navy=0x132831,rust=0x995238,steel=0x88959b,iron=0x3c5056,asphalt=0x21252d,
 burn=0xe45219,lemon=0xffb627
type Vertex=(u:number,v:number)=>V
export type Frame=(x:number,y:number,z:number)=>T.Vector3
export function local({p,q}:POSE):Frame{
 return (x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(q).add(p)
}
export const stand=(p:V,h:number,g=0)=>local({p,q:orient(h,g)})
/** Stitch rows in metric space. Rounded cross-sections share normals and
 * hard breaks are separate patches. UVs always run from bottom left. */
class Rows {
 private p:number[]=[]
 private uv:number[]=[]
 private c:number[]=[]
 private i:number[]=[]
 patch(nx:number,ny:number,shape:Vertex,finish:Print|number,repeat?:[number,number]){
  const base=this.p.length/3
  const color=new T.Color(typeof finish==='number'?finish:0xffffff)
  for(let j=0;j<=ny;j++)for(let k=0;k<=nx;k++){
   const u=k/nx,v=j/ny
   const pt=shape(u,v)
   this.p.push(pt.x,pt.y,pt.z)
   this.c.push(color.r,color.g,color.b)
   if(repeat)this.uv.push(u*repeat[0],v*repeat[1])
   else if(typeof finish!=='number')this.uv.push(...coords(finish,u,v))
   if(k===0||j===0)continue
   const b=base+j*(nx+1)+k,a=b-nx-2
   this.i.push(a,a+1,b,a,b,b-1)
  }
 }
 append(group:T.Group,m:T.Material,name:string,cast=true){
  if(!this.i.length)return
  const g=new T.BufferGeometry()
  g.setIndex(this.i)
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
  if(this.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.computeVertexNormals();g.computeBoundingSphere()
  const o=new T.Mesh(g,m)
  o.castShadow=cast;o.receiveShadow=true;o.name=name
  group.add(o)
 }
}
export class Pack{
 metal=new Batch()
 rubber=new Rows()
 signs=new Rows()
 wire=new Rows()
 pole(f:Frame,x:number,y:number,z:number,w:number,h:number,tint:number,depth=w){
  this.metal.beam(f(x,y-h/2,z),f(x,y+h/2,z),w,tint,depth)
 }
 /** Axially symmetric profiles for stacks, drums and gate bases. */
 lathe(at:Frame,x:number,y:number,z:number,steps:number,shape:[number,number][],tint:number,ratio=1){
  const m=shape.length-1
  this.rubber.patch(steps,m,(u,v)=>{
   const [r,h]=shape[Math.round(v*m)]
   return at(x+r*Math.sin(u*2*Math.PI),y+h,z+r*ratio*Math.cos(u*2*Math.PI))
  },tint)
 }
 panel(f:Frame,x:number,y:number,z:number,w:number,h:number,print:Print){
  this.signs.patch(1,1,(u,v)=>f(x+w*(u-.5),y+h*(v-.5),z),print)
 }
}
