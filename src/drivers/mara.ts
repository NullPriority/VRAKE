import {attachHair,prepareHair} from '../passengers/cast/hairMotion'
import * as T from 'three/webgpu'
import type {Service} from '../contracts'
import type {DriverPose} from './index'
import {HZ} from '../contracts'

type Header={names:string[];shapes:string[];verts:number;indices:number;deltas:number;frames:number;source:string}
type Kit={header:Header;geometry:T.BufferGeometry;keys:Int16Array}
let kit:Kit|undefined

/** One packed draw. The seated car hides the legs and shoes. All joints and
 * six facial controls remain separate, including the two finger curls. */
export function decodeMara(data:ArrayBuffer){
 const r=new DataView(data),length=r.getUint16(0,true)
 const header=JSON.parse(new TextDecoder().decode(new Uint8Array(data,2,length))) as Header
 const {verts,indices,deltas,frames,names,shapes}=header
 let cursor=2+length
 function take(n:number){const start=cursor;cursor+=n;return data.slice(start,cursor)}
 const geometry=new T.BufferGeometry()
 const pos=new Int16Array(take(verts*6)),normal=new Int8Array(take(verts*3)),rgb=new Uint8Array(take(verts*3))
 const skin=new Uint8Array(take(verts*4)),weights=new Uint8Array(take(verts*4))
 const index=new Uint16Array(take(indices*2)),delta=new Int16Array(take(deltas*2))
 const keys=new Int16Array(take(frames*(names.length*7+shapes.length)*2))
 if(cursor!==data.byteLength||names.length!==58||shapes.length!==6)throw Error('Invalid driver kit')
 const linear=new Float32Array(256)
 for(let i=0;i<256;i++)linear[i]=new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r
 geometry.setIndex(new T.Uint16BufferAttribute(index,1))
 geometry.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(pos,n=>n/20000),3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(Float32Array.from(normal,n=>n/127),3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(Float32Array.from(rgb,n=>linear[n]),3))
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4))
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(Float32Array.from(weights,n=>n/255),4))
 geometry.morphTargetsRelative=true
 const targets=shapes.map(name=>{
  const a=new T.BufferAttribute(new Float32Array(verts*3),3)
  a.name=name
  return a
 })
 for(let i=0;i<deltas;i+=5)targets[delta[i+1]].setXYZ(delta[i],delta[i+2]*.00001,delta[i+3]*.00001,delta[i+4]*.00001)
 geometry.morphAttributes.position=targets
 prepareHair('mara',geometry,names.indexOf('head'))
 kit={header,geometry,keys}
 return header
}
export async function preloadMara(){
 if(kit)return
 const res=await fetch(import.meta.env.BASE_URL+'drivers/mara.bin')
 if(!res.ok||!res.body)throw Error('Mara kit unavailable')
 decodeMara(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

const clamp=T.MathUtils.clamp
const pulse=(x:number)=>Math.max(0,1-Math.abs(x))

export function createMara(){
 if(!kit)throw Error('Driver kit not loaded')
 const {geometry,header:{names,shapes,frames},keys}=kit
 const root=new T.Group()
 root.name='Driver · Mara'
 const mat=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide,roughness:.7})
 const mesh=new T.SkinnedMesh(geometry,mat)
 mesh.name='Mara · 17'
 const bones=names.map(name=>{const b=new T.Bone();b.name=name;root.add(b);return b})
 const mirror=names.map((name,i)=>/[LR]$/.test(name)?names.indexOf(name.slice(0,-1)+(name.endsWith('R')?'L':'R')):i)
 const skeleton=new T.Skeleton(bones)
 mesh.bind(skeleton,new T.Matrix4())
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.96,.11),.82)
 root.add(mesh)
 root.rotation.y=Math.PI
 root.scale.set(.835,.85,.85)
 root.position.set(-.34,.132,-.045)
 const headBone=bones[names.indexOf('head')]
 const head=new T.Group();head.name='Mara focus';head.position.set(0,1.25,.045);headBone.add(head)
 for(const s of [1,-1]){
  const grip=new T.Group()
  grip.name=(s<0?'left':'right')+' wrist';grip.position.set(-s*.195,.98,.366)
  bones[names.indexOf(s>0?'handR':'handL')].add(grip)
 }
 const releaseHair=attachHair(mesh,head)
 const stride=7*names.length+shapes.length
 const q=new T.Quaternion(),aim=new T.Quaternion(),euler=new T.Euler(),pivot=new T.Vector3(),offset=new T.Vector3()
 const reaches=names.map(n=>/^(hand|index|middle|ring|little|thumb|twist|forearm)/.test(n)&&n.endsWith('R'))
 const turns=shapes.indexOf('Look'),lidL=shapes.indexOf('Blink.L'),lidR=shapes.indexOf('Blink.R')
 const arms=names.map(n=>/^(hand|index|middle|ring|little|thumb)/.test(n)?1:/^twist/.test(n)?.72:n.startsWith('forearm')?.43:0)
 const upper=names.map(n=>n==='head'||n==='neck'?1:n==='chest'?.62:n.startsWith('clavicle')?.55:n.startsWith('upper_arm')?.29:0)
 const smirk=shapes.indexOf('Smirk.L'),brow=shapes.indexOf('Brow.L')
 const axle=new T.Vector3(0,0,1)
 let last:DriverPose|undefined,since=0,previous=0,rack=0,lean=0,voice=0,eyes=0
 function update(seconds:number,pose:DriverPose,steer=0,service?:Service,speech=0,yaw=0){
  const dt=clamp(seconds-previous,0,.08);previous=seconds
  const smooth=(value:number,target:number,speed:number)=>T.MathUtils.damp(value,target,speed,dt)
  voice=smooth(voice,speech,speech>voice?22:11)
  if(last!==pose){since=seconds;last=pose}
  const boarding=service?.phase==='boarding',left=boarding&&service.side===-1
  const t=boarding?service.elapsed/HZ:0
  rack=smooth(rack,boarding?0:clamp(steer*2.1,-.81,.81),15)
  lean=smooth(lean,boarding?0:clamp(yaw*.048,-.049,.049),7.4)
  eyes=smooth(eyes,boarding?0:clamp(-steer*1.94,-.65,.65),18)
  const f=clamp(t*51,0,frames-1),a=Math.floor(f),b=Math.min(a+1,frames-1),u=f-a
  const frame=a*stride,next=b*stride
  function value(i:number){return keys[frame+i]*(1-u)+keys[next+i]*u}
  for(let k=0;k<bones.length;k++){
   const i=(left?mirror[k]:k)*7
   const bone=bones[k],s=left?-1:1
   bone.position.set(value(i)*s/10000,value(i+1)/10000,value(i+2)/10000)
   // Clear the wider in-game steering rim on the gesture's high beat.
   if(reaches[left?mirror[k]:k])bone.position.y+=.032*T.MathUtils.smoothstep(f,14,32)*(1-T.MathUtils.smoothstep(f,57,75))
   bone.quaternion.set(keys[frame+i+3],keys[frame+i+4]*s,keys[frame+i+5]*s,keys[frame+i+6]).normalize()
   q.set(keys[next+i+3],keys[next+i+4]*s,keys[next+i+5]*s,keys[next+i+6]).normalize()
   bone.quaternion.slerp(q,u)
   // The packed transforms are in seat space, so rotating around the
   // rim centre also articulates all finger bones without changing grip.
   if(arms[k]&&Math.abs(rack)>.0001){
    aim.setFromAxisAngle(axle,rack*arms[k])
    pivot.set(0,.98,.366)
    offset.copy(pivot).applyQuaternion(aim)
    bone.position.applyQuaternion(aim).add(pivot).sub(offset)
    bone.quaternion.premultiply(aim)
   }
   if(upper[k]){
    bone.position.x+=lean*upper[k]
    bone.position.y+=.0042*Math.sin(3.1*seconds+.3)*upper[k]
    bone.position.z+=(boarding?.018*Math.sin(Math.min(1,t/1.73)*Math.PI):0)*upper[k]
   }
  }
  const morph=mesh.morphTargetInfluences!
  for(let k=0;k<shapes.length;k++)morph[k]=value(names.length*7+k)/32767
  const blink=boarding?0:pulse((seconds%3.47-2.44)*14)
  morph[lidL]=Math.max(blink,morph[lidL]);morph[lidR]=Math.max(blink,morph[lidR])
  if(left)morph[turns]*=-1
  if(!boarding)morph[turns]=clamp(morph[turns]+eyes,-1,1)
  morph[brow]=Math.max(morph[brow],voice*.82)
  morph[smirk]=Math.max(morph[smirk],voice*.95)
  const showcase=pose==='select'&&!boarding,hit=pose==='landing'?Math.exp(-7*(seconds-since)):0
  const turn=showcase?.48+.045*Math.sin(seconds*2.3):boarding?0:rack*.18-voice*.075
  aim.setFromEuler(euler.set((pose==='air'?-.12:pose==='victory'?-.11:hit*.19)+.012*Math.sin(seconds*3.7)+voice*.051,turn,showcase?.07:lean*.82+voice*.064))
  pivot.set(0,1.215,-.04)
  offset.copy(pivot).applyQuaternion(aim)
  headBone.position.applyQuaternion(aim).add(pivot).sub(offset)
  headBone.quaternion.premultiply(aim)
 }
 update(0,'idle')
 return {root,head,update,dispose(){releaseHair();root.removeFromParent();skeleton.dispose();mat.dispose()}}
}
