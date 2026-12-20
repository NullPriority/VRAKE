import {apron} from './outfits/equipment'
export {bag} from './outfits/equipment'
import type {Group} from 'three/webgpu'
import type {PassengerRig} from './index'
import {type Builder} from './builder'
import {brass} from './style'
import {Form,hide,soft} from './outfits/pattern'
import {chef,courier,mechanic,student} from './outfits/uniforms'

export function clothes(b:Builder,i:number,rig:PassengerRig,bind:(node:Group)=>void){
 bind(rig.hips)
 if(i===0){
  b.finish(.5,.06,.08)
  b.oval(hide,[[.052,.172,.117],[.055,.177,.121],[.071,.178,.122],[.096,.168,.115],[.099,.164,.112]],24,.85)
  b.finish(.32,.62,.15)
  b.tube(0xe0b68d,[[-.027,.054,-.124],[.027,.054,-.124],[.027,.095,-.124],[-.027,.095,-.124],[-.027,.054,-.124]],.004,5)
  b.tube(brass,[[0,.077,-.125],[.032,.077,-.125]],.003,4)
  for(const a of [-2.55,-1.64,-.74,.74,1.64,2.55]){
   b.finish(.68)
   b.grid(0xcc4815,3,6,(u,v)=>{
    const phi=a+(u-.5)*.144,bulge=Math.sin(v*Math.PI)*.008
    return [Math.sign(phi)*Math.abs(Math.sin(phi))**.85*(.18+bulge-.014*v),.042+.071*v,
      -Math.sign(Math.cos(phi))*Math.abs(Math.cos(phi))**.85*(.123+bulge-.009*v)]
   })
  }
 }
 if(i===2)apron(b,rig)
 bind(rig.spine)
 const start=b.pos.length/3
 const form=new Form(b,i)
 const armhole=form.shell()
 ;[mechanic,courier,chef,student][i](form)
 // Pin the shirt tails and placket to the trouser waist. Distribute the
 // twist over the lower back so it does not cut through a rigid waistband.
 for(let v=start;v<b.pos.length/3;v++){
  const amount=soft((.139-(b.pos[3*v+1]-b.offset[1]))/.138)
  if(!amount)continue
  b.joints[4*v+1]=rig.hips.userData.joint
  b.weights[4*v+1]=amount*amount*(3-2*amount)
  b.weights[4*v]=1-b.weights[4*v+1]
 }
 b.finish()
 return armhole
}
