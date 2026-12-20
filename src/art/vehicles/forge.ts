import * as T from 'three/webgpu'
import { attribute, materialMetalness, materialRoughness } from 'three/tsl'
import {bindFinish,enamel} from './enamel'
import type {Build} from '../../garage/build'

export type P = [number,number,number]
export type UV = [number,number]
type Surface = (u:number,v:number)=>P
export const tau=2*Math.PI
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const mix=(a:P,b:P,t:number):P=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
export const smooth=(a:number,b:number,v:number)=>T.MathUtils.smoothstep(v,a,b)
export function profile(x:number,points:UV[]){
 for(let i=1;i<points.length;i++){
  const [b,by]=points[i], [a,ay]=points[i-1]
  if(x<=b)return lerp(ay,by,Math.max(0,(x-a)/(b-a)))
 }
 return points[points.length-1][1]
}

// RGB base color (sRGB), perceptual roughness, metallic, radiance multiplier.
// Finish travels with the vertices, leaving one draw per movable panel.
const finishes={
 petrol:[0x294d60,.235,.52,0],cream:[0xffdfb4,.248,.22,0],tangerine:[0xff670b,.298,.27,0],
 trim:[0x434047,.55,.19,0], graphite:[0x21232c,.39,.33,0], black:[0x0b0c12,.55,.02,0],
 lens:[0x1c141b,.12,.38,0], amber:[0xff9e04,.2,.12,2],white:[0xffedd7,.17,.06,2.2],cablight:[0xffdfb4,.248,.22,.33],
 ruby:[0xff2012,.19,.11,1.75], glass:[0x363b43,.107,.25,0], aluminum:[0xf0dfca,.254,.67,0],
 crystal:[0xa5bcbe,.38,.08,.105], copper:[0x754938,.57,.16,0], signal:[0x981509,.24,.17,.4],
 rubber:[0x1b1920,.74,0,0], tread:[0x100e16,.8,0,0], steel:[0x92897e,.42,.55,0],
 seat:[0x352e31,.74,0,0], belt:[0xc44e1a,.63,.08,0],soft:[0x363035,.71,0,0]
}
export type Finish=keyof typeof finishes
export function paint(category:string){
  const material = category==='paint'?new T.MeshPhysicalNodeMaterial({
   vertexColors:true, side:T.DoubleSide,clearcoat:.65,clearcoatRoughness:.16,
  }):new T.MeshStandardNodeMaterial({vertexColors:true, side:T.DoubleSide})
 const properties=attribute('finish','vec3')
 material.roughness=.35
 material.metalness=.35
 material.roughnessNode=properties.x.mul(materialRoughness).div(.35).clamp(.055,1)
 material.metalnessNode=properties.y.mul(materialMetalness).div(.35).clamp(0,1)
 material.emissiveNode=properties.z.mul(attribute('color','vec3'))
 if(material instanceof T.MeshPhysicalNodeMaterial)enamel(material)
 material.userData.vrake=category
 material.name='strake.'+category
 if(category==='glass'){
  material.transparent=true
  material.opacity=.61
  material.depthWrite=false
  material.forceSinglePass=true
 }
 return material
}

