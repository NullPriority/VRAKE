import {DynamicDrawUsage, type Mesh} from 'three/webgpu'
import {smooth} from '../art/vehicles/forge'

/**
 * Wear is driven by irreversible shortening alone. Keep the same shared
 * material on both sides and edit each panel's own vertex attributes.
 * Positions passed in are the undeformed panel-local buffer.
 */
export function bindWear(mesh:Mesh,rest:Float32Array,weights:Float32Array){
 const lamp=mesh.name.startsWith('lamp_')
 if(!lamp&&!/^(fender_|bumper_|trunk_lid|hood|chassis_core)/.test(mesh.name))return
 const colors=mesh.geometry.getAttribute('color')
 const finish=mesh.geometry.getAttribute('finish')
 if('setUsage' in colors)colors.setUsage(DynamicDrawUsage)
 if('setUsage' in finish)finish.setUsage(DynamicDrawUsage)
 const restPaint=Float32Array.from(colors.array)
 const restFinish=Float32Array.from(finish.array)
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
 return (damage:number[])=>{
  for(let i=0;i<colors.count;i++){
   const k=3*i,j=rest[k+2]+mesh.position.z>0?2:0
   const d=weights[k]*damage[j]+weights[k+1]*damage[j+1]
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
   const burn=smooth(.025,.81,d)*wear[2*i]
   const dark=(1-.86*burn)*(1-.94*breakage)
   const scrape=lamp?0:wear[2*i+1]*smooth(.27,.82,d)
   colors.setXYZ(i,restPaint[k]*dark+scrape,restPaint[k+1]*dark+.74*scrape,restPaint[k+2]*dark+.55*scrape)
   finish.setXYZ(i,Math.min(.94,restFinish[k]+.43*burn),Math.min(.9,restFinish[k+1]+1.7*scrape),restFinish[k+2]*(1-breakage))
  }
  colors.needsUpdate=true
  finish.needsUpdate=true
 }
}
