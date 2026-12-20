import * as T from 'three/webgpu'
import type {Solid} from '../contracts'
import type {Batch} from '../art/world/kit'
import {Pack} from '../trackside/mesh'
import type {Stencils} from './stencils'

const navy=0x142736,hot=0xfa591b,red=0xb42e14,alloy=0x9aa8a5,white=0xffedd4
const H=Math.PI/2

/** Instrumented offset block. Every trim follows the solid, including
 * the rubber nose, body returns and the two recessed lifting slots. */
export function offset(s:Solid,b:Batch,art:Stencils,root:T.Group){
 const {x:w,y:h,z:d}=s.size
 const {at,piece:p}=b.local(s.p,0,2*Math.atan2(s.q.x,s.q.w))
 const casing=new Pack()
 // Chamfered corner returns on forged upper and lower plates. Keep hard
 // breaks at profile changes instead of smoothing across a whole plate.
 const collar=(profile:[number,number][],colors:number[])=>{
  const corners=[[-1,1,1,0],[1,1,-1,0],[1,1,0,-1],[1,-1,0,1],[1,-1,-1,0],[-1,-1,1,0],[-1,-1,0,1],[-1,1,0,-1]]
  const pt=(i:number,j:number)=>{
   const [x,z,dx,dz]=corners[i%8],[height,inset]=profile[j]
   const cut=.067-.45*inset
   return at(x*(w*.5-inset)+dx*cut,height*h,z*(d*.5-inset)+dz*cut)
  }
  for(let i=0;i<8;i++)for(let j=0;j<profile.length-1;j++){
   casing.rubber.patch(1,1,(u,v)=>pt(i+u,j+v),colors[j])
  }
 }
 collar([[-.5,.03],[-.47,0],[-.411,0],[-.38,.051]],[navy,alloy,0xc5c3b3])
 collar([[.31,.05],[.333,.012],[.354,0],[.439,0],[.484,.035],[.5,.076]],[navy,red,hot,0xff8139,0xffab68])
 casing.rubber.append(root,new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide,metalness:.3,roughness:.41}),'Crash block / folded armour')
 p(0,-.044*h,0,w-.094,.815*h,d-.109,navy)
 p(0,h*.47,0,w-.152,h*.06,d-.152,hot)
 for(const dir of [-1,1]){
  p(0,-.035*h,dir*(d*.5-.043),w-.166,h*.706,.084,red)
  art.face('target',(u,v)=>at(u*w*.79*dir,h*(v*.654-.034),dir*(d*.5+.003)))
  const x=dir*(w/2-.044)
  for(const side of [-1,1]){
   const z=side*(d*.5-.103)
   p(x,-.03*h,z,.075,h*.755,.134,alloy)
   for(const y of [-.3,.23]){
    p(x+dir*.039,h*y,z,.089,.016,.089,navy,0,0,H,'barrel')
    p(x+dir*.05,h*y,z,.052,.024,.052,0xe0dabb,0,0,H,'barrel')
   }
   p(x-dir*.022,-h*.045,z,.044,h*.35,.145,navy)
   p(x-dir*.007,-h*.452,side*d*.3,.112,.051,.25,navy)
   p(w*.344*dir,h*.499,d*.415*side,.056,.015,.056,alloy,0,0,0,'barrel')
   // Repeat a pair of flush latch bezels on each side of the ID plate.
   p(x+dir*.019,-.04*h,side*.31*d,.039,h*.196,.146,0x101820)
   for(const k of [-1,1])p(x+dir*.036,-.04*h,side*.31*d+.051*k,.023,h*.163,.018,alloy)
   p(x+dir*.037,-.05*h,side*.31*d,.024,h*.083,.084,hot)
  }
  for(let i=0;i<5;i++)p(x,(i-2.23)*.142*h,0,.057,h*.107,d-.347,i%2?0x1a2228:0x31383d)
  art.face('stripe',(u,v)=>at(dir*(w/2+.002),h*(.092*v+.396),dir*(d-.14)*u))
  art.face('#04',(u,v)=>at(dir*(w/2+.003),h*(.31*v-.04),dir*.44*d*u))
  p(w*.278*dir,h*.499,0,.13,.016,.46,navy)
  p(w*.278*dir,h*.499,0,.067,.022,.34,alloy)
 }
 art.face('stripe',(u,v)=>at(u*(w-.19),h*.5+.004,v*d*.161-d*.318))
}

/** The upper causeway ends above a sunken dry dock. The wall ribs,
 * waterline stain, safety ladder and rails all sit outside the runway. */
