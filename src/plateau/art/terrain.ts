import * as T from 'three/webgpu'
import type {V} from '../../contracts'
import type {EndlessStage} from '../../world/endless'
import {Ribbon} from '../../art/world/ribbon'
import {v} from '../../world/streets'
import type {PlateauRoad} from '../geometry'

const pitch=6,N=175,M=157
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))

/** Rasterize the lowest drivable surface into a terrain exclusion field.
 * Slope limitation propagates away from cuts but never raises a deck node.
 * The courtyard allocator uses the same map so a second leg of a hairpin
 * always wins against a distant row of villas. */
export class Field{
 readonly limits=new Float32Array(N*M).fill(Infinity)
 readonly floor=new Float32Array(N*M)
 readonly mask=new Uint8Array(N*M)
 private x:number
 private z:number
 constructor(readonly leg:EndlessStage){
  this.x=leg.pickup.x-(N-1)*pitch/2
  this.z=leg.pickup.z+24
 }
 private range(x:number,z:number,w:number,d:number){
  return [clamp(Math.floor((x-this.x-w)/pitch),0,N-1),clamp(Math.ceil((x-this.x+w)/pitch),0,N-1),
    clamp(Math.floor((this.z-z-d)/pitch),0,M-1),clamp(Math.ceil((this.z-z+d)/pitch),0,M-1)]
 }
 free(x:number,z:number,w:number,d=w){
  const [left,right,top,bottom]=this.range(x,z,w,d)
  if(top<=0||bottom>=M-1)return false
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++)if(this.mask[j*N+i])return false
  return true
 }
 claim(x:number,z:number,w:number,d=w,y=Infinity){
  const [left,right,top,bottom]=this.range(x,z,w,d)
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const k=j*N+i
   this.mask[k]=1
   if(y<this.limits[k])this.limits[k]=y
  }
 }
 cut(f:PlateauRoad){
  for(const deck of f.decks){
   if(deck.visualOnly)continue
   for(let i=0;i<deck.points.length;i+=3){
    const a=deck.points[i],b=deck.points[i+1],c=deck.points[i+2]
    const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x),z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z)
    this.claim((x0+x1)/2,(z0+z1)/2,(x1-x0)/2+.35,(z1-z0)/2+.35,Math.min(a.y,b.y,c.y)-.36)
   }
  }
 }
 grade(){
  const {pickup,index}=this.leg,arr=this.floor
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){
   const k=j*N+i,x=this.x+pitch*i,z=this.z-pitch*j,d=pickup.z-z
   const roll=Math.sin(x*.041+z*.014)+Math.cos(z*.032-x*.019)+.33*Math.sin(x*.118)
   const shoulder=Math.max(0,Math.abs(x-pickup.x)-298)*.22
   const ridge=shoulder*(.67+.32*Math.cos(z*.036)+.21*roll)
   const seam=Math.min(1,j/10,(M-1-j)/10)
   const y=pickup.y-d*(120/936)-4+seam*(roll*6.1+ridge+5*Math.sin(index+d*.017))
   arr[k]=Math.min(this.limits[k],y)
  }
  for(let step=0;step<2;step++){
   for(let i=N+1;i<arr.length;i++)arr[i]=Math.min(arr[i],arr[i-1]+3,arr[i-N]+3)
   for(let i=arr.length-N-2;i>=0;i--)arr[i]=Math.min(arr[i],arr[i+1]+3,arr[i+N]+3)
  }
  // A boundary has a common world-space grade, including when the
  // next district is translated and its lateral grid phase changes.
  for(let i=0;i<N;i++){
   arr[i]=pickup.y-1.25
   arr[(M-1)*N+i]=pickup.y-121.25
  }
 }
 at(x:number,z:number){
  const u=clamp((x-this.x)/pitch,0,N-1),w=clamp((this.z-z)/pitch,0,M-1)
  const i=Math.min(Math.floor(u),N-2),j=Math.min(Math.floor(w),M-2)
  const a=u-i,b=w-j,k=j*N+i,h=this.floor
  return h[k]*(1-Math.max(a,b))+h[k+N+1]*Math.min(a,b)+h[k+1]*Math.max(0,a-b)+h[k+N]*Math.max(0,b-a)
 }
 draw(root:T.Group,mat:T.Material,from:number,to:number){
  const g=new Ribbon(),snow=this.leg.theme==='snow'
  g.grid(N-1,to-from,(u,b)=>{
   const i=Math.round(u*(N-1)),j=from+Math.round(b*(to-from)),k=j*N+i
   const x=this.x+i*pitch,z=this.z-j*pitch
   const col=snow?0xf6fbff:this.leg.theme==='dirt'?0xd5af91:0xb9cb97
   return [v(x,this.floor[k],z),x,-z,col]
  })
  const m=g.mesh('Slope • '+from,mat)
  if(m){m.userData={station:from*pitch-24,length:(to-from)*pitch};root.add(m)}
 }
}
export function bounds(path:V[],root:T.Group,offset:number,pad=14){
 let a=Infinity,b=-Infinity
 for(const q of path){a=Math.min(a,offset-q.z);b=Math.max(b,offset-q.z)}
 if(path.length)Object.assign(root.userData,{station:a-pad,length:b-a+2*pad})
}
