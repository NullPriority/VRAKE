import type {Streets} from '../world/streets'
import {at} from '../world/streets'
import {Pack,stand,iron,navy,burn,steel,lemon,rust,asphalt} from './mesh'
import type {Print} from './graphics'
import {drum} from './obstacles'

export function truss(b:Pack,t:Streets,s:number,finish:boolean){
 const spot=at(t,s)
 const f=stand(spot.p,spot.h)
 const beam=(x:number,y:number,z:number,u:number,v:number,w:number,r:number,tint:number)=>{
  b.metal.beam(f(x,y,z),f(u,v,w),r,tint)
 }
 for(const k of [-1,1]){
  const x=k*7.69
  const post=(u:number,y:number,z:number)=>f(x+k*u,y,z)
  // Twin latticed columns, orange lower ballast and shoe plates.
  for(const i of [-1,1])for(const j of [-1,1]){
   b.pole(f,x+i*.32,3.4,j*.47,.115,7.075,iron)
   b.pole(f,x+i*.32,.72,j*.47,.166,1.66,burn)
   b.pole(f,x+i*.32,1.57,j*.47,.178,.163,steel)
  }
  for(let j=0;j<7;j++){
   const y=j*.952
   for(const i of [-1,1]){
    b.metal.beam(post(-.31*i,y,.46*i),post(.31*i,y+.95,.46*i),.073,j%2?steel:iron)
    b.metal.beam(post(-.31*i,y,.46*i),post(-.31*i,y+.95,-.46*i),.065,steel)
    b.metal.beam(post(-.31*i,y,.46*i),post(.31*i,y,.46*i),.082,iron)
   }
  }
  b.panel(f,x,2.99,.551,.77,2.61,finish?'finishCheck':k<0?'flag':'flag2')
  b.metal.beam(f(x-k*.4,6.8,-.536),f(x+k*.4,6.8,.536),.12,steel)
  for(const z of [-.45,.45]){
   b.metal.beam(post(-.33,4.41,z),post(-1.41,5.56,z),.127,burn)
   b.metal.beam(post(-.3,4.77,z),post(-1.08,5.59,z),.05,steel)
  }
  b.metal.beam(post(-.37,5.51,-.54),post(-.37,5.51,.54),.104,navy)
  b.lathe(f,x,6.72,0,12,[[.16,0],[.155,.19],[.114,.205],[0,.205]],burn)
  for(const z of [1.43,2.23])drum(b,f,x+k*.19,z)
 }
 for(const i of [-1,1]){
  for(const y of [5.58,6.69]){
   beam(-8.14,y,i*.457,8.14,y,i*.457,.134,iron)
   beam(-8.14,y+.064,i*.472,8.14,y+.064,i*.472,.033,steel)
  }
  for(let j=0;j<24;j++){
   const x=-7.68+j*.64
   beam(x,j%2?5.58:6.69,i*.452,x+.64,j%2?6.69:5.58,i*.452,.074,steel)
   if(j%2===0)beam(x,5.61,-.483,x,5.61,.483,.067,iron)
  }
 }
 // Suspended enamel panel with folded top edge, tension struts and backlit green launch cluster.
 const w=12.4,h=1.325,y=6.174
 beam(-w/2-.04,y-.657,.563,w/2+.04,y-.657,.563,.111,navy)
 beam(-w/2-.04,y+.657,.563,w/2+.04,y+.657,.563,.111,navy)
 beam(-w/2-.04,y+.731,.575,w/2+.04,y+.731,.575,.052,burn)
 for(const k of [-1,1]){
  b.pole(f,k*w/2,y,.568,.117,h,navy)
  b.panel(f,k*6.804,6.181,.545,.834,.91,'plate')
 }
 b.panel(f,0,y,.621,w,h,finish?'finish':'start')
 b.signs.patch(1,1,(u,v)=>f((.5-u)*w,y+(v-.5)*h,-.53),finish?'finish':'start')
 if(!finish){
  for(let i=-2;i<=2;i++){
   const x=i*.483
   b.pole(f,x,5.243,.477,.44,.58,asphalt,.429)
   for(let j=0;j<12;j++){
    const phi=j*Math.PI/6,p2=(j+1)*Math.PI/6
    b.metal.beam(f(x+.18*Math.cos(phi),5.192+.18*Math.sin(phi),.698),
     f(x+.18*Math.cos(p2),5.192+.18*Math.sin(p2),.698),.041,iron)
   }
   b.signs.patch(8,8,(u,v)=>{
    const a=2*u-1,c=2*v-1
    return f(x+.165*a*Math.sqrt(1-c*c/2),5.192+.165*c*Math.sqrt(1-a*a/2),.712+.02*(1-a*a)*(1-c*c))
   },'lamp')
   beam(x-.219,5.39,.736,x+.219,5.39,.736,.047,navy)
  }
  beam(-1.226,4.929,.54,1.226,4.929,.54,.084,iron)
 }
}

