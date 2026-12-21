import {attribute,texture,vec2} from 'three/tsl'
import {attachHair,prepareHair} from './hairMotion'
import * as T from 'three/webgpu'

// Vertex-colored ComfyUI reconstructions, in meters, +Y up and -Z forward.
// Instances share the baked topology; each head has its own morph weights.
const assets=new Map<string,T.BufferGeometry>()
const pending=new Map<string,Promise<T.BufferGeometry>>()
const users=new WeakMap<T.BufferGeometry,number>()
const linear=Float32Array.from({length:256},(_,i)=>new T.Color(i/255,0,0).convertSRGBToLinear().r)
function id(name:string){
 const key=name.toLowerCase().trim().split(' ')[0]
 if(!/^[a-z0-9_-]+$/.test(key))throw Error('Invalid cast ID')
 return key
}
export function decodeHead(name:string,bytes:ArrayBuffer){
 const key=id(name),view=new DataView(bytes)
 if(bytes.byteLength<12||view.getUint32(0,false)!==0x56434831)throw Error('Invalid VCH1 head '+key)
 const n=view.getUint32(4,true),count=view.getUint32(8,true),rgb=12+n*12+count*2,end=rgb+3*n
 if(n<3||n>65536||count<3||count%3||!(bytes.byteLength===end||bytes.byteLength===end+n*12))throw Error('Invalid head dimensions '+key)
 const index=new Uint16Array(bytes,12+12*n,count),pos=new Float32Array(bytes,12,3*n)
 if(index.some(v=>v>=n)||!pos.every(Number.isFinite))throw Error('Corrupt head data '+key)
 const geometry=new T.BufferGeometry()
 geometry.setIndex(new T.BufferAttribute(index,1))
 geometry.setAttribute('position',new T.BufferAttribute(pos,3))
 geometry.setAttribute('color',new T.BufferAttribute(Float32Array.from(new Uint8Array(bytes,rgb,n*3),c=>linear[c]),3))
 geometry.computeVertexNormals()
 geometry.computeBoundingSphere()
 if(bytes.byteLength>end){
  geometry.morphTargetsRelative=true
  // Odd vertex counts leave the first signed delta unaligned.
  geometry.morphAttributes.position=['blink','call'].map((shape,i)=>{
   const arr=new Float32Array(3*n),offset=end+i*6*n
   for(let j=0;j<arr.length;j++)arr[j]=view.getInt16(offset+2*j,true)*.0001
   const morph=new T.BufferAttribute(arr,3)
   morph.name=shape
   return morph
  })
 }
 prepareHair(key,geometry)
 assets.set(key,geometry)
 return geometry
}
// VCT1 sidecars retain rest-space coordinates through blink, jaw and hair motion.
// Four weighted projections share a single sRGB atlas. The original pigment
// fills occluded regions and is also used on devices without the sidecar.
const sources=new WeakMap<T.BufferGeometry,Blob>()
const decoding=new WeakMap<T.BufferGeometry,Promise<void>>()
const maps=new WeakMap<T.BufferGeometry,T.Texture>()
async function fetchPacked(url:string){
 const res=await fetch(url)
 if(!res.ok)throw Error('Missing '+url)
 const bytes=await res.arrayBuffer()
 if(bytes.byteLength>=2&&new DataView(bytes).getUint16(0)===0x1f8b){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
 }
 return bytes
}
function details(g:T.BufferGeometry,bytes:ArrayBuffer){
 const n=g.getAttribute('position').count,header=new DataView(bytes)
 if(bytes.byteLength<=8+12*n||header.getUint32(0,false)!==0x56435431||header.getUint32(4,true)!==n)throw Error('Incompatible VCT1 face')
 const blob=new Blob([new Uint8Array(bytes,8+12*n)],{type:'image/webp'})
 sources.set(g,blob)
 g.setAttribute('castUV',new T.Uint16BufferAttribute(new Uint16Array(bytes,8,4*n),4,true))
 g.setAttribute('castMix',new T.Uint8BufferAttribute(new Uint8Array(bytes,8+8*n,4*n),4,true))
}
// Only a mounted actor needs a decoded bitmap. Keep the compressed WebP
// for quick remounts and share an in-flight decode between duplicates.
function hydrate(g:T.BufferGeometry,blob:Blob){
 const loading=decoding.get(g)
 if(loading)return loading
 const work=createImageBitmap(blob,{colorSpaceConversion:'none'}).then(img=>{
  if(!users.get(g)){img.close();return}
  const atlas=new T.Texture(img)
  atlas.flipY=false
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  atlas.needsUpdate=true
  maps.set(g,atlas)
 }).catch(e=>console.warn('Using original cast pigment',e)).finally(()=>decoding.delete(g))
 decoding.set(g,work)
 return work
}
function surface(g:T.BufferGeometry,paint:T.MeshStandardNodeMaterial){
 const atlas=maps.get(g)
 if(atlas){
  paint.vertexColors=false
  const uv=attribute('castUV','vec4'),w=attribute('castMix','vec4')
  const pigment=attribute('color','vec3')
  const front=texture(atlas,vec2(uv.x,uv.w).mul(.5)).rgb.mul(w.x)
  const left=texture(atlas,vec2(uv.y.add(1),uv.w).mul(.5)).rgb.mul(w.y)
  const back=texture(atlas,vec2(uv.z,uv.w.add(1)).mul(.5)).rgb.mul(w.z)
  const right=texture(atlas,vec2(uv.y.add(1),uv.w.add(1)).mul(.5)).rgb.mul(w.w)
  const total=w.x.add(w.y).add(w.z).add(w.w)
  paint.colorNode=front.add(left).add(back).add(right).mul(1.06).add(pigment.mul(total.oneMinus().max(0)))
 }
 return paint
}
function load(name:string){
 const key=id(name),cached=assets.get(key)
 const loading=pending.get(key)
 if(loading)return loading
 if(cached)return Promise.resolve(cached)
 const base=import.meta.env.BASE_URL+'cast26/'+key
 const promise=Promise.all([fetchPacked(base+'.bin'),fetchPacked(base+'.vct').catch(()=>null)]).then(async([head,sidecar])=>{
  const g=decodeHead(key,head)
  if(sidecar)try{details(g,sidecar)}catch(e){console.warn('Using original cast pigment',key,e)}
  return g
 }).finally(()=>pending.delete(key))
 pending.set(key,promise)
 return promise
}
export async function preloadHeads(names:readonly string[]){
 // Bound parallel inflation on mobile. The twelve passengers are requested
 // one ahead as the shift progresses, not all on the first frame.
 for(let i=0;i<names.length;i+=3)await Promise.all(names.slice(i,i+3).map(load))
}
export function attachHead(name:string,parent:T.Object3D){
 const key=id(name)
 let mesh:T.Mesh<T.BufferGeometry,T.MeshStandardNodeMaterial>|undefined
 let releaseHair=()=>{}
 let disposed=false,blink=0,call=0
 function expression(lid:number,mouth:number){
  blink=T.MathUtils.clamp(lid,0,1);call=T.MathUtils.clamp(mouth,0,1)
  const weights=mesh?.morphTargetInfluences
  if(weights){weights[0]=blink;weights[1]=call}
 }
 function mount(g:T.BufferGeometry){
  if(disposed)return
  users.set(g,(users.get(g)??0)+1)
  const paint=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.73,metalness:0,side:T.DoubleSide})
  paint.name='Tidebreak streetwear'
  surface(g,paint)
  mesh=new T.Mesh(g,paint)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name='Cast / '+key
  releaseHair=attachHair(mesh)
  parent.add(mesh)
  expression(blink,call)
  const blob=sources.get(g)
  if(blob&&!maps.has(g)&&typeof createImageBitmap==='function')return hydrate(g,blob).then(()=>{
   if(!disposed&&maps.has(g)){surface(g,paint);paint.needsUpdate=true}
  })
 }
 const cached=pending.has(key)?undefined:assets.get(key)
 const ready=cached?Promise.resolve(mount(cached)):typeof window==='undefined'?Promise.resolve():load(key).then(mount)
 // Preserve the promise rejection for awaited callers and avoid losing
 // network errors on models constructed synchronously by the renderer.
 void ready.catch(e=>console.error(e))
 return {ready,expression,get loaded(){return !!mesh},dispose(){
  disposed=true
  if(!mesh)return
  releaseHair();mesh.removeFromParent();mesh.material.dispose()
  const g=mesh.geometry,remaining=(users.get(g)??1)-1
  users.set(g,remaining)
  if(!remaining){
   g.dispose()
   const atlas=maps.get(g)
   if(atlas){atlas.dispose();(atlas.image as ImageBitmap).close();maps.delete(g)}
  }
  mesh=undefined
 }}
}
