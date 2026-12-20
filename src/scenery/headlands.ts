import * as T from 'three/webgpu'
import {v,location,type Streets} from '../world/streets'
import {grove,villa} from './architecture'
import {basis,District,type RNG} from './mesh'
import {ridge,ranges,uplandHeight,islandHeight} from './relief/field'
import {Formation,type Stand} from './relief/stone'
import {forest} from './relief/forest'
import {rock} from './relief/lava'
export {uplandHeight,islandHeight} from './relief/field'

/** The proving ground owns a single atlas batch. Share the height model and
 * smooth normals with the two modes even in that lightweight preview. */
export function islet(d:District,x:number,z:number,w:number,h:number,depth:number,r:RNG,detail=false){
 const geometry=new Formation([])
 geometry.ridge(ridge(x,z,w,h,depth,19+r()*100,!detail))
 const offset=d.positions.length/3
 for(const i of geometry.indices)d.indices.push(i+offset)
 for(let i=0;i<geometry.positions.length;i+=3){
  const p=geometry.positions
  d.positions.push(p[i],p[i+1],p[i+2])
  d.uvs.push(.79+.152*(.5+.4*Math.sin(p[i]*.173)),.295+.152*(.5+.4*Math.cos(p[i+1]*.123)))
  d.colors.push(geometry.colors[i],geometry.colors[i+1],geometry.colors[i+2])
 }
}

/** Build a set of radial mountain sectors and a separate road-adjacent shelf.
 * The water owner reads their world-space triangles to derive shore contacts. */
export function landscape(t:Streets,root:T.Group,d:District,r:RNG){
 const fare=t.mode==='fare'
 const stands:Stand[]=[]
 const m=rock()
 const meshes:T.BufferGeometry[]=[]
 const patches=Array.from({length:8},()=>new Formation(stands))
 const center=fare?v(82,0,-71):v(335,0,-263)
 for(const b of ranges(fare)){
  const a=Math.atan2(b.x-center.x,b.z-center.z)
  const i=Math.floor((a+Math.PI)*8/(2*Math.PI))%8
  patches[i].ridge(b)
 }
 for(const [i,b] of patches.entries())if(b.indices.length)meshes.push(b.mesh(m,root,'volcanic ridge '+i))
 const minX=-169,maxX=fare?285:825,minZ=fare?-268:-692,maxZ=fare?129:164
 const land=new Formation(stands)
 land.grid(minX,minZ,maxX-minX,maxZ-minZ,fare?5.5:4.8,(x,z)=>uplandHeight(t,x,z),'land')
 const shelf=land.mesh(m,root,'wave-cut terraces')
 meshes.push(shelf)
 forest(root,stands.filter(({x,z})=>fare
  ? x< -29||x>193||z< -172||z>30
  : location(t,v(x,0,z)).residual>25*25))
 // Plaster villages hug stable shelves, with dark rock or masonry below.
 // Pick moderately level sites rather than balancing a house on a sharp lip.
 for(let x=minX+13;x<maxX;x+=17)for(let z=minZ;z<maxZ;z+=15.4){
  if(!fare&&x>42&&z> -103)continue
  const u=x+r()*3,w=z+r()*3,y=uplandHeight(t,u,w)
  if(y<5||r()<.33||location(t,v(u,y,w)).residual<35*35)continue
  const p=v(u,y-1.14,w)
  if(r()<.31){
   grove(d,p,r,1.19+r()*.44,true);continue
  }
  const h=.13*Math.sin(u*.031+w*.028)
  const width=9+r()*4.5,depth=7+r()*4
  const frame=basis(p,h)
  const corners=[frame(-width/2,0,-depth/2),frame(width/2,0,-depth/2),frame(width/2,0,depth/2),frame(-width/2,0,depth/2)]
  if(corners.some(c=>Math.abs(y-uplandHeight(t,c.x,c.z))>6.5))continue
  d.block(frame,0,-5,0,width+1,10,depth+1,0xa8a197,10)
  villa(d,p,h,r,width,depth,1+Math.floor(r()*3))
 }
 return meshes
}