/** Build indexed patches, bevels and tubes in the datum frame, then bake into panel-local space. */
export class Part{
 positions:number[]=[]
 colors:number[]=[]
 finish:number[]=[]
 indices:number[]=[]
 normals=new Map<number,P>()
 constructor(public id:string, public pivot:P=[0,0,0],public category='paint',public spec?:Build){}
 vertex([x,y,z]:P,finish:Finish){
  let [hex,r,m,e]=finishes[finish]
  const spec=this.spec
  if(spec){
   const p=spec.paint
   const outside=this.category==='paint'
   const key=finish==='petrol'?'main':finish==='cream'?(this.id==='hood'?'hood':'accent'):
     finish==='tangerine'?'stripe':outside&&finish==='trim'?'trim':finish==='aluminum'&&this.category==='wheel'?'rim':null
   if(key){
    if(key!=='rim'||p.rim.toLowerCase()!=='#92897e')hex=parseInt(p[key].slice(1),16)
    if(outside&&key!=='trim'&&spec.finish){
     r=[r,.51,.268,.222][spec.finish]
     m=[m,.19,.71,.87][spec.finish]
    }
   }
  }
  const c=new T.Color(hex)
  // Soft contact occlusion along rocker returns, under the shoulder crest
  // and behind the lip. The tint follows the metal when it buckles.
  if(finish==='petrol'){
   const side=smooth(.64,.831,Math.abs(x))
   const belt=1-smooth(.02,.18,Math.abs(y-.77))
   const boot=smooth(2.1,2.235,z)*(1-smooth(.45,.7,Math.abs(x)))
   c.multiplyScalar(.69+.47*smooth(.34,.905,y)-.18*side*belt-.27*boot)
  }
  if(finish==='glass')c.multiplyScalar(1.31-.94*smooth(1.18,1.39,y))
  this.positions.push(x-this.pivot[0],y-this.pivot[1],z-this.pivot[2])
  this.colors.push(c.r,c.g,c.b)
  this.finish.push(r,m,e)
 }
 grid(f:Finish,n:number,m:number,surface:Surface){
  const start=this.positions.length/3
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   this.vertex(surface(i/n,j/m),f)
   if(!i||!j)continue
   const b=start+j*(n+1)+i,a=b-n-2
   this.indices.push(a,a+1,b,a,b,b-1)
  }
 }
 /** Planar or shallow, convex contour. */
 face(f:Finish,ps:P[]){
  const a=this.positions.length/3
  for(const p of ps)this.vertex(p,f)
  for(let i=2;i<ps.length;i++)this.indices.push(a,a+i-1,a+i)
 }
 loft(f:Finish,a:P[],b:P[],closed=true){
  const n=a.length
  for(let i=0;i<n-(closed?0:1);i++){
   const j=(i+1)%n
   this.face(f,[a[i],a[j],b[j],b[i]])
  }
 }
 solid(f:Finish,back:P[],front:P[]){
  this.loft(f,back,front)
  this.face(f,front)
  this.face(f,back.slice().reverse())
 }
 box(f:Finish,[x,y,z]:P,[w,h,d]:P){
  const layer=(k:number):P[]=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w/2,y+b*h/2,z+k*d/2])
  this.solid(f,layer(-1),layer(1))
 }
 /** Piecewise transported ring frame, no twist where consecutive tangents share a normal. */
 tube(f:Finish,path:P[],r:number,sides=5){
  const v=path.map(p=>new T.Vector3(...p))
  let axis=new T.Vector3(0,1,0)
  const rings=v.map((p,i)=>{
   const dir=v[Math.min(i+1,v.length-1)].clone().sub(v[Math.max(0,i-1)]).normalize()
   if(Math.abs(axis.dot(dir))>.98)axis.set(0,0,1)
   if(Math.abs(axis.dot(dir))>.98)axis.set(1,0,0)
   const other=new T.Vector3().crossVectors(dir,axis).normalize()
   axis=new T.Vector3().crossVectors(other,dir)
   return Array.from({length:sides+1},(_,j)=>p.clone().addScaledVector(axis,r*Math.cos(tau*j/sides)).addScaledVector(other,r*Math.sin(tau*j/sides)).toArray() as P)
  })
  this.grid(f,sides,path.length-1,(u,v)=>rings[Math.round(v*(path.length-1))][Math.round(u*sides)])
 }
 build(material:T.Material){
  const geometry=new T.BufferGeometry()
  // Panel boundaries can collapse at a converging corner. Cull vanishing
  // triangles once at construction and retain stable indices during impacts.
  const p=this.positions,indices=this.indices
  let count=0
  for(let i=0;i<indices.length;i+=3){
   const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
   const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
   const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
   if((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2<1e-20)continue
   indices[count++]=a/3
   indices[count++]=b/3
   indices[count++]=c/3
  }
  indices.length=count
  geometry.setIndex(indices)
  for(const [name,data] of Object.entries({position:this.positions,color:this.colors,finish:this.finish}))
   geometry.setAttribute(name,new T.Float32BufferAttribute(data,3))
  geometry.computeVertexNormals()
  if(this.category==='paint')bindFinish(geometry,this.pivot)
  const normal=geometry.attributes.normal
  for(const [i,[x,y,z]] of this.normals){
   const sign=(x*normal.getX(i)+y*normal.getY(i)+z*normal.getZ(i))<0?-1:1
   normal.setXYZ(i,x*sign,y*sign,z*sign)
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  const mesh=new T.Mesh(geometry,material)
  mesh.name=this.id
  mesh.position.set(...this.pivot)
  mesh.castShadow=this.category!=='glass'
  mesh.receiveShadow=true
  return mesh
 }
}
export type Add=(id:string,pivot?:P,category?:string)=>Part

/** Convex round-edged contour with separate perimeter samples at straight tangencies. */
export function rounded(points:UV[],radius:number,steps=3):UV[]{
 const result:UV[]=[]
 for(let i=0;i<points.length;i++){
  const a=points[(i+points.length-1)%points.length], b=points[i], c=points[(i+1)%points.length]
  const inset=(p:UV)=>Math.min(.46,radius/Math.hypot(p[0]-b[0],p[1]-b[1]))
  for(let j=0;j<=steps;j++){
   const t=j/steps
   const offset=(h:number)=>b[h]+(a[h]-b[h])*inset(a)*(1-t)**2+(c[h]-b[h])*inset(c)*t*t
   result.push([offset(0),offset(1)])
  }
 }
 return result
}
export const rect=(x:number,y:number,w:number,h:number,r:number)=>rounded([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],r)
export function scale(points:UV[],u:number,v=u):UV[]{
 const cx=points.reduce((a,b)=>a+b[0],0)/points.length,cy=points.reduce((a,b)=>a+b[1],0)/points.length
 return points.map(([x,y])=>[lerp(cx,x,u),lerp(cy,y,v)])
}
export function samples<T>(n:number,map:(u:number)=>T){
 return Array.from({length:n+1},(_,i)=>map(i/n))
}
