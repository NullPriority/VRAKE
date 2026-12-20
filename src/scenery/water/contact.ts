import * as T from 'three/webgpu'
import type { District } from '../mesh'
import type { Streets } from '../../world/streets'
import { shore } from '../../art/world/terrain'

const n=1024
export const seaLevel=0

/** XZ distance field derived once from actual water-plane/terrain intersections.
 * Only a soft colour boundary. No collision, buoyancy or support is inferred. */
export function coastline(t:Streets, districts:District[], terrain:ReadonlyArray<T.BufferGeometry>){
 const fare=t.mode==='fare'
 const ox=fare?82:322, oz=fare?-71:-236
 const size=fare?1088:1600
 const scale=n/size
 const distance=new Uint16Array(n*n).fill(65535)
 let calm=0
 function edge(x:number,z:number,xx:number,zz:number){
  const a=(x-ox)*scale+n*.5,b=(z-oz)*scale+n*.5
  const dx=(xx-x)*scale,dz=(zz-z)*scale
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))))
  for(let j=0;j<=steps;j++){
   const i=Math.floor(a+j*dx/steps),k=Math.floor(b+j*dz/steps)
   if(i>0&&i<n-1&&k>0&&k<n-1)distance[k*n+i]=calm
  }
 }
 function slice(pos:ArrayLike<number>,idx:ArrayLike<number>|undefined){
  const count=idx?.length??pos.length/3
  const x=[0,0,0],z=[0,0,0]
  for(let j=0;j<count;j+=3){
   const a=3*(idx?idx[j]:j),b=3*(idx?idx[j+1]:j+1),c=3*(idx?idx[j+2]:j+2)
   const u=pos[a+1],v=pos[b+1],w=pos[c+1]
   if(Math.min(u,v,w)>seaLevel||Math.max(u,v,w)<=seaLevel)continue
   let i=0
   for(const k of [0,1,2]){
    const f=k===0?a:k===1?b:c,g=k===0?b:k===1?c:a
    const y0=pos[f+1],y1=pos[g+1]
    if((y0<=seaLevel)===(y1<=seaLevel))continue
    const t=(seaLevel-y0)/(y1-y0)
    x[i]=pos[f]+t*(pos[g]-pos[f])
    z[i++]=pos[f+2]+t*(pos[g+2]-pos[f+2])
   }
   if(i===2)edge(x[0],z[0],x[1],z[1])
  }
 }
 // In sheltered ports, reduce the breaker strength against moored vessels.
 for(const [index,d] of districts.entries()){
  calm=index===0?Math.round(2.6*scale*5):0
  slice(d.positions,d.indices)
 }
 calm=0
 for(const g of terrain)slice(g.attributes.position.array,g.index?.array)
 if(!fare)for(const l of t.links){
  if(l.id.startsWith('leap'))continue
  for(const sign of [-1,1]){
   const a=shore(l,0,sign),b=shore(l,1,sign)
   edge(a.x,a.z,b.x,b.z)
  }
 }
 // Two 8-neighbour sweeps, axial cost 5 and diagonal cost 7.
 for(let i=n+1;i<n*(n-1)-1;i++){
  distance[i]=Math.min(distance[i],distance[i-1]+5,distance[i-n]+5,distance[i-n+1]+7,distance[i-n-1]+7)
 }
 for(let i=n*(n-1)-2;i>=n+1;i--){
  distance[i]=Math.min(distance[i],distance[i+1]+5,distance[i+n]+5,distance[i+n+1]+7,distance[i+n-1]+7)
 }
 const bytes=Uint8Array.from(distance,d=>Math.max(0,255-Math.round(d*255/(5*42*scale))))
 const map=new T.DataTexture(bytes,n,n,T.RedFormat)
 map.name='Tidebreak / coastal shelf'
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.needsUpdate=true
 return {ox,oz,size,map}
}
