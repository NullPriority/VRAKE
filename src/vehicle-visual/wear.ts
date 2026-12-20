import {DynamicDrawUsage, type Mesh} from 'three/webgpu'
import {smooth} from '../art/vehicles/forge'
import type {Contacts} from './sections'

/**
 * Wear tracks retained section damage and plastic shortening. Keep the same shared
 * material on both sides and edit each panel's own vertex attributes.
 * Positions passed in are the undeformed panel-local buffer.
 */
export function bindWear(mesh:Mesh,rest:Float32Array,weights:Float32Array,stress:Float32Array,rub:Float32Array){
 const lamp=mesh.name.startsWith('lamp_')
 const glass=mesh.name.startsWith('glass_')
 const abrasion=mesh.geometry.getAttribute('abrasion')
 if(!lamp&&!glass&&!abrasion)return
 const colors=mesh.geometry.getAttribute('color')
 const finish=mesh.geometry.getAttribute('finish')
 if('setUsage' in colors)colors.setUsage(DynamicDrawUsage)
 if('setUsage' in finish)finish.setUsage(DynamicDrawUsage)
 const restPaint=Float32Array.from(colors.array)
 const restFinish=Float32Array.from(finish.array)
 const uv=mesh.geometry.getAttribute('uv')
 const originalUV=uv&&Float32Array.from(uv.array)
 if(uv&&'setUsage' in uv)uv.setUsage(DynamicDrawUsage)
 const wear=new Float32Array(colors.count*2)
 for(let i=0;i<colors.count;i++){
  const k=i*3
  const x=Math.abs(rest[k]+mesh.position.x),y=rest[k+1]+mesh.position.y,z=Math.abs(rest[k+2]+mesh.position.z)
  const crease=Math.abs(weights[k+2])
  const impact=smooth(.9,1.99,z)*smooth(.18,.58,x)
  const dent=Math.min(1,.42*impact+.73*crease+.28*smooth(1.45,1.99,z))
  const grit=.5+.5*Math.sin(17.3*x+21.6*y-18.1*z+1.3*Math.sin(y*11-z*7))
  wear[i*2]=Math.min(1,dent*(.67+.43*grit))
  wear[i*2+1]=lamp?smooth(.41,.75,x)*.21+.08*grit:.016*smooth(.83,1,grit)*smooth(.12,.73,dent)
 }
 return (damage:number[],panels:number[],contacts?:Contacts)=>{
  const tracked=contacts?.active??0
  for(let i=0;i<colors.count;i++){
   const k=3*i,j=rest[k+2]+mesh.position.z>0?2:0
   const mount=j+Number(mesh.position.x>0)
   const shortening=lamp?Math.max(damage[mount],panels[mount]??0):
    weights[k]*damage[j]*((tracked&(16<<j)) ? .18 : 1)+weights[k+1]*damage[j+1]*((tracked&(32<<j)) ? .18 : 1)
   // A twisted fascia may carry the opposite lamp with it. Its lens
   // remains lit until the mounting corner itself takes a hit.
   const abrasionStress=lamp&&!shortening?0:stress[i]
   const d=Math.max(shortening,Math.min(1,abrasionStress))
   const local=Math.max(shortening*wear[i*2],abrasionStress)
   if(uv){
    // Scratch texels run along U. Orient that axis with slip instead of
    // using the static horizontal projection on a rolled-over car.
    if(rub[k]>0)uv.setXY(i,rub[k+1],rub[k+2])
    else uv.setXY(i,originalUV[2*i],originalUV[2*i+1])
   }
   if(abrasion)abrasion.setX(i,Math.min(1,local)*(restFinish[k]>.51?.53:.9)*(rub[k]||1))
   if(!d){
    for(let c=0;c<3;c++){
     colors.array[k+c]=restPaint[k+c]
     finish.array[k+c]=restFinish[k+c]
    }
    continue
   }
   // The outer amber module goes dark before the inner bar. The electrical
   // effect is cosmetic and does not write back to the rail model.
   const breakage=lamp?smooth(.42,.68,d+wear[2*i+1]):0
   const burn=smooth(.025,.98,local)
   const dark=(1-.86*burn)*(1-.94*breakage)
   const scrape=lamp?0:glass?.17*burn:wear[2*i+1]*smooth(.27,.82,d)
   colors.setXYZ(i,restPaint[k]*dark+scrape,restPaint[k+1]*dark+.74*scrape,restPaint[k+2]*dark+.55*scrape)
   finish.setXYZ(i,Math.min(.94,restFinish[k]+.43*burn),Math.min(.9,restFinish[k+1]+1.7*scrape),restFinish[k+2]*(1-breakage))
  }
  colors.needsUpdate=true
  finish.needsUpdate=true
  if(abrasion)abrasion.needsUpdate=true
  if(uv)uv.needsUpdate=true
 }
}
