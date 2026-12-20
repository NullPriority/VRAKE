import {basis,choose,type District,type Local,type RNG} from '../mesh'
import type {V} from '../../contracts'
import {hull} from './pilots'

const dark=0x132e3f,steel=0x405b64,white=0xf6ecda,red=0xd74824,amber=0xf59a29,grey=0x918582
const sides=[-1,1],tau=2*Math.PI

/** Fine steel ribs, corner rails, identification panel and hinges on the outboard wall.
 * All are submitted in the same district mesh as the quays. */
function container(d:District,a:Local,x:number,y:number,z:number,c:number,outer:number){
 d.block(a,x,y,z,8.86,2.96,5.61,c)
 const face=z+outer*2.818
 const rib=((c&0xfefefe)>>1)+((c&0xfcfcfc)>>2)
 const strip=(x0:number,y0:number,w:number,h:number,tint:number)=>{
  d.quad(a(x+x0-w*.5,y+y0-h*.5,face),a(x+x0-w*.5,y+y0+h*.5,face),
   a(x+x0+w*.5,y+y0+h*.5,face),a(x+x0+w*.5,y+y0-h*.5,face),tint)
 }
 for(let j=-8;j<=8;j++)strip(j*.496,0,.081,2.71,rib)
 for(const s of sides)strip(0,s*1.358,8.83,.091,dark)
 strip(3.236,.758,1.66,.47,white)
 strip(-3.61,-.581,.339,.51,amber)
 for(const s of sides)strip(s*4.328,0,.134,2.965,steel)
}

export function cargo(d:District,p:V,h:number,r:RNG){
 const basis0=basis(p,h)
 const a:Local=(x,y,z)=>basis0(1.42*x,1.42*y,1.42*z)
 const body=choose(r,[0x206479,0x23576d,0x304655,0x693d32])
 const contour=[[-22.73,4.66],[-19,5.46],[-12,5.7],[6,5.72],[12,5.53],[17,4.68],[21.4,2.88],[24.6,.05]]
 for(const s of sides){
  const row=([z,w]:number[])=>[a(s*w*.82,-.77,z*.895),a(s*w*.95,1.04,z*.983),a(s*w,4.18,z),a(s*w,4.41,z),a(0,4.41,z)]
  for(let i=0;i<contour.length-1;i++){
   const l=row(contour[i]),q=row(contour[i+1])
   const colors=[red,body,white,dark]
   for(let j=0;j<4;j++)d.quad(l[j],l[j+1],q[j+1],q[j],colors[j],15,.62)
  }
  for(let i=0;i<9;i++)d.block(a,s*4.311,6.81,-16.61+i*.896,.082,.792,.632,dark)
  for(let i=0;i<7;i++)d.block(a,s*5.292,10.21,-14.97+i*.99,.084,1.36,.091,white)
  for(let j=0;j<3;j++)d.block(a,s*5.17,4.94,14-j*11,.16,1.09,.22,steel)
  d.block(a,s*5.17,5.464,2,.151,.128,24.19,steel)
 }
 d.block(a,0,2,-22.46,9.324,4.63,.5,body)
 d.block(a,0,6.52,-13,8.7,4.21,9,white)
 d.block(a,0,9.76,-12,10.3,2.55,6.72,white)
 d.block(a,0,10.21,-12,10.54,1.33,6.92,dark)
 for(const s of sides)for(let i=-4;i<=4;i++)d.block(a,i*1.09,10.21,-12+s*3.48,.098,1.35,.125,white)
 d.block(a,0,11.33,-12,11.01,.63,7.25,white)
 d.block(a,0,13.94,-12,.31,5.61,.31,white)
 d.block(a,0,14.38,-12,3.25,.25,.25,steel)
 d.block(a,0,8.9,-19,2.24,8.85,1.99,red)
 d.block(a,0,13,-19,2.44,1.77,2.14,steel)
 for(const s of sides){
  d.block(a,s*3.1,6.243,-17.551,.33,3.33,.23,steel)
  for(let j=0;j<3;j++)d.block(a,s*1.48,6.34+j*.53,-17.52,1.49,.21,.09,dark)
 }
 for(let k=-1;k<=1;k++)for(let j=0;j<4;j++){
  const n=1+Math.floor(r()*2)
  for(let u=0;u<n;u++){
   const z=j*5.77-4,y=5.715+u*2.64
   d.block(a,k*3.36,y,z,3.21,2.59,5.55,choose(r,[red,amber,0x308d99,0xa4b6be,0x487182]))
   if(k!==0)for(let i=0;i<6;i++)d.block(a,k*4.966,y,z-2.24+.89*i,.067,2.48,.089,dark)
  }
 }
}

