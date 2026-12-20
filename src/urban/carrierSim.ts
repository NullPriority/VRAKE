import R from '@dimforge/rapier3d-deterministic-compat'
import type {Track,V,Solid} from '../contracts'
import {bed,carrierStage,chassis} from './carrier'
import {profile} from '../sim/profile'
import {identity} from '../sim/math'

/** A moving road body so tire slip, launch and hard side contact use
 * the same suspension and damage paths as any other piece of road. */
export function mountCarrier(track:Track,world:R.World,solids:Map<number,Solid>,local:(p:V)=>V,groups:number){
 const seed=track.seed??42
 let sample=carrierStage(track.solids,seed,track.theme)
 if(!sample)return
 let pose=sample(0),origin=0
 const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
 const reset=()=>{
  body.setTranslation(local(pose.p),true)
  body.setRotation(pose.q,true)
  body.setNextKinematicTranslation(local(pose.p))
  body.setNextKinematicRotation(pose.q)
 }
 reset()
 for(const [i,o] of [...bed,...chassis].entries()){
  const {size,p}=o
  const q=bed[i]?.q??identity
  const shape=R.ColliderDesc.cuboid(size.x/2,size.y/2,size.z/2)
   .setCollisionGroups(groups).setTranslation(p.x,p.y,p.z).setRotation(q).setFriction(.34)
  const c=world.createCollider(shape,body)
  solids.set(c.handle,{id:'hauler/'+i,family:'carrier',kind:i<bed.length?'road':'wall',surface:'asphalt',p,q,size})
 }
 return {
  pose(){return pose},
  stream(add:Solid[],tick:number){
   const next=carrierStage(add,seed,track.theme)
   if(!next)return
   sample=next;origin=tick;pose=next(0);reset()
  },
  move(tick:number,substep:number){
   pose=sample!(tick-origin+(substep+1)/profile.substeps)
   body.setNextKinematicTranslation(local(pose.p))
   body.setNextKinematicRotation(pose.q)
  }
 }
}
