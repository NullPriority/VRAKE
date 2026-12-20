import * as T from 'three/webgpu'
import type {V} from '../contracts'
import {v} from '../world/streets'
import {tidebreakAtlas} from './atlas'

export type RNG=()=>number
export type Local=(x:number,y:number,z:number)=>V
export const basis=(p:V,h:number):Local=>{
 const c=Math.cos(h),s=Math.sin(h)
 return (x,y,z)=>v(p.x+c*x+s*z,p.y+y,p.z+s*x-c*z)
}
export const choose=(r:RNG,palette:number[])=>palette[Math.floor(r()*palette.length)]
export const white=0xffffff
const colors=new Map<number,T.Color>()
const color=(value:number)=>{
 let c=colors.get(value)
 if(!c){c=new T.Color(value);colors.set(value,c)}
 return c
}
export function finish(){
 return new T.MeshStandardNodeMaterial({map:tidebreakAtlas(),vertexColors:true,side:T.DoubleSide,alphaTest:.39,roughness:.84,metalness:.035,name:'Tidebreak · hand-painted elevations'})
}

export class District{
 positions:number[]=[]
 uvs:number[]=[]
 colors:number[]=[]
 indices:number[]=[]
 private vertex(p:V,c:T.Color,tile:number,x:number,y:number,brightness:number){
  this.positions.push(p.x,p.y,p.z)
  this.uvs.push(((tile%4)+.035+.93*x)*.25,1-((tile>>2)+.035+.93*y)*.25)
  this.colors.push(c.r*brightness,c.g*brightness,c.b*brightness)
 }
 /** Corners start at lower left and go clockwise from the viewing side. */
 quad(a:V,b:V,c:V,d:V,tint=white,tile=15,shadow=.96,bottomV=1,topV=0){
  const k=this.positions.length/3, col=color(tint)
  this.vertex(a,col,tile,0,bottomV,shadow);this.vertex(b,col,tile,0,topV,1)
  this.vertex(c,col,tile,1,topV,1);this.vertex(d,col,tile,1,bottomV,shadow)
  this.indices.push(k,k+1,k+2,k,k+2,k+3)
 }
 tri(a:V,b:V,c:V,tint=white,tile=15,shadow=.96){
  const k=this.positions.length/3,col=color(tint)
  this.vertex(a,col,tile,0,1,shadow);this.vertex(b,col,tile,.5,0,1)
  this.vertex(c,col,tile,1,1,shadow)
  this.indices.push(k,k+1,k+2)
 }
 block(at:Local,x:number,y:number,z:number,w:number,h:number,d:number,tint:number,tile=15,shadow=.75){
  const p=(i:number,j:number,k:number)=>at(x+i*w*.5,y+j*h*.5,z+k*d*.5)
  const a=p(-1,-1,1),b=p(-1,1,1),c=p(1,1,1),e=p(1,-1,1)
  const f=p(-1,-1,-1),g=p(-1,1,-1),h1=p(1,1,-1),i=p(1,-1,-1)
  this.quad(a,b,c,e,tint,tile,shadow)
  this.quad(i,h1,g,f,tint,tile,shadow)
  this.quad(e,c,h1,i,tint,tile,shadow)
  this.quad(f,g,b,a,tint,tile,shadow)
  this.quad(b,g,h1,c,tint,tile)
  this.quad(f,a,e,i,tint,tile)
 }
 cylinder(at:Local,x:number,y:number,z:number,lower:number,upper:number,h:number,tint:number,n=10){
  const radial=(r:number,t:number,level:number)=>at(x+r*Math.cos(t),y+level,z+r*Math.sin(t))
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n
   const l=radial(lower,a,0),r=radial(lower,b,0)
   if(upper===0)this.tri(l,at(x,y+h,z),r,tint)
   else{
    const u=radial(upper,a,h),v=radial(upper,b,h)
    this.quad(l,u,v,r,tint,15,.68)
    this.tri(u,at(x,y+h,z),v,tint)
   }
  }
 }
 fronds(p:V,w:number,h:number,yaw:number,tint:number,tile=12,count=3){
  for(let i=0;i<count;i++){
   const a=yaw+i*Math.PI/count
   const dx=Math.cos(a)*w*.5,dz=Math.sin(a)*w*.5
   const lean=.087*h*(i%2===0?-1:1)
   const q=(side:number,top:number)=>v(p.x+side*dx+lean*Math.sin(a)*top,p.y+h*(top-.5),p.z+side*dz-lean*Math.cos(a)*top)
   this.quad(q(-1,0),q(-1,1),q(1,1),q(1,0),tint,tile,.66)
  }
 }
 add(root:T.Group,material:T.Material,name:string,shadow=false){
  if(!this.indices.length)return
  const g=new T.BufferGeometry()
  g.setIndex(this.indices)
  g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
  g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  const m=new T.Mesh(g,material)
  m.receiveShadow=shadow;m.castShadow=shadow;m.name='Tidebreak / '+name
  root.add(m)
 }
}
