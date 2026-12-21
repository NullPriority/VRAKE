import * as T from 'three/webgpu'
import type {V} from '../contracts'
import {dispatchBay} from '../modes/curb'
import {inks} from './farePaint'
import type {Ground} from './trails'

const petrol=0x113447,edge=0x286277,cream=0xfff5ce
type XY=[number,number]
type Pt=[number,number,number]

/** Small convex prisms, with contrasting top, inset and return facets.
 * Bake the entire assembly into one unlit, depth-tested mesh. */
function casting(name:string){
 const xyz:number[]=[],rgb:number[]=[],ix:number[]=[]
 const colors=new Map<number,T.Color>()
 const face=(tint:number,...points:Pt[])=>{
  let color=colors.get(tint)
  if(!color){color=new T.Color(tint);colors.set(tint,color)}
  const n=xyz.length/3
  for(const p of points){xyz.push(...p);rgb.push(color.r,color.g,color.b)}
  for(let i=2;i<points.length;i++)ix.push(n,n+i-1,n+i)
 }
 function plate(outline:XY[],z:number,depth:number,color:number,at:(x:number,y:number,z:number)=>Pt=(x,y,z)=>[x,y,z]){
  const front=outline.map(([x,y])=>at(x,y,z))
  const back=outline.map(([x,y])=>at(x,y,z-depth))
  face(color,...back)
  for(let i=0;i<front.length;i++){
   const j=(i+1)%front.length
   face(i===0?cream:i%2?edge:petrol,front[i],front[j],back[j],back[i])
  }
  face(color,...front)
 }
 function mesh(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(ix);g.computeBoundingSphere()
  const mat=new T.MeshBasicNodeMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
  mat.toneMapped=false
  const m=new T.Mesh(g,mat);m.name=name;m.renderOrder=9
  return m
 }
 return {plate,mesh}
}

/** Extruded taxi-roof badge and the paired descending blades sit behind
 * the live destination text. The carrier follows the sign's yaw and span. */
export function terminal(parent:T.Group,pickup:boolean){
 const tint=new T.Color(pickup?inks.pickup:inks.goal).getHex()
 const body=casting('Dispatch / canopy')
 body.plate([[-.45,.151],[.49,.151],[.444,-.05],[-.494,-.05]],-.003,.075,petrol)
 body.plate([[-.226,.182],[.226,.182],[.264,.151],[-.264,.151]],-.009,.06,edge)
 for(let j=0;j<9;j++){
  const x=-.204+j*.046
  body.plate([[x,.175],[x+.041,.175],[x+.041,.157],[x,.157]],0,.014,j%2?cream:tint)
 }
 for(const k of [-1,1]){
  const flip=(x:number,y:number,z:number):Pt=>[k*x,y,z]
  for(let i=0;i<3;i++){
   const x=.5+i*.041
   body.plate([[x,.126-i*.02],[x+.027,.126-i*.02],[x-.012,-.031+i*.02],[x-.04,-.031+i*.02]],.012,.065,i===1?cream:tint,flip)
  }
  body.plate([[.004,-.17],[.14,-.077],[.14,-.127],[.004,-.22]],-.02,.07,tint,flip)
  body.plate([[.004,-.243],[.094,-.182],[.094,-.204],[.004,-.268]],-.01,.025,cream,flip)
 }
 const top=body.mesh()
 parent.add(top)
 const fins=casting('Dispatch / landing lights')
 const spots:Pt[]=[]
 if(pickup){
  const {halfWidth:w,halfLength:l}=dispatchBay
  for(const sign of [-1,1])for(const dz of [-1,1])spots.push([sign*w,dz*(l-.76),-sign*.39])
 }else for(let j=0;j<8;j++){
  const a=Math.PI*(j+.5)/4
  spots.push([8.93*Math.sin(a),8.93*Math.cos(a),Math.atan2(-Math.sin(a)*.32,1)])
 }
 for(const [x,z,a] of spots){
  const c=Math.cos(a),s=Math.sin(a)
  const at=(u:number,h:number,v:number):Pt=>[x+c*u+s*v,h,z-s*u+c*v]
  const mast=pickup?2.36:1.78
  // Faceted taxi pennant. Two illuminated slots frame the arrows.
  fins.plate([[-.35,mast-.11],[.35,mast-.11],[.20,.35],[-.20,.35]],-.018,.014,petrol,at)
  for(let j=0;j<3;j++){
   const y=.38+j*.17,w=.12+j*.028
   fins.plate([[-w,y+.10],[w,y+.10],[w-.015,y],[-w+.015,y]],.022,.025,j===2?cream:tint,at)
  }
  fins.plate([[-.48,.29],[.48,.29],[.69,.05],[-.69,.05]],.11,.22,petrol,at)
  fins.plate([[-.38,.24],[.38,.24],[.45,.12],[-.45,.12]],.125,.01,tint,at)
  for(const d of [-1,1]){
   fins.plate([[d*.52,mast],[d*.37,mast-.1],[d*.2,.32],[d*.34,.32]],.06,.12,tint,at)
   fins.plate([[d*.28,mast-.1],[0,mast-.31],[0,mast-.48],[d*.28,mast-.27]],.105,.065,cream,at)
   fins.plate([[d*.22,mast-.47],[0,mast-.63],[0,mast-.74],[d*.22,mast-.58]],.1,.045,tint,at)
  }
 }
 const lights=fins.mesh()
 // The back of each fin has the same illuminated detailing as its front.
 const attr=lights.geometry.getAttribute('position')
 const rest=new Float32Array(attr.array)
 let prevX=Infinity,prevZ=Infinity,prevY=Infinity
 parent.add(lights)
 return (sign:T.Mesh,p:V,ground:Ground,d:number,tick:number,boarding=false)=>{
  const t=tick/120
  top.visible=sign.visible&&!boarding
  if(top.visible){
   top.position.copy(sign.position)
   top.rotation.copy(sign.rotation)
   top.scale.setScalar(sign.scale.x)
   top.material.opacity=(sign.material as T.MeshBasicNodeMaterial).opacity
  }
  lights.visible=!boarding&&d<115
  if(!lights.visible)return
  if(prevX!==p.x||prevY!==p.y||prevZ!==p.z){
   prevX=p.x;prevY=p.y;prevZ=p.z
   // One height query per foot, never a per-frame projection.
   const per=attr.count/spots.length
   for(const [k,[x,z]] of spots.entries()){
    const offset=ground(p.x+x,p.z+z)-p.y
    for(let j=k*per;j<(k+1)*per;j++)attr.setY(j,rest[j*3+1]+offset)
   }
   attr.needsUpdate=true
   lights.geometry.computeBoundingSphere()
  }
  lights.position.copy(p)
  lights.position.y+=.025+.024*Math.sin(t*4)
  lights.material.opacity=(.69+.21*Math.sin(t*4))*(1-T.MathUtils.smoothstep(d,90,115))*(.25+.75*T.MathUtils.smoothstep(d,2,8))
 }
}
