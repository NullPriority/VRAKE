import * as T from 'three/webgpu'

type Attribute={array:T.TypedArray;size:number;normalized:boolean}
export type ParcelMesh={
 name:string;meta:T.Object3D['userData'];position:number[];rotation:number[];scale:number[]
 children:ParcelMesh[];levels?:number[]
 material?:string;cast?:boolean;receive?:boolean
 attributes?:Record<string,Attribute>;index?:Uint16Array|Uint32Array
 sphere?:number[];instances?:Float32Array
}

// Only static district art crosses the boundary. Transfer the actual vertex
// arrays, keeping textures, node materials and WebGPU resources on the main thread.
export function pack(o:T.Object3D,buffers:Set<ArrayBuffer>):ParcelMesh{
 const data:ParcelMesh={name:o.name,meta:o.userData,position:o.position.toArray(),rotation:o.quaternion.toArray(),scale:o.scale.toArray(),children:o.children.map(c=>pack(c,buffers))}
 if(o instanceof T.LOD)data.levels=o.levels.map(l=>l.distance)
 if(o instanceof T.Mesh){
  const g=o.geometry as T.BufferGeometry
  data.cast=o.castShadow;data.receive=o.receiveShadow
  data.material=o.material.userData.slot
  if(!data.material)throw Error('Unknown district paint on '+o.name)
  data.attributes={}
  for(const [name,a] of Object.entries(g.attributes)){
   data.attributes[name]={array:a.array,size:a.itemSize,normalized:a.normalized}
   buffers.add(a.array.buffer as ArrayBuffer)
  }
  if(g.index){data.index=g.index.array as Uint16Array|Uint32Array;buffers.add(data.index.buffer as ArrayBuffer)}
  if(o instanceof T.InstancedMesh){
   data.instances=o.instanceMatrix.array as Float32Array
   buffers.add(data.instances.buffer as ArrayBuffer)
  }else if(g.boundingSphere)data.sphere=[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]
 }
 return data
}
export function unpackArt(p:ParcelMesh,paint:Record<string,T.Material>):T.Object3D{
 let o:T.Object3D
 if(p.attributes&&p.material){
  const g=new T.BufferGeometry()
  for(const [name,a] of Object.entries(p.attributes))g.setAttribute(name,new T.BufferAttribute(a.array,a.size,a.normalized))
  if(p.index)g.setIndex(new T.BufferAttribute(p.index,1))
  if(p.sphere)g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(p.sphere),p.sphere[3])
  const material=paint[p.material]
  if(!material)throw Error('Missing district paint '+p.material)
  if(p.instances){
   const m=new T.InstancedMesh(g,material,p.instances.length/16)
   m.instanceMatrix.array.set(p.instances)
   o=m
  }else o=new T.Mesh(g,material)
  o.castShadow=!!p.cast;o.receiveShadow=!!p.receive
 }else o=p.levels?new T.LOD():new T.Group()
 o.name=p.name;o.userData=p.meta
 o.position.fromArray(p.position);o.quaternion.fromArray(p.rotation);o.scale.fromArray(p.scale)
 p.children.forEach((c,i)=>{
  const child=unpackArt(c,paint)
  if(o instanceof T.LOD)o.addLevel(child,p.levels![i])
  else o.add(child)
 })
 return o
}
