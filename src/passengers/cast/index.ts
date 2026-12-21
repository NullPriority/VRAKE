import * as T from 'three/webgpu'
import {Builder,type P} from '../model/builder'
import {fabric} from '../model/fabric'
import type {PassengerRig,Side} from '../model'
import {identity} from './identity'
import {attachHead} from './head'
import {wardrobe} from './wardrobe'

export function createCast(index:number):PassengerRig{
 const who=Math.abs(Math.trunc(index))%12
 const d=identity(who)
 const body={shoulder:d.shoulder,pelvis:d.femme?.094:.098,head:d.femme?-.006:.009}
 const root=new T.Group(),boneList:T.Bone[]=[]
 root.name='passenger-'+d.name
 const model=new Builder()
 const joint=(parent:T.Group,name:string,p:P)=>{
  const node=new T.Group(),bone=new T.Bone()
  node.position.set(...p);node.name=name;bone.name=name+'.skin'
  node.userData.joint=boneList.length
  boneList.push(bone);node.add(bone);parent.add(node)
  return node
 }
 const hips=joint(root,'hips',[0,.868,0]),spine=joint(hips,'spine',[0,.093,0])
 const neck=joint(spine,'neck',[0,.439,0]),head=joint(neck,'head',[0,.073+body.head,0])
 const side=(k:number):Side=>{
  const tag=k<0?'left.':'right.'
  const thigh=joint(hips,tag+'thigh',[k*body.pelvis,0,0])
  const shin=joint(thigh,tag+'shin',[0,-.418,0]),foot=joint(shin,tag+'foot',[0,-.397,0])
  const arm=joint(spine,tag+'arm',[k*body.shoulder,.398,0])
  const forearm=joint(arm,tag+'forearm',[0,-.308,0]),hand=joint(forearm,tag+'hand',[0,-.255,0])
  return {thigh,shin,foot,arm,forearm,hand}
 }
 const left=side(-1),right=side(1)
 const gear=new T.Group()
 gear.name='Hand luggage';spine.add(gear)
 root.updateMatrixWorld(true)
 // VCH1 skulls put the chin approximately 32 mm above the base.
 // Keep the existing neck pivot so door clearance and the reach solve
 // remain unchanged while the jaw overlaps the top of the neck shaft.
 const mount=new T.Group()
 // Match the collar to the measured chin height for each reconstruction.
 mount.position.set(0,-[.036,.048,.041,.048,.041,.046,.041,.047,.038,.034,.039,.053][who],-.008)
 head.add(mount)
 const face=attachHead(d.name,mount)
 const material=fabric()
 const skeleton=new T.Skeleton(boneList)
 const expression=face.expression
 const rig={rider:who,root,hips,spine,neck,head,left,right,gear,dispose,expression}
 const hands=wardrobe(model,d,rig)
 const geometry=model.geom()
 geometry.morphTargetsRelative=true
 const morph=[0,1].map(()=>new Float32Array(model.pos.length))
 for(const [i,h] of hands.entries()){
  const hand=(i?right:left).hand.getWorldPosition(new T.Vector3())
  for(let j=h.start;j<h.end;j+=3){
   const amount=Math.max(0,hand.y-model.pos[j+1]-.082)
   morph[i][j]=-.57*h.k*amount
   morph[i][j+1]=.62*amount
  }
 }
 geometry.morphAttributes.position=morph.map(a=>new T.BufferAttribute(a,3))
 const mesh=new T.SkinnedMesh(geometry,material)
 root.add(mesh)
 mesh.name='Tailored figure'
 mesh.bind(skeleton)
 mesh.castShadow=mesh.receiveShadow=true
 // The bind-pose bounds do not cover a thigh lifted into the cabin.
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.86,0),2.35)
 const prop=new Builder()
 prop.oval(d.ink,[[.024,.135,.052,.148],[.03,.14,.064,.148],[.283,.142,.067,.148],[.326,.117,.055,.148],[.328,.001,.001,.148]],14,.63)
 prop.oval(d.trim,[[.176,.143,.067,.149],[.201,.143,.069,.149]],14,.63)
 const accessory=new T.Mesh(prop.geom(false),material)
 accessory.name='Passenger equipment'
 accessory.castShadow=accessory.receiveShadow=true
 gear.add(accessory)
 if(!face.loaded&&typeof window!=='undefined'){
  mesh.visible=accessory.visible=false
  void face.ready.then(()=>{mesh.visible=accessory.visible=face.loaded},()=>{})
 }
 function dispose(){
  face.dispose()
  root.removeFromParent();mesh.geometry.dispose();accessory.geometry.dispose()
  skeleton.dispose();material.map?.dispose();material.dispose()
 }
 return {...rig,grip(side,amount){mesh.morphTargetInfluences![side<0?0:1]=T.MathUtils.clamp(amount,0,1)}}
}
