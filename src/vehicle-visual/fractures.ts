import {
 BufferGeometry,DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,
 MathUtils,Mesh,MeshBasicNodeMaterial,Triangle,Vector3,FrontSide,BackSide,type Object3D
} from 'three/webgpu'
import type {Car,Dent,V} from '../contracts'

const {clamp,smoothstep}=MathUtils
// Transparent texels contribute RGB when downsampled. Preserve pale glints
// through the mip chain and clear four channels at once in native byte order.
const clearTexel=new Uint32Array(Uint8Array.of(183,208,221,0).buffer)[0]
const windows=[
 ['glass_windshield',13],['glass_rear_window',14],
 ['glass_door_front_left',8],['glass_door_front_right',9],
 ['glass_door_rear_left',10],['glass_door_rear_right',11],
] as const

/** A thin reflective lip and a darker cut. Coverage is analytic so the
 * hairline tips can be narrower than a texel while surviving mip filtering. */
function drawLine(rgba:Uint8Array,w:number,h:number,x:number,y:number,a:number,b:number,r:number,light:number){
 const dx=a-x,dy=b-y,len2=dx*dx+dy*dy
 if(len2<.015)return
 const x0=Math.max(0,Math.floor(Math.min(x,a)-r-1)),x1=Math.min(w-1,Math.ceil(Math.max(x,a)+r+1))
 const y0=Math.max(0,Math.floor(Math.min(y,b)-r-1)),y1=Math.min(h-1,Math.ceil(Math.max(y,b)+r+1))
 for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
  const u=i-x,v=j-y,t=clamp((u*dx+v*dy)/len2,0,1)
  const sx=u-t*dx,sy=v-t*dy
  const cover=clamp(.5+r*(1-.27*t)-Math.sqrt(sx*sx+sy*sy),0,1)
  const k=4*(j*w+i)
  if(cover*235<=rgba[k+3])continue
  const c=light*(dx*v-dy*u>0?1:.47)
  rgba[k]=c*205;rgba[k+1]=c*237;rgba[k+2]=c*255;rgba[k+3]=cover*235
 }
}

/** Laminated glass keeps long radiating fissures. The smaller door panes
 * develop tighter cells. The same star grows from its centre as crush rises. */
function fracture(data:Uint8Array,width:number,height:number,px:number,py:number,scale:number,shearX:number,shearY:number,
 side:boolean,strength:number,seed:number){
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 type Point={x:number;y:number}
 function stroke(a:Point,b:Point,r:number){
  const midX=(a.x+b.x)*.5,midY=(a.y+b.y)*.5,k=.15*(random()-.5)
  const x=midX+(b.y-a.y)*k,y=midY-(b.x-a.x)*k
  const light=.6+random()*.4
  drawLine(data,width,height,a.x,a.y,x,y,r,light)
  drawLine(data,width,height,x,y,b.x,b.y,r*.83,light)
 }
 const n=side?15:13,origin=seed
 const extent=(side?.32:.62)*strength+.023
 const direction=Math.atan2(shearY,shearX)+random()*.5
 const rays=Array.from({length:n},(_,i)=>({
  angle:direction+(i+random()*.61)*Math.PI*2/n,
  reach:.59+.52*random(),
  last:{x:px,y:py}
 }))
 const radii=[.009,.019,.035,.055,.082,.119,.16,.215,.29,.39,.53,.73]
 for(const [j,radius] of radii.entries()){
  if(radius>extent*1.25)break
  // Stable per-ring and per-spoke seeds keep earlier branches in place
  // when a deeper impact adds another arc or lengthens a tip.
  const ringSeed=origin^Math.imul(j+1,0x9e3779b1)
  seed=ringSeed
  const ring=rays.map(ray=>{
   const r=scale*radius*ray.reach*(.89+.22*random())
   const a=ray.angle+.14*(random()-.5)
   return {x:px+r*(Math.cos(a)+.43*shearX),y:py+r*(Math.sin(a)+.43*shearY)}
  })
  for(let i=0;i<n;i++){
   seed=ringSeed^Math.imul(i+1,0x85ebca6b)
   const ray=rays[i],p=ring[i],next=ring[(i+1)%n]
   const radiusRatio=radius/extent
   const width=(.87+.45*random()+.7*Math.exp(-radius*36))*scale/740
   if(radiusRatio*ray.reach>1.06)continue
   stroke(ray.last,p,width*(1-.56*radiusRatio))
   if(radius<.025||random()<(side?.93:.79)-radius*2.55)stroke(p,next,width*.62)
   if(radius>.035&&random()<.31){
    const a=ray.angle+(random()<.5?-1:1)*(.3+.57*random())
    const len=scale*radius*(.12+.24*random())
    stroke(p,{x:p.x+len*Math.cos(a),y:p.y+len*Math.sin(a)},width*.56)
   }
   ray.last=p
  }
 }
}

/** Project the unopened pane once, in the same rest frame as the dents.
 * Share the actual position buffer so folding the roof or opening a door
 * cannot leave the crack behind, even if a hinge changes its parent pose. */
