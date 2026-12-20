/** Compile the approved Mara GLB to one seated skinned mesh and a sampled local gesture.
 * node tools/pack-mara.mjs path/to/Mara.glb path/to/meshoptimizer/index.js
 * Offline tool only. The originals stay in the character lab. */
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file=process.argv[2],src=readFileSync(file)
const {MeshoptSimplifier:S}=await import(pathToFileURL(process.argv[3]))
await S.ready
const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(src).buffer,'')
const mixer=new T.AnimationMixer(scene)
const action=mixer.clipAction(animations[0])
action.play();action.clampWhenFinished=true;action.setLoop(T.LoopOnce,1)
mixer.setTime(0);scene.updateMatrixWorld(true)
const objects=[]
scene.traverse(o=>{if(o.isSkinnedMesh)objects.push(o)})
const bones=objects[0].skeleton.bones
const names=bones.map(b=>b.name)
const shapes=['Brow.L','Brow.R','Look','Smirk.L','Blink.L','Blink.R']
const rest=bones.map(b=>b.matrixWorld.clone().invert())
const pose=bones.map((b,i)=>b.matrixWorld.clone().multiply(objects[0].skeleton.boneInverses[i]))
const pos=[],normal=[],color=[],joint=[],weight=[],tri=[],morph=[],keys=[]
const stats={},vec=new T.Vector3(),tmp=new T.Vector3(),c=new T.Color(),nm=new T.Matrix3()
let original=0
for(const o of objects){
 const g=o.geometry,a=g.attributes
 assert.deepEqual(o.skeleton.bones.map(b=>b.name),names)
 original+=g.index.count/3
 const data=a.position.array,indices=g.index.array
 const head=o.name.includes('ComfyUI')
 const small=o.morphTargetDictionary&&!head
 const hands=/Hand|Nail|Forearm/.test(o.name)
 const outfit=/Flight_jacket|yoke|facing|V_inset|flash|piping|welt|Collar|Cord|sleeve|Jersey/.test(o.name)
 // Crop under the dashboard. Keep a continuous torso under the seat bolsters.
 let keep=[]
 for(let j=0;j<indices.length;j+=3){
  const i=indices[j]
  if(!head&&!small&&[i,indices[j+1],indices[j+2]].some(n=>o.getVertexPosition(n,tmp).y<.54))continue
  keep.push(i,indices[j+1],indices[j+2])
 }
 if(!keep.length)continue
 const limit=head?10300:Math.max(10,Math.floor(keep.length/3*(small?.32:hands?.18:outfit?.16:.060)))
 let faces=new Uint32Array(keep)
 if(head){
  const attr=new Float32Array(a.position.count*6)
  for(let i=0;i<a.position.count;i++){
   const j=6*i
   tmp.fromBufferAttribute(a.normal,i).toArray(attr,j)
   tmp.fromBufferAttribute(a.color,i).toArray(attr,j+3)
  }
  ;[faces]=S.simplifyWithAttributes(faces,data,3,attr,6,[.014,.014,.014,.026,.026,.026],null,3*limit,.2,['Permissive','RegularizeLight'])
 }else if(faces.length>limit*3){
  ;[faces]=S.simplify(faces,data,3,3*limit,small?.025:.08,['Permissive'])
 }
 const part=head?'head':small?'facial':hands?'hands':outfit?'outfit':'trim'
 stats[part]=(stats[part]||0)+faces.length/3
 const remap=new Map()
 for(const i of faces){
  if(remap.has(i)){tri.push(remap.get(i));continue}
  const k=pos.length/3
  remap.set(i,k);tri.push(k)
  o.getVertexPosition(i,vec)
  pos.push(...vec.toArray().map(x=>Math.round(x*20000)))
  c.copy(o.material.color)
  if(a.color)c.multiply(new T.Color().fromBufferAttribute(a.color,i))
  c.convertLinearToSRGB()
  color.push(...c.toArray().map(x=>Math.min(255,Math.max(0,Math.round(x*255)))))
  const blend=new T.Matrix4().multiplyScalar(0)
  const ws=[]
  for(let j=0;j<4;j++){
   const id=a.skinIndex.getComponent(i,j),w=a.skinWeight.getComponent(i,j)
   for(let n=0;n<16;n++)blend.elements[n]+=pose[id].elements[n]*w
   joint.push(id);ws.push(Math.round(w*255))
  }
  ws[ws.indexOf(Math.max(...ws))]+=255-ws.reduce((x,y)=>x+y,0)
  weight.push(...ws)
  nm.setFromMatrix4(blend)
  tmp.fromBufferAttribute(a.normal,i).applyMatrix3(nm).normalize()
  normal.push(...tmp.toArray().map(x=>Math.round(x*127)))
  for(const [name,j] of Object.entries(o.morphTargetDictionary??{})){
   const key=shapes.indexOf(name)
   assert.ok(key>=0)
   tmp.fromBufferAttribute(g.morphAttributes.position[j],i).applyMatrix3(nm)
   const d=tmp.toArray().map(x=>Math.round(x*100000))
   if(d.some(n=>n!==0))morph.push(k,key,...d)
  }
 }
}
const q=new T.Quaternion(),scale=new T.Vector3(),m=new T.Matrix4()
const channels=shapes.map(k=>{
 const mesh=objects.find(o=>k in (o.morphTargetDictionary??{}))
 assert.ok(mesh,'Missing facial control '+k)
 return ()=>mesh.morphTargetInfluences[mesh.morphTargetDictionary[k]]
})
for(let i=0;i<=90;i++){
 mixer.setTime(i/30);scene.updateMatrixWorld(true)
 for(const [j,b] of bones.entries()){
  m.multiplyMatrices(b.matrixWorld,rest[j]).decompose(vec,q,scale)
  assert.ok(Math.abs(scale.x-1)<.001)
  if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w)
  keys.push(...vec.toArray().map(x=>Math.round(x*10000)),...q.toArray().map(x=>Math.round(x*32767)))
 }
 keys.push(...channels.map(value=>Math.round(value()*32767)))
}
assert.ok(pos.length/3<32768&&pos.every(x=>Math.abs(x)<32768)&&keys.every(x=>Math.abs(x)<32768))
const header={names,shapes,verts:pos.length/3,indices:tri.length,deltas:morph.length,frames:91,source:createHash('sha256').update(src).digest('hex')}
const json=Buffer.from(JSON.stringify(header))
const payload=Buffer.concat([Buffer.from([json.length&255,json.length>>8]),json,...[new Int16Array(pos),new Int8Array(normal),new Uint8Array(color),new Uint8Array(joint),new Uint8Array(weight),new Uint16Array(tri),new Int16Array(morph),new Int16Array(keys)].map(a=>Buffer.from(a.buffer))])
const zipped=gzipSync(payload,{level:9})
console.log({stats,original,triangles:tri.length/3,vertices:header.verts,bytes:zipped.length,decoded:payload.length,deltas:morph.length/5,sha:header.source})
writeFileSync('public/drivers/mara.bin',zipped)
