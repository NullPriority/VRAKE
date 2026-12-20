import { DynamicDrawUsage, type Mesh, Vector3 } from 'three/webgpu'
import { smooth } from '../art/vehicles/forge'
import { end, side } from '../art/vehicles/spec'
import type { Car } from '../contracts'
import { bindWear } from './wear'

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
 const datum=mesh.position.clone()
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
 if(!mask)return
 const wear=bindWear(mesh,rest,weights)
 const lastWear=[0,0,0,0]
 if('setUsage' in attribute)attribute.setUsage(DynamicDrawUsage)
 if('setUsage' in normal)normal.setUsage(DynamicDrawUsage)
 return (dirty:number,active:number,shifts:Vector3[],damage:number[])=>{
  if(!(dirty&mask))return
  if(wear && lastWear.some((value,i)=>value!==damage[i] && ((1<<i)&mask))){
   wear(damage)
   for(let i=0;i<4;i++)lastWear[i]=damage[i]
  }
  if(mask&active){
   for(let i=0;i<attribute.count;i++){
    const k=i*3,x=rest[k]+datum.x,z=rest[k+2]+datum.z
    const primary=z>0?2:0
    const a=shifts[primary],b=shifts[primary+1]
    const left=weights[k],right=weights[k+1]
    const d=left*damage[primary]+right*damage[primary+1]
    const fold=weights[k+2]*d
    attribute.setXYZ(i,
     rest[k]+left*a.x+right*b.x-.102*x*fold,
     rest[k+1]+left*a.y+right*b.y+.124*fold,
     rest[k+2]+left*a.z+right*b.z-.048*Math.sign(z)*fold)
   }
   geometry.computeVertexNormals()
  }else{
   attribute.array.set(rest)
   normal.array.set(restNormal)
   normal.needsUpdate=true
  }
  attribute.needsUpdate=true
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
 }
}
