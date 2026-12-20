import * as T from 'three/webgpu'
import type {Snapshot} from '../contracts'
import {advice,command,sample,type Mark} from './racing'

const tone={Brake:0xff2f22,Lift:0xffb023,Release:0x84fbe4,Power:0x3ce49d}
const step=5.2,count=18,vertices=24
/** Fixed-capacity translucent lane tape. Static station spacing keeps
 * chevrons planted when the driver slows, with an eased fade at each end. */
export function racingPaint(root:T.Group){
 const g=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(vertices*count*3),3)
 const rgba=new T.BufferAttribute(new Float32Array(vertices*count*4),4)
 pos.setUsage(T.DynamicDrawUsage);rgba.setUsage(T.DynamicDrawUsage)
 g.setAttribute('position',pos);g.setAttribute('color',rgba)
 const mat=new T.MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 mat.toneMapped=false
 const mesh=new T.Mesh(g,mat)
 mesh.name='Pace · brake and release'
 mesh.frustumCulled=false;mesh.userData.prime=true;mesh.visible=false
 mesh.renderOrder=8;root.add(mesh)
 const paint=new T.Color(),outline=new T.Color(0x031a24)
 let i=0
 function vertex(m:Mark,offset:number,c:T.Color,alpha:number){
  const d=m.offset+offset
  pos.setXYZ(i,m.p.x+d*m.right.x,m.p.y+d*m.right.y+.095,m.p.z+d*m.right.z)
  rgba.setXYZW(i,c.r,c.g,c.b,alpha);i++
 }
 return {apply(f:Snapshot){
  const data=advice(f)
  mesh.visible=!!data
  if(!data)return
  const {line,along,speed}=data
  const horizon=Math.min(87,39+1.27*speed)
  const start=Math.ceil((along+3)/step)*step
  i=0
  for(let k=0;k<count;k++){
   const s=start+k*step
   if(s>=line.end-7||s>=along+horizon)break
   const m=sample(line,s)
   if(m.gap)continue
   const call=command(m,speed)
   const alpha=T.MathUtils.smoothstep(s-along,3,10)*(1-T.MathUtils.smoothstep(s-along,horizon-23,horizon))*
    T.MathUtils.smoothstep(speed,4,9)*(call==='Power'?.77:.99)
   if(alpha<.01)continue
   paint.setHex(tone[call]).multiplyScalar(2.3)
   const layer=(width:number,depth:number,y:number,c:T.Color,opacity:number)=>{
    const a=sample(line,s+y),b=sample(line,s+y-1.42),r=sample(line,s+y-depth),t=sample(line,s+y-depth-1.42)
    for(const edge of [-width,width]){
     vertex(a,0,c,opacity);vertex(b,edge,c,opacity);vertex(r,0,c,opacity)
     vertex(r,0,c,opacity);vertex(b,edge,c,opacity);vertex(t,edge,c,opacity)
    }
   }
   layer(1.76,1.16,.13,outline,alpha*.86)
   layer(1.54,.81,0,paint,alpha)
  }
  mesh.visible=i>0
  g.setDrawRange(0,i)
  pos.needsUpdate=rgba.needsUpdate=true
 }}
}