export function apron(upper:Solid,lower:Solid,block:Solid,b:Batch,art:Stencils){
 const end=lower.p.z-lower.size.z*.5
 const level=lower.p.y+lower.size.y*.5,step=-level,w=lower.size.x,half=w*.5
 const fall=upper.p.z-upper.size.z*.5,length=fall-end
 const {piece:p}=b.local({x:0,y:0,z:fall})
 const concrete=0xb8ac98
 p(0,-step*.5-.13,-.54,w,step+.24,1.08,concrete)
 p(0,-.47,-.08,w,.93,.26,navy)
 for(let i=-11;i<=11;i++){
  p(i*4.1,-step*.5,.07,.43,step-.14,.33,0x837970)
  p(i*4.1,-.36,.14,.14,.28,.076,i%2?hot:white)
 }
 for(const sign of [-1,1]){
  const rim=half*sign
  p(rim+sign*.76,-step*.5-.17,length/2,1.55,step+.32,length,concrete)
  p(rim+sign*.76,-1.18,length/2,1.57,.8,length,navy)
  p(rim+sign*.76,level+1.22,length/2,1.59,.32,length,red)
  p(rim+sign*.76,level+3.38,length/2,1.58,.16,length,0x936448)
  for(let i=0;i<length/5;i++){
   const f=i*5+.1
   p(rim,-step*.5,f,.24,step,.36,0x938476)
   p(rim,-1.18,f+2.5,.16,.113,4.84,i%3?white:hot)
   p(rim+sign*.3,.59,f,.11,1.24,.12,alloy)
   if(i%4===0){
    p(rim-.19*sign,-2.67,f,.36,.24,.85,navy)
    p(rim-.39*sign,-2.67,f,.043,.18,.73,white)
   }
   if(i%7===4){
    const x=rim-sign*.135
    for(const k of [-1,1])p(x,level*.5+.29,f+k*.31,.109,step+1.1,.085,hot)
    for(let j=0;j<step/.37;j++)p(x,level+.4+j*.37,f,.067,.057,.62,alloy)
   }
  }
  for(const y of [.71,1.19])p(rim+sign*.3,y,length/2,.066,.078,length,y===1.19?hot:navy)
  for(let i=50;i<length;i+=50){
   p(rim-.131*sign,-4.73,i,.16,2.19,6.3,navy)
   art.wall('#'+i+' M',rim-.218*sign,-4.73,fall-i,6.18,2.02,-sign*H)
  }
  for(const k of [-1,1])p(15*sign+k*.7,-2.18,.074,.23,3.66,.18,hot)
  p(sign*27,-2.43,.238,10.2,2.18,.16,navy)
  art.wall('#DROP   /   04',sign*27,-2.43,fall-.323,10,1.96,Math.PI)
 }
 // Longitudinal station ticks supply parallax without adding raised
 // obstacles to the aerial camera's path or to the player's sight line.
 const floor=level+.009
 for(const sign of [-1,1]){
  for(const x of [6.16,6.53]){
   art.road(x>6.2?'orange':'light',sign*x,-42,.162,84)
   art.road(x>6.2?'orange':'light',sign*x,(fall+end)*.5,.2,length-4,floor)
  }
  for(const x of [16,32,43]){
   for(let j=0;j<21;j++)art.road('light',x*sign,32-j*8,.119,3.8)
   for(let j=0;j<length/8-1;j++)art.road('light',x*sign,fall-5-j*8,.119,3.8,floor)
  }
  for(let j=0;j<22;j++)art.road('orange',sign*5.49,-10-j*3.42,.21,1.56,.009,.73*sign)
  for(let j=0;j<31;j++)art.road('light',sign*8.4,-1-j*4,2.1,.15)
  for(let i=1;i<length/2;i++){
   const major=i%5===0
   art.road(major?'orange':'light',sign*(major?8.35:7.36),fall-2*i,major?2.84:1.01,.17,floor)
   art.road('light',sign*44.8,fall-2*i,.138,3.51,floor,.87*sign)
  }
  for(let i=0;i<7;i++){
   art.road('light',sign*5.45,end+32+2.3*i,1.08,1.56,floor)
   art.road('orange',sign*3.39,end+32+2.3*i,2.97,.37,floor)
  }
  for(let i=1;i<=5;i++){
   const z=fall-50*i
   art.road('+'+i*50,sign*12.36,z,4.61,5.79,floor)
   art.road('light',sign*4.67,z,2.47,.24,floor)
  }
  for(const edge of [-1,1]){
   const x=block.p.x+sign*(block.size.x*.5+.34),z=block.p.z+edge*(block.size.z*.5+.34)
   art.road('orange',x,z-.28*edge,.095,.65,floor)
   art.road('orange',x-.26*sign,z,.615,.095,floor)
  }
 }
 art.road('!BRAKE',0,end+61,6.45,5.81,floor)
 art.road('+LAUNCH',0,-15.41,7.55,4.66)
 for(let i=0;i<4;i++)art.road('+arrow',0,-56-i*6.25,4.97,2.67)
}
