import * as T from 'three/webgpu'
import {attribute,uniform} from 'three/tsl'
import type {V,RouteOption,Track} from '../contracts'
import {distance,direction,mix,point} from '../world/streets'
import {inks,downhillInks} from './farePaint'

export type Ground=(x:number,z:number)=>number
type Mark={p:V;h:number;s:number}
const clamp=T.MathUtils.clamp
const pitch=4.72
const capacity=288
const role={safe:1,stunt:0,fast:2}
/** Rounded corners are bounded by the adjacent links. Sampling is by metric
 * distance so successive guide arrows don't bunch up at waypoints. */
export function bake(via:V[]){
 const path:V[]=[via[0]]
 for(let i=1;i<via.length-1;i++){
  const previous=via[i-1],corner=via[i],next=via[i+1]
  const a=distance(previous,corner),b=distance(corner,next)
  const r=Math.min(4,a*.23,b*.23)
  if(r<.025)continue
  const start=mix(corner,previous,r/a),end=mix(corner,next,r/b)
  for(let k=0;k<=6;k++){
   const f=k/6
   path.push(mix(mix(start,corner,f),mix(corner,end,f),f))
  }
 }
 path.push(via[via.length-1])
 const marks:Mark[]=[]
 let s=0,due=4.1
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],len=distance(a,b)
  if(len<.0001)continue
  while(due<s+len&&marks.length<capacity){
   const p=mix(a,b,(due-s)/len)
   marks.push({p,h:direction(a,b),s:due})
   due+=pitch
  }
  s+=len
 }
 const trimmed=marks.filter(m=>m.s<s-8.65)
 // The guide follows the tangent through each mark, avoiding abrupt
 // heading changes at adjacent straight-to-bend cuts.
 for(let i=1;i<trimmed.length-1;i++)trimmed[i].h=direction(trimmed[i-1].p,trimmed[i+1].p)
 return trimmed
}
export function layout(routes:RouteOption[],order=role){
 const rows=routes.map(route=>({route,marks:bake(route.via)}))
 // Parallel markings on a common approach. As exits separate, marks return
 // to their exact guide lines. Opposing traffic never affects the layout.
 return rows.map(({route,marks},index)=>{
  const placed=marks.map(m=>{
   let shift=0
   for(let i=0;i<rows.length;i++){
    if(i===index)continue
    let separation=Infinity
    for(const neighbor of rows[i].marks){
     if(Math.abs(neighbor.p.z-m.p.z)>4.05)continue
     if(Math.cos(neighbor.h-m.h)<.76)continue
     const gap=distance(m.p,neighbor.p)
     if(gap<separation)separation=gap
    }
    const sign=Math.sign(order[route.risk]-order[rows[i].route.risk])
    shift+=sign*.82*(1-T.MathUtils.smoothstep(separation,1.65,4.05))
   }
   return {...m,p:point(m.p,m.h,shift)}
  })
  return {route,marks:placed}
 })
}

export function streetCues(track:Track){
 const url=typeof location!=='undefined'?new URLSearchParams(location.search):undefined
 return !!track.endless&&track.guidance!=='full'&&url?.get('guidance')!=='full'
}

/** Road coordinates change only on dispatch. Full guidance animates via uniforms. */
export function trail(ground:Ground,clipLaunch=false,street=false){
 const limit=street?6:capacity
 const positions=new T.BufferAttribute(new Float32Array(3*limit*36),3)
 const colors=new T.BufferAttribute(new Float32Array(3*limit*36),3)
 const stations=new T.BufferAttribute(new Float32Array(limit*36),1)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',positions)
 geo.setAttribute('color',colors)
 geo.setAttribute('roadStation',stations)
 const time=uniform(0),ahead=uniform(0),brightness=uniform(1)
 const s=attribute('roadStation','float')
 const shape=s.mul(.367).sub(time).cos().add(1).mul(.11).add(.82)
 const near=s.sub(ahead).smoothstep(-1.9,.8)
 const far=s.sub(ahead).smoothstep(45,93).oneMinus()
 const mat=new T.MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 // The local street view shows a few small stationary lane cues at
 // the fork. Full guidance retains the continuous animated route.
 mat.opacityNode=street?near.mul(far).mul(brightness).mul(.68):near.mul(far).mul(shape).mul(brightness)
 const mesh=new T.Mesh(geo,mat)
 mesh.frustumCulled=false
 mesh.visible=false
 const write=(marks:Mark[],risk:RouteOption['risk'],pickup=false)=>{
  let count=0
  mesh.name='Guide paint · '+risk
  const ink=new T.Color(pickup?inks.pickup:(clipLaunch?downhillInks:inks)[risk]).multiplyScalar(1.08)
  const shadow=new T.Color(0x102735)
  const vertex=(m:Mark,x:number,z:number,color:T.Color)=>{
   const p=point(m.p,m.h,street?x*.68:x,street?z*.75:z)
   positions.setXYZ(count,p.x,ground(p.x,p.z)+.087+role[risk]*.003,p.z)
   colors.setXYZ(count,color.r,color.g,color.b)
   stations.setX(count,m.s);count++
  }
  for(const m of marks){
   // Fork cues end before the first long street. The minimap and
   // independent destination ring still cover the full route.
   if(street&&m.s>95)break
   if(street&&Math.round(m.s/pitch)%4!==0)continue
   // Do not stretch a chevron over a jump lip and down onto the bypass.
   if(clipLaunch){
    const center=ground(m.p.x,m.p.z)
    const prev=ground(m.p.x,m.p.z+1.4)
    const next=ground(m.p.x,m.p.z-1.4)
    if(Math.abs(prev+next-2*center)>.66)continue
   }
   // Two-tone arrowhead with contrast rim, then one short lead-in dash.
   for(const k of [-1,1]){
    const quad=(a:number,b:number,y:number,h:number,width:number,c:T.Color)=>{
     vertex(m,0,a,c);vertex(m,k*width,b,c);vertex(m,k*width,b-h,c)
     vertex(m,0,a,c);vertex(m,k*width,b-h,c);vertex(m,0,a-y,c)
    }
    quad(1.27,.23,.95,.94,.772,shadow)
    quad(1.08,.16,.64,.64,.643,ink)
    quad(-.3,-.31,.84,.83,.134,ink)
   }
  }
  positions.needsUpdate=colors.needsUpdate=stations.needsUpdate=true
  geo.setDrawRange(0,count)
 }
 const pulse=(tick:number,progress:number,opacity:number)=>{
  ahead.value=progress
  time.value=tick*.044
  brightness.value=clamp(opacity,0,1)
 }
 return {mesh,write,pulse}
}
