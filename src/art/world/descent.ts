import * as T from 'three/webgpu'
import type {Solid, V} from '../../contracts'
import {ribbonPoint, type Link, type Streets,v} from '../../world/streets'
import {lerp,dark,type Cell,Ribbon} from './ribbon'

export const bleach=0xf9f3e1, deep=0x112535, cyan=0x1bceca, flame=0xff5621, yellow=0xffbc21
const tone=(x:number)=>dark(1-.134*Math.pow(Math.abs(x)/7,4))
const clamp=(f:number)=>Math.max(0,Math.min(1,f))
const wheels=new T.Vector3()
const temp=new T.Quaternion()

/** Interpolate on the exact diagonal of one of the four road triangles
 * on a station. Linear interpolation over an entire banked quad otherwise
 * lifts transverse paint away from the collision face. */
export function profile(l:Link){
 const edges=[-7,0,7].map(x=>[ribbonPoint(l,0,x),ribbonPoint(l,1,x)])
 return (x:number,f:number,lift=0):V=>{
  const h=x>=0?1:0, u=clamp((x+7-7*h)/7)
  const [a,d]=edges[h],[b,c]=edges[h+1]
  const h0=1-Math.max(u,f),h1=Math.max(0,u-f),h2=Math.min(u,f),h3=Math.max(0,f-u)
  return v(a.x*h0+b.x*h1+c.x*h2+d.x*h3,a.y*h0+b.y*h1+c.y*h2+d.y*h3+lift,a.z*h0+b.z*h1+c.z*h2+d.z*h3)
 }
}

/** Render raised shoulders, rumble pads and banked berms in the actual
 * rigid body's frame. The collision tops include their own 50 mm joins. */
export function shoulder(b:Cell,l:Link,s:Solid){
 const width=s.size.x, len=s.size.z, paint=s.family==='rumble'
 const surface=paint?b.paint:s.family==='berm'?b.dirt:b.gravel
 const [, ,side,id]=s.id.split('/')
 const sign=Number(side)
 const edge=paint?6.03:s.family==='berm'?6.28:6.21
 const rgb=paint?(Number(id)%2===0?0xe94a21:0xf2e9d6):0xffffff
 const q=temp.copy(s.q)
 const tile=(u:number,w:number,y:number):V=>{
  wheels.set((u-.5)*width,s.size.y*.5+y,(.5-w)*len).applyQuaternion(q).add(s.p)
  return v(wheels.x,wheels.y,wheels.z)
 }
 // Trim the small overlap on adjoining rumble pads. Raised sides and
 // bevels preserve the serrations under hard light.
 surface.grid(4,1,(u,w)=>{
  const d=Math.abs(u-.5)*2, h=paint&&d===1?-.008:0
  const station=l.start+w*l.length
  return [tile(u,w,h),edge*sign+(u-.5)*width,station,paint?rgb:dark(.99-.18*(.5+(u-.5)*sign))]
 })
 if(!paint){
  // Fine dark line at the bottom of the outer earth shelf.
  const outer=(sign+1)/2
  surface.grid(1,1,(u,w)=>[tile(outer,w,-u*.35),6.96+u*.35,l.start+w*l.length,dark(.81-.4*u)],sign<0)
  return
 }
 for(const pair of [0,1]){
  surface.grid(1,1,(u,w)=>[tile(pair,w,-.008-u*.119),pair*width+u*.119,w*len,rgb],!pair)
  surface.grid(1,1,(u,w)=>[tile(u,pair,-.127+w*.119),u*width,w*.119,rgb],!!pair)
 }
 const along=(u:number)=>.12+u*.76
 for(const z of [.17,.84]){
  surface.grid(1,1,(u,w)=>[tile(along(u),z+w*.04,.001),u,w,Number(id)%2===0?0xaa2919:0xb6afa6])
 }
}

type Sample=(x:number,f:number,lift?:number)=>V

function rubber(b:Cell,sample:Sample,l:Link,r:()=>number){
 const m=b.tire,n=l.bend?7:3
 function lane(start:number,width:number,drift:(s:number)=>number,c:number,cut=.011){
  m.grid(1,n,(u,f)=>{
   const a=l.start+f*l.length
   const x=start+width*(u-.5)+drift(a)
   return [sample(x,f,cut),x,a,c]
  })
 }
 const braking=l.bend?Math.sign(l.bend):0
 if(braking){
  // Drive marks into the corner with a common drift across the arc's seams.
  const drift=(station:number)=>braking*(.91*Math.sin(station*.087)+.49*Math.cos(station*.13))
  for(const side of [-1,1]){
   lane(side*.81,.231,drift,0x12181e)
   lane(side*.81+.021,.082,drift,0x141d1f,.012)
   lane(side*.79-braking*1.41,.177,a=>drift(a)*.67,0x293239)
  }
 }
 if(!l.bend&&r()>.67){
  const center=(r()-.5)*6
  const from=r()*.37,to=.61+r()*.34
  const extent=r()*1.6-1
  for(const side of [-1,1])m.grid(1,6,(u,w)=>{
   const f=lerp(from,to,w),x=center+side*.81+extent*w*w+(u-.5)*.17*(.09+.91*Math.sin(Math.PI*w))
   return [sample(x,f,.014),x,l.start+f*l.length,0x25232b]
  })
 }
}