function pane(root:Object3D,glass:Mesh,section:number){
 const side=section<12,front=section===13
 const position=glass.geometry.getAttribute('position')
 const index=glass.geometry.index!.array
 const rest=root.matrixWorld.clone().invert().multiply(glass.matrixWorld)
 const points=Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(rest))
 const u=(p:V)=>side?p.z:p.x
 const v=(p:V)=>side?p.y:p.y*.56+p.z*(front?.83:-.83)
 const indices:number[]=[],tri=new Triangle(),normal=new Vector3()
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2]
  // The fixed rear quarters are part of the rear window draw call, but
  // their glass does not share the impact plane of the backlight.
  if(section===14&&Math.abs(tri.set(points[a],points[b],points[c]).getNormal(normal).x)>.65)continue
  indices.push(a,b,c)
  for(const p of [points[a],points[b],points[c]]){
   left=Math.min(left,u(p));right=Math.max(right,u(p))
   bottom=Math.min(bottom,v(p));top=Math.max(top,v(p))
  }
 }
 const width=side?512:1024,height=width/2
 const scale=Math.min((width-4)/(right-left),(height-4)/(top-bottom))
 const x=(p:V)=>2+(u(p)-left)*scale
 const y=(p:V)=>2+(v(p)-bottom)*scale
 function create(){
  const pixels=new Uint32Array(width*height).fill(clearTexel)
  const data=new Uint8Array(pixels.buffer)
  const map=new DataTexture(data,width,height)
  map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter;map.generateMipmaps=true
  const surface=new BufferGeometry()
  surface.setAttribute('position',position)
  surface.setAttribute('uv',new Float32BufferAttribute(points.flatMap(p=>[x(p)/width,y(p)/height]),2))
  surface.setIndex(indices)
  const material=new MeshBasicNodeMaterial({
   map,transparent:true,depthWrite:false,side:front||side&&section%2===1?BackSide:FrontSide
  })
  const mesh=new Mesh(surface,material)
  mesh.name='stress_'+glass.name
  mesh.renderOrder=1
  mesh.frustumCulled=false
  glass.add(mesh)
  function dispose(){
   glass.geometry.removeEventListener('dispose',dispose)
   mesh.removeFromParent()
   map.dispose();material.dispose();surface.dispose()
  }
  glass.geometry.addEventListener('dispose',dispose)
  return {mesh,map,data,pixels}
 }
 let layer:ReturnType<typeof create>|undefined
 const active:Dent[]=[],saved:number[]=[]
 const hit=new Vector3(),closest=new Vector3(),point=new Vector3()
 function draw(d:Dent){
  hit.copy(d.p)
  let best=Infinity
  for(let i=0;i<indices.length;i+=3){
   tri.set(points[indices[i]],points[indices[i+1]],points[indices[i+2]])
   tri.closestPointToPoint(hit,point)
   const delta=hit.distanceToSquared(point)
   if(delta<best){best=delta;closest.copy(point)}
  }
  const distance=Math.sqrt(best)
  // A blow low in the door should only reach the glass if severe enough
  // to load the sash. A direct strike stays centred on the contact.
  const transfer=side?1-smoothstep(distance,.11,.23+d.radius*.74):1
  const strength=clamp(d.depth/(side?.19:.057),0,1)*transfer
  if(strength<.067)return
  const cx=x(closest),cy=y(closest)
  const seed=section*7381+Math.round(cx)*983+Math.round(cy)*1657
  const layerNow=layer??=create()
  fracture(layerNow.data,width,height,cx,cy,scale,u(d.shear),v(d.shear),side,strength,seed)
  layerNow.mesh.visible=true
 }
 function clear(){
  saved.length=0
  if(layer)layer.mesh.visible=false
 }
 function update(dents:Dent[]){
  active.length=0
  for(const d of dents){
   if(d.section===section||side&&d.section===17+section%2&&(d.p.z<.175)===(section<10))active.push(d)
  }
  if(!active.length){clear();return}
  // Worker snapshots are structured clones. Compare values and update only
  // the affected texture, never a texture per rendered frame.
  let at=0,dirty=false
  const check=(value:number)=>{if(saved[at]!==value){dirty=true;saved[at]=value}at++}
  for(const {p,shear,depth,radius} of active){
   check(p.x);check(p.y);check(p.z);check(shear.x);check(shear.y);check(shear.z);check(depth);check(radius)
  }
  if(!dirty&&saved.length===at)return
  saved.length=at
  if(layer){layer.mesh.visible=false;layer.pixels.fill(clearTexel)}
  for(const d of active)draw(d)
  if(layer?.mesh.visible)layer.map.needsUpdate=true
 }
 return {clear,update}
}

/** The owner calls update after the glass deforms, and clear for studio previews. */
export function bindFractures(root:Object3D){
 root.updateWorldMatrix(true,true)
 const panes=windows.flatMap(([name,section])=>{
  const glass=root.getObjectByName(name)
  return glass instanceof Mesh?[pane(root,glass,section)]:[]
 })
 const clear=()=>{for(const p of panes)p.clear()}
 const update=(car:Car)=>{
  if(!car.dents?.length)return clear()
  for(const p of panes)p.update(car.dents)
 }
 return Object.assign(update,{clear})
}
