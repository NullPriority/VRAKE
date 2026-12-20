import * as T from 'three/webgpu'
import type {Track} from '../contracts'
import {Pack,local,steel,asphalt,iron,navy,offwhite,lemon,type Frame} from './mesh'

/** Low cast medians carry amber edge lights and retroreflective sleeves.
 * The shank runs along local z, turned a quarter turn for lateral islands. */
export function refuges(root:T.Group,t:Track){
 const b=new Pack(),reflect=new Pack()
 const ids:string[]=[]
 for(const s of t.solids){
  if(s.family!=='island')continue
  ids.push(s.id)
  const obb=local(s),wide=s.size.x>s.size.z
  const f:Frame=wide?(x,y,z)=>obb(z,y,-x):obb
  const h=s.size.y*.5,w=Math.min(s.size.x,s.size.z)*.5,d=Math.max(s.size.x,s.size.z)*.5
  const bevel=.14
  const rows:[[number,number],...[number,number][]]=[
   [-h,0],[-.157,0],[-.124,.026],[h-.188,.121],[h-.116,.106],[h-.061,.103],[h,bevel]
  ]
  // Eight planar facets, split across the face at the armoured cap.
  for(const k of [-1,1]){
   const long=(u:number,j:number)=>{
    const [y,a]=rows[j]
    return f(k*(w-a),y,k*(2*u-1)*(d-a-.167))
   }
   const end=(u:number,j:number)=>{
    const [y,a]=rows[j]
    return f(k*(2*u-1)*(w-a-.167),y,k*(d-a))
   }
   for(const patch of [long,end]){
    for(const [j,finish] of [navy,iron,0xb1a495,asphalt,steel,iron].entries()){
     b.rubber.patch(1,1,(u,v)=>patch(u,j+v),finish)
    }
   }
   const n=Math.ceil(d/1.37)
   for(let i=0;i<n;i++){
    const z=(i+.5)*2*(d-.5)/n-d+.5
    const axis=(v:number)=>w-.026-.095*v+.003
    for(const shift of [-.17,0,.17])b.rubber.patch(1,1,(u,v)=>{
     const y=-.124+(h-.064)*v
     return f(k*axis(v),y,z+k*(shift+.165*v+.122*(u-.5)))
    },shift?offwhite:iron)
    b.metal.beam(f(k*(w-.133),h-.061,z-.392),f(k*(w-.133),h-.061,z+.392),.041,asphalt)
    reflect.rubber.patch(1,1,(u,v)=>f(k*(w-.101),h-.11+v*.041,z+(u-.5)*.583),0xffc962)
   }
   for(const sign of [-1,1]){
    b.rubber.patch(1,6,(u,v)=>{
     const [y,a]=rows[Math.round(6*v)]
     return f(k*(w-a-.167*u),y,sign*(d-a-.167*(1-u)))
    },0xa79c92)
    b.rubber.patch(1,1,(u,v)=>f(k*(w-bevel-.167+.167*u),h,sign*(d-bevel-.167+.167*(1-u)*v)),iron)
   }
   b.rubber.patch(1,1,(u,v)=>f((u*2-1)*(w-bevel-.167),h,k*(d-bevel-.167+.167*v)),iron)
   const span=w-.315
   for(let i=-2;i<=2;i++)b.rubber.patch(1,1,(u,v)=>{
    const y=-.115+(h-.086)*v
    const x=span*.338*(i+.597*(u-.5)+.44*v)
    return f(k*x,y,k*(d-.026-.094*v+.004))
   },i%2?asphalt:0xffbb39)
   // Twin recessed housings fit within the width, with a shallow raised lens.
   const z=k*(d-.49)
   b.lathe(f,0,h,z,12,[[.204,-.015],[.183,.036],[.16,.046],[.156,.064]],asphalt)
   reflect.lathe(f,0,h,z,12,[[.147,.056],[.144,.125],[.109,.151],[0,.155]],lemon)
  }
  b.rubber.patch(1,1,(u,v)=>f((u*2-1)*(w-bevel),h,(v*2-1)*(d-bevel-.167)),0x4b565a)
  for(const k of [-1,1]){
   b.metal.beam(f(k*(w-.223),h-.013,-d+.386),f(k*(w-.223),h-.013,d-.386),.055,steel)
  }
  const slices=Math.ceil(d/1.21)
  for(let i=1;i<slices;i++){
   const z=(i/slices*2-1)*(d-.45)
   b.metal.beam(f(-w+.18,h+.002,z),f(w-.18,h+.002,z),.025,asphalt)
  }
 }
 if(!ids.length)return
 const shell=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.74,metalness:.11,vertexColors:true})
 b.rubber.append(root,shell,'Lowerworks · cast refuges')
 root.add(b.metal.mesh('Lowerworks · aluminium rub strips',shell))
 reflect.rubber.append(root,new T.MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide}),'Lowerworks · median markers',false)
 root.userData.islands=ids
}