export function quay(d:District,a:Local,r:RNG){
 d.block(a,0,.54,0,109,4.45,28,0x817e78,11)
 d.block(a,0,2.71,0,109.8,.47,28.4,0xd6bf9d,11)
 for(let i=-6;i<=6;i++){
  const x=8*i
  for(const s of sides){
   d.block(a,x,1.43,s*14.13,1.43,3.6,.8,dark)
   d.cylinder(a,x,2.94,s*13.01,.356,.348,.571,amber,7)
   d.block(a,x,2.969,s*11.87,7.79,.051,.18,white)
   for(const k of sides)d.block(a,x+k*1.91,1.39,s*14.145,.42,2.89,.45,grey)
  }
 }
 for(let j=-4;j<=4;j++)for(let k=0;k<2;k++)
  container(d,a,j*9.05,4.47+k*3.11,-4.5,choose(r,[red,dark,amber,0x639f9e,0x8f4d39]),-1)
 for(let j=-7;j<=7;j++)d.block(a,j*6.84,2.967,2.6,3.19,.044,.134,white)
 for(const s of sides)for(const x of [-48,0,48]){
  d.cylinder(a,x,2.95,s*9.1,.17,.136,8.19,steel,6)
  d.block(a,x,11.09,s*9.1,2.26,.436,.61,dark)
  d.block(a,x,10.97,s*9.1,2.15,.112,.67,white)
 }
}

export function sloop(d:District,p:V,h:number,j:number){
 const a=basis(p,h)
 const paint=[0xc8442a,0x357589,0xf2ad4b][j]
 hull(d,a,white,paint)
 d.block(a,0,1.35,-.44,2.02,.42,4.1,dark)
 d.block(a,0,1.626,-.44,2.16,.21,4.22,white)
 d.cylinder(a,0,1.29,.33,.091,.044,12.12,steel,5)
 // The cloth is cambered across a fan of battens, tapering to the mast.
 for(const sign of sides){
  const panel=(u:number,v:number)=>{
   const x=Math.sin(u*Math.PI)*(.52-.43*v)+.04+u*.27*(1-v)
   return a(x,2.21+v*(sign>0?9.38:10.33),.33+sign*(.182+u*4.14*(1-v*.995)))
  }
  for(let i=0;i<4;i++)for(let k=0;k<5;k++){
   const y=k/5,top=(k+1)/5
   d.quad(panel(i/4,y),panel(i/4,top),panel((i+1)/4,top),panel((i+1)/4,y),k===2&&sign>0?paint:white,15,.89)
  }
 }
 d.tri(a(0,12.61,.33),a(0,13.41,.33),a(0,13.04,-1.56),paint)
}

/** A wave-cut rock toe around the light, with a low curving protective spur. */
export function lighthouse(d:District,p:V,r:RNG){
 const a=basis(p,.29)
 d.cylinder(a,0,-1,0,11,8,3.37,0xa9a697,16)
 const rocks=(x:number,z:number,w:number)=>{
  const n=5+(r()>.5?1:0),h=w*(.6+.35*r())
  const rim=Array.from({length:n},(_,i)=>{
   const u=tau*(i+r()*.27)/n,dx=Math.cos(u)*w,dz=Math.sin(u)*w
   return [a(x+dx,-1,z+dz),a(x+.68*dx,h*(.44+r()*.48),z+.76*dz)]
  })
  const cap=a(x+.12*w,h,z)
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   d.quad(rim[i][0],rim[i][1],rim[j][1],rim[j][0],choose(r,[0x635f58,0x556470,0x484b4c,0x6d6762]),11,.49)
   d.tri(rim[i][1],cap,rim[j][1],choose(r,[0x938576,0x69787e,0xaf9d88]),11)
  }
 }
 for(let j=0;j<34;j++){
  const t=j*tau/34,w=9.57+1.87*r()
  rocks(w*Math.cos(t),w*Math.sin(t),1.78+r()*2.45)
 }
 for(let j=0;j<12;j++){
  const z=9+j*1.48,x=Math.sin(j*.14)*4
  rocks(x,z,1.72+1.24*r());rocks(x-2,z,1.25+r())
 }
 for(let j=0;j<5;j++){
  const radius=4.11-.4*j,h=2.36+j*3.8
  d.cylinder(a,0,h,0,radius,radius-.4,3.8,j%2?red:white,20)
  for(const s of sides){
   d.block(a,0,h+1.74,s*(radius-.15),.77,1.53,.21,steel)
   d.block(a,0,h+1.74,s*(radius-.04),.45,1.19,.04,dark)
   d.block(a,s*(radius-.15),h+1.74,0,.21,1.53,.77,steel)
  }
 }
 d.cylinder(a,0,20.26,0,2.22,3.36,1.39,dark,18)
 d.cylinder(a,0,21.61,0,3.68,3.68,.42,dark,18)
 d.cylinder(a,0,22,0,1.96,1.96,3.27,0xffce68,16)
 for(let j=0;j<16;j++){
  const t=tau*j/16
  const rail=(angle:number,y:number)=>a(3.46*Math.sin(angle),y,3.46*Math.cos(angle))
  if(j%2===0)d.block(a,2*Math.sin(t),23.47,2*Math.cos(t),.18,3.59,.21,dark)
  d.block(a,3.46*Math.sin(t),22.62,3.46*Math.cos(t),.086,1.21,.086,steel)
  for(const h of [22.43,23.11])d.quad(rail(t,h),rail(t,h+.09),rail(t+tau/16,h+.09),rail(t+tau/16,h),dark)
 }
 d.cylinder(a,0,25.26,0,3.19,3.19,.38,dark,16)
 d.cylinder(a,0,25.64,0,3.34,.36,2.08,red,16)
 d.cylinder(a,0,27.7,0,.19,.12,1.76,dark,6)
 d.block(a,4.75,4.1,3,5.84,4.92,4.63,white,6)
 d.block(a,4.75,6.63,3,6.52,.69,5.04,red)
}
