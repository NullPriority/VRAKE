import { DynamicDrawUsage, type Mesh, Vector3 } from 'three/webgpu'
import { smooth } from '../art/vehicles/forge'
import { end, side } from '../art/vehicles/spec'
import type { Car } from '../contracts'
import { bindWear } from './wear'
import {targets,type Contacts} from './sections'

/** Physical shifts are read in the worker's local ground datum. The editor
 * preview, and old tapes lacking rail centers, use nominal rail travel only. */
export function displacement(out:Vector3,i:number,d:number,rails?:Car['rails']){
 const p=rails?.[i]?.center
 if(p)return out.set(p.x-.445*side(i),p.y-.55,p.z-1.67*end(i))
 return out.set(-.30*side(i),.085,-end(i)).normalize().multiplyScalar(.36*d)
}

/**
 * Every panel uses immutable datum coordinates. A vertex weights its two
 * neighboring rails and the survival cell. The cell gets the unassigned
 * remainder, keeping influences bounded and avoiding a center seam.
 */
export function bindCrush(mesh:Mesh){
 const geometry=mesh.geometry,attribute=geometry.getAttribute('position')
 const rest=Float32Array.from(attribute.array)
 const normal=geometry.getAttribute('normal')
 const restNormal=Float32Array.from(normal.array)
 const p=attribute.array,n=normal.array,index=geometry.index!.array
 const restBox=geometry.boundingBox!.clone(),restSphere=geometry.boundingSphere!.clone()
 const box=geometry.boundingBox!,sphere=geometry.boundingSphere!
 const datum=mesh.position.clone()
 const form=targets(rest,datum)
 const weights=new Float32Array(attribute.count*3)
 let mask=0
 for(let i=0;i<attribute.count;i++){
  const x=rest[i*3]+datum.x,y=rest[i*3+1]+datum.y,z=rest[i*3+2]+datum.z
  const reach=smooth(.675,1.35,Math.abs(z))*(1-smooth(.97,1.34,y))
  const right=smooth(-.436,.436,x)
  const base=z>0?2:0
  weights[i*3]=reach*(1-right)
  weights[i*3+1]=reach*right
  if(weights[i*3]>0)mask|=1<<base
  if(weights[i*3+1]>0)mask|=2<<base
  // Detail creases are purely visual. Only the permanent rail shortening
  // opens them, and they fade to zero at the platen and mounting references.
  const crease=Math.abs(z)+.21*Math.abs(x)-.26*y
  const buckle=1-smooth(.012,.219,Math.abs(crease-1.565))
  const ridge=1-smooth(0,.092,Math.abs(crease-1.392+.117*Math.sin(5*x)))
  weights[3*i+2]=(.82*buckle-1.02*ridge+.23*Math.sin(26*z+4*x+9*y))*smooth(.54,.9,y)
 }
 mask|=form.mask
 if(!mask)return
 const wear=bindWear(mesh,rest,weights,form.stress,form.rub)
 const lastWear=[0,0,0,0]
 if('setUsage' in attribute)attribute.setUsage(DynamicDrawUsage)
 if('setUsage' in normal)normal.setUsage(DynamicDrawUsage)
 return (dirty:number,active:number,shifts:Vector3[],damage:number[],sections:number[],contacts?:Contacts)=>{
  if(!(dirty&mask))return
  if(dirty&form.mask)form.update(sections,contacts)
  if(wear && ((dirty&form.mask)||lastWear.some((value,i)=>value!==damage[i] && ((1<<i)&mask)))){
   wear(damage,sections,contacts)
   for(let i=0;i<4;i++)lastWear[i]=damage[i]
  }
  if(mask&active){
   const tracked=contacts?.active??0
   let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity
   for(let i=0;i<attribute.count;i++){
    const k=i*3,x=rest[k]+datum.x,z=rest[k+2]+datum.z
    const primary=z>0?2:0
    const a=shifts[primary],b=shifts[primary+1]
    const left=weights[k],right=weights[k+1]
    // Contact-driven folds supersede most of the old decorative ripple.
    // The physical socket shifts below remain full strength.
    const d=left*damage[primary]*((tracked&(16<<primary)) ? .16 : 1)+
            right*damage[primary+1]*((tracked&(32<<primary)) ? .16 : 1)
    const fold=weights[k+2]*d
    p[k]=rest[k]+left*a.x+right*b.x-.074*x*fold+form.offset[k]
    p[k+1]=rest[k+1]+left*a.y+right*b.y+.095*fold+form.offset[k+1]
    p[k+2]=rest[k+2]+left*a.z+right*b.z-.046*Math.sign(z)*fold+form.offset[k+2]
    minX=Math.min(minX,p[k]);maxX=Math.max(maxX,p[k])
    minY=Math.min(minY,p[k+1]);maxY=Math.max(maxY,p[k+1])
    minZ=Math.min(minZ,p[k+2]);maxZ=Math.max(maxZ,p[k+2])
   }
   box.min.set(minX,minY,minZ)
   box.max.set(maxX,maxY,maxZ)
   box.getBoundingSphere(sphere)
   // Every Part uses indexed, non-interleaved XYZ buffers. Accumulate
   // area-weighted normals directly, avoiding extra passes through Three's
   // general vertex accessors during successive impacts.
   n.fill(0)
   for(let j=0;j<index.length;j+=3){
    const a=index[j]*3,b=index[j+1]*3,c=index[j+2]*3
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    n[a]+=nx;n[b]+=nx;n[c]+=nx
    n[a+1]+=ny;n[b+1]+=ny;n[c+1]+=ny
    n[a+2]+=nz;n[b+2]+=nz;n[c+2]+=nz
   }
   for(let k=0;k<n.length;k+=3){
    const x=n[k],y=n[k+1],z=n[k+2]
    const mag=Math.sqrt(x*x+y*y+z*z)||1
    n[k]=x/mag;n[k+1]=y/mag;n[k+2]=z/mag
   }
  }else{
   attribute.array.set(rest)
   normal.array.set(restNormal)
   box.copy(restBox)
   sphere.copy(restSphere)
  }
  normal.needsUpdate=true
  attribute.needsUpdate=true
 }
}