// Geometric, distressed paint. Inward ticks, grid boxes and timing lines
// use the same local coordinates as the track. Never feed data to the worker.
export function course(b:Cell,l:Link,t:Streets,r:()=>number,lights:Ribbon[]){
 const center=profile(l),start=l.start,end=start+l.length
 const road=l.surface==='dirt'?b.dirt:l.surface==='gravel'?b.gravel:b.asphalt
 for(const k of [-1,0]){
  road.grid(3,3,(u,f)=>{
   const x=(u+k)*7
   return [center(x,f),x,start+f*l.length,tone(x)]
  })
 }
 const stripe=(x:number,width:number,a:number,c:number,tint:number,shear=0,lift=.019,mat=b.paint)=>{
  const from=Math.max(start,a), to=Math.min(end,c)
  if(to<=from)return
  mat.grid(width>1.1?10:1,Math.max(1,Math.ceil((to-from)/2)),(u,w)=>{
   const d=lerp(from,to,w), offset=x+(u-.5)*width+shear*((d-a)/(c-a)-.5)
   return [center(offset,(d-start)/l.length,lift),offset,d,tint]
  })
 }
 const paved=l.surface==='asphalt'
 if(paved)rubber(b,center,l,r)
 for(const k of [-1,1]){
  if(paved){
   stripe(k*5.198,.153,start,end,bleach)
   stripe(k*5.362,.097,start,end,0xeeb83b)
   if(l.bend)stripe(k*4.893,.22,start,end,Math.sign(l.bend)===k?flame:cyan)
  }
  // Pebble trails and tar repairs stay outside the useful racing line.
  for(let j=0;j<14;j++){
   const s=lerp(start,end,r())
   const length=r()**3*.464+.033
   const x=(4.28+r()*1.01)*k
   if(!paved)stripe(x,.024+r()*.065,s,s+length,0x6c5141,r()*.092,.014,b.tire)
   else stripe(x,.021+r()*.061,s,s+length,0x302a2b,r()*.08,.014,b.tire)
  }
  for(let j=Math.floor(start/5)*5;j<end;j+=5){
   const color=paved?0xede6ca:0xffce63
   stripe(k*4.757,.31,j,j+.116,color)
   if(!paved)stripe(k*4.958,.129,j,j+2.2,color)
  }
 }
 if(start===0)for(let i=0;i<2;i++)for(let k=-6;k<6;k++)stripe(k+.5,1,i,i+1,(k+i)%2===0?deep:bleach)
 // Contrasting alternating start boxes. Leave the launch center free.
 if(start<65){
  for(const side of [-1,1]){
   for(let i=0;i<4;i++){
    const x=side*2.883, station=8+side*2.83+11*i
    stripe(x,2.74,station,station+.16,bleach)
    for(const p of [-1,1])stripe(x+1.298*p,.142,station-1.38,station,bleach)
    stripe(x,.67,station+.15,station+.284,flame)
   }
  }
 }
 const origin=t.sectors[0]?.at||18
 for(const s of [origin+6.2,t.finish]){
  if(end<s-1||start>s+2.2)continue
  for(const d of [-.18,1.53])stripe(0,10.25,s+d,s+d+.124,bleach)
  for(let i=0;i<3;i++)for(let k=-10;k<10;k++){
   stripe(.5*k+.25,.5,s+i*.5,s+(i+1)*.5,(k+i)%2===0?0x192331:bleach)
  }
 }
 // Sequential inlaid amber and teal timing lights alongside launch and
 // jump approaches. Real flashes stay on the margin.
 for(const sector of t.sectors.slice(0,-1)){
  if(start>sector.at+21||end<sector.at-14)continue
  for(const k of [-1,1])for(let n=-3;n<=5;n++){
   const d=sector.at+n*3.4
   const x=k*4.69
   stripe(x,.321,d,d+1.37,deep,.0,.023)
   stripe(x,.158,d+.096,d+1.27,n<0?yellow:cyan,0,.028,lights[(n+3)%3])
  }
 }
}

export function jump(b:Cell,l:Link){
 const w=l.width,len=l.length,d=l.deck
 const here=(x:number,f:number,h=0)=>{
  const p=new T.Vector3(x,d.size.y*.5+h,(.5-f)*len/Math.cos(l.grade)).applyQuaternion(d.q).add(d.p)
  return v(p.x,p.y,p.z)
 }
 b.asphalt.grid(4,2,(u,f)=>[here((u-.5)*w,f,.012),u*w,l.start+f*len,0xbac7c7])
 for(const side of [-1,1]){
  const x=side*(w*.5-.29)
  for(let i=0;i<6;i++)b.paint.grid(1,1,(u,f)=>[here(x+side*(u-.5)*.46,(i+f)/6,.035),u,f,i%2?flame:deep],side<0)
  b.rock.grid(1,1,(u,f)=>{
   const p=here(side*w*.5,f,-u*6)
   return [p,u*6,l.start+len*f,u?0x23343a:0x506674]
  },side<0)
  for(let j=0;j<2;j++){
   b.paint.grid(5,1,(u,f)=>{
    const dist=.12+j*.44+f*.11+(1-u)*.201
    return [here(side*u*1.73,dist,.028),side*u*1.73,dist*len,j?yellow:bleach]
   },side<0)
  }
 }
}
