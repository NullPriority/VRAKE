import * as T from 'three/webgpu'
import type {Car} from '../contracts'
import type {StreetProp,PropKind} from './layout'
import {bake,makeShapes,streetArt,type Part,type Shapes} from './art'

const kinds:PropKind[]=['hotdog','fruit','pole','meter','bench','tree','news','sign','bin','planter','hedge','fence','shutter']
const width:Record<PropKind,[number,number]>={
 hotdog:[2.16,1.43],fruit:[2.73,1.48],news:[2.2,1.3],bench:[2.22,1.09],meter:[.54,.48],tree:[1.67,1.52],
 bin:[.99,.93],pole:[.68,.71],sign:[1.14,.98],planter:[1.62,.93],fence:[2.2,.4],shutter:[2.32,.49],hedge:[2.18,1.11]
}
// Contact points in local XZ. A second set of soft pads keeps the spaces
// below the table and bench open without letting individual feet float.
const pads:Partial<Record<PropKind,[number,number,number]>>={
 bench:[.659,.23,.4],fruit:[.896,.356,.35],hotdog:[.51,.4,.46],sign:[.304,.29,.29],
 planter:[.43,.12,.29],news:[.612,.28,.53]
}
const variants=(kind:PropKind)=>kind==='tree'||kind==='hedge'||kind==='fence'||kind==='shutter'?3:1
const style=(p:StreetProp)=>{
 if(variants(p.kind)===1)return p.kind
 const n=Number(p.id.slice(p.id.lastIndexOf('/')+1))
 const center=p.kind==='fence'?2:3
 const seed=Math.abs(Math.round(p.x*9)+Math.floor(p.z*3))
 const k=p.kind==='tree'?(seed%9<2?2:seed%2):p.kind==='hedge'?n%3:n===center?2:n%2
 return p.kind+(k||'')
}
function contacts(){
 const grid=64,rgba=new Uint8Array(grid*grid*4)
 for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
  const a=2*(x+.5)/grid-1,b=2*(y+.5)/grid-1
  const d=Math.sqrt(a*a+b*b)
  const i=(y*grid+x)*4
  rgba.set([8,17,30,Math.round(143*(1-T.MathUtils.smoothstep(d,.21,1)))],i)
 }
 const stamp=new T.DataTexture(rgba,grid,grid)
 stamp.magFilter=stamp.minFilter=T.LinearFilter;stamp.needsUpdate=true
 const material=new T.MeshBasicNodeMaterial({map:stamp,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const m=new T.InstancedMesh(new T.PlaneGeometry(),material,2048)
 m.frustumCulled=false;m.name='Street shade';m.count=0;m.visible=false
 m.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return m
}
const up=new T.Vector3(0,1,0)
const capacity=192
const particle=()=>({
 p:new T.Vector3(),v:new T.Vector3(),q:new T.Quaternion(),spin:new T.Vector3(),
 color:new T.Color(),size:new T.Vector3(),shape:'box' as keyof Shapes,
 floor:0,age:0,life:0,drag:0,gravity:0
})

/** Render-only. A single opaque batch per furniture design and four
 * reusable particle streams regardless of the number of street lots. */
export class Scatter{
 private shapes=makeShapes()
 private material=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.72})
 private props=new Map<string,StreetProp>()
 private hidden=new Set<string>()
 private shade=contacts()
 private designs=new Map<string,{mesh:T.InstancedMesh;parts:Part[]}>()
 private fragments=new Map<keyof Shapes,T.InstancedMesh>()
 private pool=Array.from({length:capacity},particle)
 private next=0
 private count=0
 private visible=0
 private bursts=0
 private lastTick=-1
 private cx=Infinity
 private cz=Infinity
 private matrix=new T.Matrix4()
 private rot=new T.Quaternion()
 private turn=new T.Quaternion()
 private euler=new T.Euler()
 private scale=new T.Vector3()
 private tint=new T.Color()
 private camera?:T.Camera
 view(camera:T.Camera){this.camera=camera}

 constructor(parent:T.Group){
  const batch=(name:string,geo:T.BufferGeometry,max:number)=>{
   const m=new T.InstancedMesh(geo,this.material,max)
   m.name=name;m.frustumCulled=false;m.count=0;m.visible=false
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   parent.add(m)
   return m
  }
  parent.add(this.shade)
  for(const kind of kinds)for(let variant=0;variant<variants(kind);variant++){
   const key=kind+(variant||'')
   const parts=streetArt(kind,variant)
   const mesh=batch('Curb · '+key,bake(parts,this.shapes),variant&&kind!=='tree'?24:384)
   mesh.receiveShadow=true
   this.designs.set(key,{mesh,parts:parts.filter(p=>p.fly)})
  }
  for(const shape of Object.keys(this.shapes) as (keyof Shapes)[]){
   const geo=this.shapes[shape]
   if(!geo.attributes.color)geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3))
   const mesh=batch('Scatter · '+shape,geo,capacity)
   mesh.setColorAt(0,this.tint);mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
   // Instance color requires its own WebGPU pipeline, unlike intact props.
   // Compile it on the hidden loading frame before the first contact.
   mesh.userData.prime=true
   this.fragments.set(shape,mesh)
  }
 }

 sync(props:StreetProp[],broken:readonly string[]){
  this.props.clear()
  for(const p of props)this.props.set(p.id,p)
  this.reset(broken)
 }

 private reset(broken:readonly string[]){
  this.shade.count=0;this.shade.visible=false
  this.hidden=new Set(broken)
  this.lastTick=-1;this.cx=Infinity;this.next=this.count=this.bursts=this.visible=0
  for(const p of this.pool)p.life=0
  for(const {mesh} of this.designs.values()){mesh.visible=false;mesh.count=0}
  for(const mesh of this.fragments.values()){mesh.visible=false;mesh.count=0}
 }

 private refresh(x:number,z:number){
  this.cx=x;this.cz=z;this.visible=0;this.shade.count=0
  for(const {mesh} of this.designs.values())mesh.count=0
  for(const p of this.props.values()){
   if((x-p.x)**2+(z-p.z)**2>138**2||this.hidden.has(p.id))continue
   const {mesh}=this.designs.get(style(p))!
   if(mesh.count===mesh.instanceMatrix.count)continue
   const [w,d]=width[p.kind],cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),dx=p.dx??0,dz=p.dz??0
   // Preserve vertical axes while matching the footprint to its sloped bay.
   const along=dx*cs-dz*sn,across=dx*sn+dz*cs
   this.matrix.set(cs,0,sn,p.x,along,1,across,p.y,-sn,0,cs,p.z,0,0,0,1)
   mesh.setMatrixAt(mesh.count++,this.matrix)
   const t=variants(p.kind)===1?.026:.041
   this.matrix.set(w*cs,-d*sn,0,p.x,
    w*(dx*cs-dz*sn),-d*(dx*sn+dz*cs),1,p.y+t,
    -w*sn,-d*cs,0,p.z,0,0,0,1)
   if(this.shade.count<this.shade.instanceMatrix.count)this.shade.setMatrixAt(this.shade.count++,this.matrix)
   const pad=pads[p.kind]
   if(pad&&this.shade.count+4<=this.shade.instanceMatrix.count){
    const [a,b,size]=pad
    for(let i=0;i<4;i++){
     const u=i&1?a:-a,v=i&2?b:-b
     this.matrix.set(size,0,0,p.x+cs*u+sn*v,
      size*dx,-size*dz,1,p.y+t+along*u+across*v,
      0,-size,0,p.z-sn*u+cs*v,0,0,0,1)
     this.shade.setMatrixAt(this.shade.count++,this.matrix)
    }
   }
   this.visible++
  }
  this.shade.visible=this.shade.count>0
  this.shade.instanceMatrix.needsUpdate=true
  for(const {mesh} of this.designs.values()){
   mesh.visible=mesh.count>0
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
  }
 }

 private impact(prop:StreetProp,car:Car,tick:number){
  this.bursts++
  let seed=tick
  for(let i=0;i<prop.id.length;i++)seed=Math.imul(seed^prop.id.charCodeAt(i),16777619)
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const speed=Math.hypot(car.v.x,car.v.z)
  const lift=Math.min(3,speed*.09)
  const yaw=this.rot.setFromAxisAngle(up,prop.yaw)
  for(const a of this.designs.get(style(prop))!.parts){
   const p=this.pool[this.next++%capacity]
   const light=a.shape==='orb'||a.shape==='parasol'
   const share=(.19+rand()*.32)*Math.min(1,40/Math.max(1,speed))
   const spray=light?10:6
   p.p.set(...a.p).applyQuaternion(yaw)
   p.v.set(car.v.x*share+p.p.x*3+(rand()-.5)*spray,
    1.2+lift+(light?4:2.5)*rand(),car.v.z*share+p.p.z*3+(rand()-.5)*spray)
   p.p.add(prop)
   p.q.setFromEuler(this.euler.set(...a.rotation,'YXZ')).premultiply(yaw)
   p.spin.set(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(a.shape==='parasol'?5:17)
   p.floor=prop.y
   p.shape=a.shape;p.size.set(...a.size);p.color.set(a.color)
   p.age=0;p.life=1.6+rand()*.85
   p.gravity=a.shape==='parasol'?8:13.8
   p.drag=light?.61:.27
  }
 }

 update(dt:number,car:Car,broken:readonly string[],tick:number){
  if(tick<this.lastTick||broken.length<this.hidden.size)this.reset(broken)
  this.lastTick=tick
  let dirty=false
  if(broken.length!==this.hidden.size){
   for(const id of broken){
    if(this.hidden.has(id))continue
    this.hidden.add(id)
    const prop=this.props.get(id)
    if(!prop)continue
    dirty=true
    this.impact(prop,car,tick)
   }
  }
  const {x,z}=car.p
  if(dirty||(x-this.cx)**2+(z-this.cz)**2>64)this.refresh(x,z)
  if(!dirty&&!this.count)return
  const h=Math.max(0,Math.min(dt,.1))
  this.count=0
  for(const m of this.fragments.values())m.count=0
  for(const p of this.pool){
   if(!p.life||(p.age+=h)>=p.life){p.life=0;continue}
   p.v.multiplyScalar(1-p.drag*h)
   p.v.y-=p.gravity*h
   p.p.addScaledVector(p.v,h)
   p.q.multiply(this.turn.setFromEuler(this.euler.set(p.spin.x*h,p.spin.y*h,p.spin.z*h)))
   const shrink=1-T.MathUtils.smoothstep(p.age/p.life,.69,1)
   // Pull pieces out of the lens as they fly past the bumper camera.
   // Keep the action readable underneath large parasols and planks.
   const near=this.camera?T.MathUtils.smoothstep(p.p.distanceTo(this.camera.position),1.3,4.4):1
   this.scale.copy(p.size).multiplyScalar(shrink*near)
   this.matrix.compose(p.p,p.q,this.scale)
   // Project the rotated extent onto world Y so long rails can tip and
   // strike the pavement without burying their far end.
   const e=this.matrix.elements
   const y=p.floor+.5*(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))
   if(p.p.y<y){
    p.p.y=y
    this.matrix.setPosition(p.p)
    if(p.v.y<0){
     p.v.y*=(p.shape==='orb'?-.55:-.32)
     p.v.x*=.75;p.v.z*=.75;p.spin.multiplyScalar(.68)
    }
   }
   const m=this.fragments.get(p.shape)!
   m.setColorAt(m.count,p.color)
   m.setMatrixAt(m.count++,this.matrix)
   this.count++
  }
  for(const m of this.fragments.values()){
   m.visible=m.count>0
   if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true}
  }
 }

 info(){
  return {placed:this.props.size,visible:this.visible,broken:this.hidden.size,pieces:this.count,bursts:this.bursts}
 }

 dispose(){
  for(const {mesh} of this.designs.values()){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose()}
  for(const mesh of this.fragments.values()){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose()}
  this.shade.removeFromParent();this.shade.dispose();this.shade.geometry.dispose()
  this.shade.material.map?.dispose();this.shade.material.dispose()
  this.material.dispose()
  this.designs.clear();this.fragments.clear();this.props.clear();this.hidden.clear()
 }
}
