import * as T from 'three/webgpu'
import { Builder,type P } from './builder'
import { portrait } from './portrait'
import { clothes, bag } from './tailor'
import { limbs,neckShape } from './anatomy'
import { fabric } from './fabric'
import { build } from './style'

export interface Side {
 thigh:T.Group
 shin:T.Group
 foot:T.Group
 arm:T.Group
 forearm:T.Group
 hand:T.Group
}
export interface PassengerRig{
 rider:number
 root:T.Group
 hips:T.Group
 spine:T.Group
 neck:T.Group
 head:T.Group
 left:Side
 right:Side
 gear:T.Group
 grip?:(side:-1|1,amount:number)=>void
 expression:(blink:number,call:number)=>void
 dispose():void
}

export function createPassenger(index:number):PassengerRig{
 const who=Math.abs(Math.trunc(index))%4
 const body=build[who]
 const root=new T.Group(),boneList:T.Bone[]=[]
 root.name='passenger-'+['Nori','Kei','Mina','Sato'][who]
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
 const bind=(n:T.Group)=>model.joint(n.userData.joint,n.getWorldPosition(new T.Vector3()).toArray() as P)
 const material=fabric()
 const skeleton=new T.Skeleton(boneList)
 const expression=(blink:number,call:number)=>{
  mesh.morphTargetInfluences![2]=T.MathUtils.clamp(blink,0,1)
  mesh.morphTargetInfluences![3]=T.MathUtils.clamp(call,0,1)
 }
 const rig={rider:who,root,hips,spine,neck,head,left,right,gear,dispose,expression}
 bind(head)
 const {blink,call}=portrait(model,who)
 model.finish()
 neckShape(model,who,rig,bind)
 model.finish()
 const armhole=clothes(model,who,rig,bind)
 model.finish()
 const l=limbs(model,who,left,-1,bind,armhole(-1))
 model.finish()
 const r=limbs(model,who,right,1,bind,armhole(1))
 const geometry=model.geom()
 geometry.morphTargetsRelative=true
 geometry.morphAttributes.position=[l,r,blink,call].map(({delta,start})=>{
  const target=new Float32Array(model.pos.length)
  target.set(delta,start)
  return new T.BufferAttribute(target,3)
 })
 const mesh=new T.SkinnedMesh(geometry,material)
 root.add(mesh)
 mesh.name='Tailored figure'
 mesh.bind(skeleton)
 mesh.castShadow=mesh.receiveShadow=true
 // The bind-pose bounds do not cover a thigh lifted into the cabin.
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.86,0),2.35)
 const prop=new Builder()
 bag(prop,who)
 const accessory=new T.Mesh(prop.geom(false),material)
 accessory.name='Passenger equipment'
 accessory.castShadow=accessory.receiveShadow=true
 gear.add(accessory)
 function dispose(){
  root.removeFromParent();mesh.geometry.dispose();accessory.geometry.dispose()
  skeleton.dispose();material.map?.dispose();material.dispose()
 }
 return {...rig,grip(side,amount){mesh.morphTargetInfluences![side<0?0:1]=T.MathUtils.clamp(amount,0,1)}}
}
