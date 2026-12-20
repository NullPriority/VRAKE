import {apron} from './outfits/equipment'
export {bag} from './outfits/equipment'
import type {Group} from 'three/webgpu'
import type {PassengerRig} from './index'
import {type Builder} from './builder'
import {palette,brass} from './style'
import {Form,hide} from './outfits/pattern'
import {chef,courier,mechanic,student} from './outfits/uniforms'

export function clothes(b:Builder,i:number,rig:PassengerRig,bind:(node:Group)=>void){
 const {pant}=palette[i]
 const w=[.174,.192,.205,.16][i],d=[.11,.132,.14,.114][i]
 bind(rig.hips)
 b.oval(pant,[[-.07,.061,.074],[-.034,w*.861,d*.891],[.012,w,d],[.052,w*.987,d*.99],[.099,w*.928,d*.89],[.123,w*.87,d*.805]],21,.86)
 if(i===0){
  b.finish(.5,.06,.08)
  b.oval(hide,[[.052,.172,.117],[.055,.177,.121],[.071,.178,.122],[.096,.168,.115],[.099,.164,.112]],24,.85)
  b.finish(.32,.62,.15)
  b.tube(0xe0b68d,[[-.027,.054,-.124],[.027,.054,-.124],[.027,.095,-.124],[-.027,.095,-.124],[-.027,.054,-.124]],.004,5)
  b.tube(brass,[[0,.077,-.125],[.032,.077,-.125]],.003,4)
 }
 if(i===2)apron(b,rig)
 bind(rig.spine)
 const form=new Form(b,i)
 form.shell()
 ;[mechanic,courier,chef,student][i](form)
 b.finish()
}
