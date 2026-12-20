import type {V} from '../../contracts'
import {District,basis,type Local} from '../../scenery/mesh'

export const trim=0xfff0d1,shade=0x153344,brass=0xffbd51,brick=0xbc5439,teal=0x208483,
 glass=0x336580,pine=0x185550,steel=0x566576,leaf=0x59943e,snow=0xf5fcff
export type Pt=[number,number,number]
export const both=[-1,1],tau=Math.PI*2
/** A shared vertex-colour batch. Dimensions and trim are in local metres.
 * The top normal of a cylinder points along the supplied second basis axis. */
export class Shop{
 constructor(public d:District,public at:Local){}
 poster(x:number,y:number,z:number,w:number,h:number,tile:number){
  this.d.quad(this.at(x+w/2,y-h/2,z),this.at(x+w/2,y+h/2,z),this.at(x-w/2,y+h/2,z),this.at(x-w/2,y-h/2,z),0xffffff,tile)
 }
 box(x:number,y:number,z:number,w:number,h:number,l:number,tint:number){
  const tile=tint===glass?Math.min(3,Math.floor(w/3.6)):tint===0x13c9cc?8:h>5&&w>5?7:15
  const c=tint===glass?0xffffff:tint
  if(h<.1){
   const a=x-w/2,b=x+w/2,lo=z-l/2,hi=z+l/2
   this.d.quad(this.at(a,y,lo),this.at(a,y,hi),this.at(b,y,hi),this.at(b,y,lo),c,tile)
   return
  }
  if(l<=.24&&Math.max(w,h)>.6){
   const a=x-w/2,b=x+w/2,lo=y-h/2,hi=y+h/2,front=z+l*.5
   this.d.quad(this.at(a,lo,front),this.at(a,hi,front),this.at(b,hi,front),this.at(b,lo,front),c,tile)
   return
  }
  this.d.block(this.at,x,y,z,w,h,l,c,tile)
 }
 side(x:number,y:number,z:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return new Shop(this.d,(i,j,k)=>this.at(x+i*c+k*s,y+j,z-i*s+k*c))
 }
 round(x:number,y:number,z:number,r:number,R:number,h:number,tint:number,n=12){
  this.d.cylinder(this.at,x,y,z,r,R,h,tint,n)
 }
 plate(x:number,y:number,z:number,r:number,tint:number,n=20){
  this.d.cylinder((i,j,k)=>this.at(x+i,y-k,z+j),0,0,0,r,r,.16,tint,n)
 }
 beam(a:Pt,b:Pt,r:number,tint:number){
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],len=Math.hypot(u,v,w)
  if(len<.0001)return
  const h=Math.hypot(u,w)
  const i=h?w/h:1,k=h?-u/h:0
  const p=(x:number,y:number,z:number)=>this.at(a[0]+i*x+(u*y+k*v*z)/len,
   a[1]+(v*y+(i*w-k*u)*z)/len,a[2]+k*x+(w*y-i*v*z)/len)
  if(r<=.24){
   const l=r*.5
   this.d.quad(p(-l,0,0),p(-l,len,0),p(l,len,0),p(l,0,0),tint)
   this.d.quad(p(0,0,-l),p(0,len,-l),p(0,len,l),p(0,0,l),tint)
   return
  }
  this.d.block(p,0,len/2,0,r,len,r,tint)
 }
 roof(x:number,y:number,z:number,w:number,h:number,l:number,tint:number,face:number){
  const p=(i:number,j:number,k:number)=>this.at(x+i*w*.5,y+j*h,z+k*l*.5)
  for(const s of both){
   this.d.tri(p(-1,0,s),p(0,1,s),p(1,0,s),face)
   this.d.quad(p(s,0,-1),p(s,0,1),p(0,1,1),p(0,1,-1),tint,6)
   this.beam([x+s*w*.5,y,z+l*.5],[x,y+h,z+l*.5],.26,trim)
  }
 }
 terrace(x:number,y:number,z:number,w:number,stories:number,step:number,tint:number){
  const h=stories*step
  this.box(x,y+h/2,z,w,h,8,tint)
  for(let i=0;i<stories;i++){
   const floor=y+i*step
   this.box(x,floor+step*.55,z+4.05,w-.48,step*.73,.16,glass)
   this.box(x,floor+.1,z+4.39,w+.45,.33,1.36,trim)
   for(let j=0;j<6;j++)this.box(x+w*(j-2.5)/6,floor+step*.53,z+4.15,.15,step,.2,shade)
  }
  this.box(x,y+h,z,w+.8,.42,9.3,trim)
 }
}
export const workshop=(d:District,p:V,h=Math.PI)=>new Shop(d,basis(p,h))

export function palm(a:Shop,x:number,z:number,h:number,tone=leaf){
 const dx=1.45*Math.sin(x+z)
 const p=(t:number):Pt=>[x+dx*t*t,h*t,z+Math.sin(Math.PI*t)*.62]
 for(let j=0;j<6;j++){
  const start=p(j/6),end=p((j+1)/6)
  a.beam(start,end,.53-.04*j,j%2?0x70533b:0x876448)
  a.beam(start,p((j+.063)/6),.61-.04*j,0x654127)
 }
 const crown=a.side(x+dx,h,z,x)
 for(let j=0;j<12;j++){
  const u=crown.side(0,0,0,j*2.4)
  const l=2.54+j%3*.56,b=j%2?1.27:2.13
  const pt=(t:number,w=0)=>u.at(w*.58*Math.sin(Math.PI*t),t*(4*b*(1-t)-1.46)-Math.abs(w)*.38,l*t+Math.abs(w)*.25)
  const color=[tone,0x477933,0x296543,0x88ab4a][j%4]
  for(let k=0;k<4;k++)for(const sign of both){
   const t=k/4
   u.d.quad(pt(t),pt(t+.25),pt(t+.24,sign),pt(t+.01,sign),color,15,.65)
  }
 }
}
export function fir(a:Shop,x:number,z:number,h:number){
 a.round(x,0,z,.25,.16,h*.6,0x583e33,6)
 for(let j=0;j<5;j++){
  const y=h*(.14+.153*j),r=(.232-.031*j)*h
  const b=a.side(x+j*.07,y,z,j*1.95)
  for(let i=0;i<16;i++){
   const outer=(n:number,dy:number,f=.95)=>{
    const variance=Math.sin((n%16+3.1*j)*2.59+x)
    const reach=r*f*(n%2?.70:1)*(.92+.15*variance)
    return b.at(reach*Math.cos(n*tau/16),dy+h*((n%2?.056:0)+variance*.03),reach*Math.sin(n*tau/16))
   }
   b.d.tri(outer(i,0,1),b.at(0,h*.311,0),outer(i+1,0,1),pine,15,.5)
   b.d.tri(outer(i,h*.047),b.at(0,h*.327,0),outer(i+1,h*.047),snow,15,.81)
  }
 }
}
