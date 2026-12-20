import * as T from 'three/webgpu'
import {at,height,location,point,v,distance,type Streets} from '../world/streets'
import type {V} from '../contracts'
import {basis,District,type RNG} from './mesh'
import {grove,pagoda,villa} from './architecture'

// Alternate dense shop fronts and open overlooks. Certified against the nearest
// road in XZ, so a tight return can veto a placement on an adjacent street.
export function neighborhoods(t:Streets,root:T.Group,material:T.Material,r:RNG){
 const fare=t.mode==='fare'
 let d=new District()
 if(fare){
  // Keep the frontage inside the same four service blocks. Shop fronts
  // open outwards onto the established plaza and avenue edges.
  const half=Math.PI*.5
  for(const block of t.solids.filter(s=>s.id.startsWith('block/'))){
   const p=block.p
   for(const side of [-1,1]){
    villa(d,point(p,0,side*18.15,0,-2.9),side*half,r,10.6,10.75,2+r(),2)
    for(let j=-2;j<=2;j++){
     const base=point(p,0,j*9.61,side*11.3,-2.72-side*1.81)
     if(j===0)grove(d,point(base,0,0,-side*6.2,4.3),r,1.74)
     villa(d,base,side>0?0:Math.PI,r,9.43,10.86,2+Math.floor(r()*2),2)
    }
   }
  }
  for(let j=-16;j<=180;j+=12){
   villa(d,v(j,12,30),0,r,11.7,10.56,j%3?3:2,1)
   if(j%36===8)grove(d,v(j,4,-166.2),r,1.3)
  }
  for(let j=0;j<5;j++){
   const p=v(-30,height(-j*35),-j*35)
   villa(d,p,half,r,13,11,2.35,2)
   grove(d,point(p,0,4.3,9),r,1.25)
  }
  for(const x of [0,164])for(const z of [-41,-101])grove(d,v(x+(x===0?-1:1)*23.45,height(z),z),r,1.4)
  pagoda(d,v(-50,10,-53),1.12,r,1.38)
  pagoda(d,v(162,13,38),0,r)
  for(let i=0;i<12;i++){
   const p=v(211,11-i*.8,15-i*14)
   if(i%4===3)grove(d,p,r,1.45)
   else villa(d,p,-Math.PI*.5,r,11,10,1+Math.floor(r()*3),1)
  }
  d.add(root,material,'Harbor quarter',true)
  return
 }
 const occupied:V[]=[]
 const empty=(p:V,width=13)=>location(t,p).residual>width*width&&occupied.every(q=>distance(p,q)>10.8)
 // Above the launch the camera faces an observatory and old town instead
 // of the blank back face of a floating wall.
 const deck=t.spawn.p.y
 pagoda(d,v(23,deck-6.5,43),-1.06,r,.93)
 const terrace=basis(v(24,deck-6.5,45),-.83)
 d.block(terrace,0,-deck*.5,0,39,deck,19,0xa69e92,10)
 for(let j=-2;j<=2;j++){
  if(!j)continue
  const a=terrace(j*12,0,0)
  villa(d,a,-.83,r,11.77,10,2,2)
  grove(d,terrace(j*12+4,0,6),r,1.4,j%2===0)
 }
 for(let i=0;i<7;i++)grove(d,terrace((i-3)*5.4,.2,8),r,1+r()*.5,i%3===0)
 let cell=0
 const edge=(s:number,side:number)=>{
  const pos=at(t,s),heading=pos.h-side*Math.PI/2
  const stone=pos.l.surface==='gravel'||pos.l.surface==='dirt'
  const p=point(pos.p,pos.h,side*(19.4+2.25*r()),0,side<0?2.2+r()*1.78:-1.7)
  if(!empty(p,18.5))return
  if((s<210&&side>0)||(s>682&&s<850&&side===1)||(s>1350&&side>0))return
  if((stone||r()<.18)&&s>127){
   if(r()>.45)grove(d,point(p,0,0,0,-2.8),r,1.23+r()*.74,r()>.42)
   return
  }
  const w=9.7+2.2*r(),depth=9.7+1.1*r()
  const a=basis(p,heading)
  let span=true
  for(const x of [-w*.5,w*.5])for(const z of [-5.4,7.3])if(location(t,a(x,0,z)).residual<121)span=false
  if(!span)return
  occupied.push(p)
  const floors=side<0?2+Math.floor(r()*2):1+Math.floor(r()*2)
  d.block(a,0,-2.2,1.76,w+.79,4.55,depth+4.59,0xd2bcab,10,.68)
  d.block(a,0,.13,6.57,w+.68,.3,4.05,0xddc89e)
  if(s>303&&s<320 ||s>597&&s<614&&side<0||s>1051&&s<1069&&side<0){
   pagoda(d,p,heading,r,1)
   return
  }
  villa(d,p,heading,r,w,depth,floors,s<233||r()>.48?2:1)
  if(r()>.49)grove(d,a(-w*.4,.25,7.26),r,.95+r()*.46,r()<.42)
  if(s<190||r()>.46){
   const edge=depth*.5+3.09
   for(let j=0;j<3;j++){
    const x=(j-1)*w*.28
    d.fronds(a(x,.58,edge),3.23,2.44,heading,0xecffce,12,2)
    d.fronds(a(x,.52,edge+.31),1.91,1.32,heading,0xffc7ed,13,2)
   }
  }
 }
 for(let s=38;s<t.finish+61;s+=13.64){
  edge(s,-1)
  if(s>155&&r()>.27)edge(s,1)
  if(s>(cell+1)*221||s+13.64>=t.finish+61){
   d.add(root,material,'Cliff road '+cell,true);cell++
   d=new District()
  }
 }
}