export function flag(b:Pack,t:Streets,s:number,k:number,graphic:Print){
 const p=at(t,s,k*7.61)
 const f=stand(p.p,p.h-k*.52)
 const wave=(u:number,v:number)=>{
  const bow=.16*v*v
  const curve=.139*Math.sin(v*7.46+.398*s)*u+.069*Math.sin(u*6.67-v*3)
  const x=k>0?u:1-u
  const taper=.94-.13*v
  return f(k*(bow+x*taper),1.82+3.09*v-.336*x*x*v**5,.57*curve-.24*u*u)
 }
 b.lathe(f,0,0,0,7,[[.122,.2],[.117,1.07],[.063,1.13],[.046,1.89]],iron)
 b.signs.patch(6,14,wave,graphic)
 const side=k>0?0:1
 for(let j=0;j<7;j++)b.metal.beam(wave(side,j/7),wave(side,(j+1)/7),.048,steel)
 b.metal.beam(wave(side,1),wave(1-side,1),.025,iron)
}

/** Turn boards face the approach tangent, avoiding edge-on signs on hairpins.
 * The inner corners never enter the 14 m collision corridor. */
export function sign(b:Pack,t:Streets,s:number,k:number,print:Print){
 const chevron=print==='left'||print==='right'
 const p=at(t,s,k*(chevron?8.44:7.952))
 const yaw=p.h+k*(chevron?.618:.122)
 const f=stand(p.p,yaw)
 const w=chevron?2.056:.95,h=chevron?1.23:1.18
 const y=chevron?3.72:2.13
 for(const side of [-1,1]){
  b.pole(f,side*w*.321,y*.5,-.052,.078,y+.41,steel)
  b.pole(f,side*w*.321,.93,-.052,.091,.184,rust)
  b.pole(f,side*w*.5,y,0,.049,h,iron,.074)
  b.metal.beam(f(-w*.5,y+side*.5*h,0),f(w*.5,y+side*.5*h,0),.054,steel)
  b.metal.beam(f(-w*.5,y+side*.26*h,-.078),f(w*.5,y+side*.26*h,-.078),.066,iron)
 }
 b.rubber.patch(1,1,(u,v)=>f(w*(u-.5),y+h*(v-.5),-.018),steel)
 b.panel(f,0,y,.014,w,h,print)
}

export function chicane(b:Pack,t:Streets,s:number){
 const p=at(t,s)
 const f=stand(p.p,p.h)
 for(const k of [-1,1]){
  for(let j=0;j<3;j++)drum(b,f,k*(7.684+.17*(j%2)),1.27-j*.762)
  // Short banded fire-resistant tape behind the physical rail.
  b.metal.beam(f(k*7.509,1.265,1.96),f(k*7.509,1.265,-1.96),.059,lemon)
  for(const z of [-1.948,1.948])b.pole(f,k*7.51,.687,z,.036,1.344,iron)
 }
}
