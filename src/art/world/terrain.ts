import {ribbonPoint,type Link} from '../../world/streets'
import type {V} from '../../contracts'
import {dark,lerp,type Cell,type Ribbon,shift} from './ribbon'

type RNG=()=>number
const TAU=2*Math.PI
const clipping=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(x:number)=>{const t=clipping(x);return t*t*(3-2*t)}
const palette=[0x6a7937,0x91883b,0x78913b,0x4e6c2e,0x7c9246,0xaabb71]

/** The low-frequency cut and fill is shared by successive road links. At
 * the hairpin, bring the shelf back inside the turn radius on its inner side. */
function elevation(d:number,x:number){
 const r=Math.abs(x),outside=x<0
 const blend=smooth((r-8.5)/9)
 const noise=.38*Math.sin(.48*d+.66*r)+.23*Math.sin(1.1*d-.93*r)+.37*Math.sin(.21*d)
 const response=outside?2.55+1.32*Math.sin(d*.041):-.91+1.52*Math.sin(d*.027)
 return -.168+.22*smooth((r-6.9)/1.08)+noise*smooth((r-8.2)/5.2)+response*blend
}
function local(l:Link,f:number,x:number){
 const d=l.start+l.length*f
 const p=ribbonPoint(l,f,x)
 // Flatten the road camber outside the crash wall. Even on highly banked
 // turns, only the 7 m carriageway inherits the full cross-axis slope.
 const bank=lerp(Math.tan(l.bankA),Math.tan(l.bankB),f)
 p.y+=elevation(d,x)-bank*(x-Math.sign(x)*7)
 return p
}
function offset(p:V,angle:number,d:number,h:number){
 return shift(p,Math.sin(angle)*d,h,Math.cos(angle)*d)
}

/** Two staggered rings and a chipped cap. Faces share the stratified
 * palette while each block keeps a different cut and bedding angle. */
function stone(b:Ribbon,p:V,r:RNG,width:number,h:number,cold=false){
 const mineral=h>.1
 const sh=mineral?0x827974:0x423736
 const face=mineral?(cold?0xc8d3d8:0xe8cbb4):0x715645
 const top=mineral?0xfffaf2:0xba8c72
 const n=mineral?7:4,a=r()*TAU
 const peak=shift(p,width*(r()-.5)*.3,h,width*(r()-.5)*.42)
 const lower:V[]=[],lip:V[]=[],shoulder:V[]=[]
 for(let i=0;i<n;i++){
  const angle=a+i*TAU/n+r()*.19
  const d=width*(.76+r()*.31)
  lower.push(offset(p,angle,d,-.41*h-.025))
  shoulder.push(offset(p,angle+.049,d*(.86+.16*r()),(.22+r()*.22)*h))
  lip.push(offset(p,angle+.11,d*(.57+r()*.32),(.61+r()*.29)*h))
 }
 for(let i=0;i<n;i++){
  const j=(i+1)%n
  const base=mineral?shoulder:lower
  if(mineral){
   b.tri(lower[i],lower[j],base[i],sh,sh,face)
   b.tri(base[i],lower[j],base[j],face,sh,face)
  }
  b.tri(base[i],base[j],lip[i],face,sh,top)
  b.tri(lip[i],base[j],lip[j],top,face,face)
  b.tri(lip[i],lip[j],peak,face,face,top)
 }
}

/** Long agave and scrub leaves are folded lengthwise, with a cool base and
 * sun-bleached tip. Darker rosettes break up the cut rock at the verge. */
function rosette(b:Ribbon,p:V,r:RNG,size:number){
 const angle=r()*TAU
 const light=r()>.45?0x91af58:0x76aa8a
 for(let j=0;j<12;j++){
  const a=angle+2.39996*j
  const d=(.47+r()*.51)*size,h=(.66+r()*.71)*size
  const q=offset(p,a,d,h)
  const mid=offset(p,a,d*.55,h*.38)
  const u=offset(mid,a+1.57,.12*size,.014)
  const v=offset(mid,a-1.57,.12*size,.014)
  const ridge=offset(mid,a,.029*size,.096*size)
  b.tri(p,u,ridge,0x263622,0x426736,0x508362)
  b.tri(p,ridge,v,0x263622,0x517a44,0x3f572c)
  b.tri(ridge,u,q,0x508362,0x456939,light)
  b.tri(v,ridge,q,0x486031,0x5f8c57,0xc1d389)
 }
}

function wild(b:Ribbon,p:V,r:RNG,size:number,flowers:boolean){
 const angle=r()*TAU
 const petal=r()>.45?0xff8e25:r()>.6?0xf5dd74:0xcf3862
 for(let j=0;j<12;j++){
  const a=angle+j*2.39996
  const root=offset(p,a,size*r()*.43,-.09)
  const length=size*(.51+r()*.64)
  const tip=offset(root,a,length*.49,length)
  const vivid=palette[Math.floor(r()*palette.length)]
  b.tri(offset(root,a+1.57,.17*size,0),offset(root,a-1.57,.16*size,0),tip,0x34442a,0x566928,vivid)
  if(flowers&&j%2===0){
   const wing=.105*size
   b.tri(shift(tip,-wing,0,0),shift(tip,wing,0,0),shift(tip,0,wing*1.6,0),petal,petal,0xffdc96)
   b.tri(shift(tip,0,0,-wing),shift(tip,0,0,wing),shift(tip,0,wing*1.6,0),petal,petal,0xffe8af)
  }
 }
}

// A dark outcrop, a broken seam of younger stone and ochre upper crust,
// all cut to the same contour as the planted shoulder.
const falloff=(k:number,d:number)=>k>0?smooth((d-425)/24)*(1-smooth((d-566)/24)):0
function escarpment(b:Cell,l:Link,s:number){
 const heights=[.0,.117,.152,.36,.41,.423,.79,.828,1]
 const tones=[0xab8769,0x996d4b,0x75534a,0x9c765f,0xb49676,0x725046,0x61463a,0x835f4b,0x59453e]
 b.rock.grid(3,heights.length-1,(u,w)=>{
  const j=Math.round(w*(heights.length-1)),level=heights[j]
  const distance=l.start+l.length*u
  const lip=local(l,u,s*lerp(22.5,14.4,falloff(s,distance)))
  const p=shift(lip,s*level*(1.45+.5*Math.sin(distance*.35+j*1.24)),-level*(lip.y+7),level*.49)
  return [p,l.start+l.length*u,p.y,tones[j]]
 },s>0)
}

export function landscape(b:Cell,l:Link,r:RNG){
 const n=Math.max(3,Math.round(l.length/1.46))
 for(const k of [-1,1]){
  const line=[6.88,7.14,7.65,8.66,9.97,11.49,13.05,14.4,18.67,22.5]
  b.grass.grid(line.length-1,n,(u,f)=>{
   const s=l.start+l.length*f
   const x=k*lerp(line[Math.round(u*(line.length-1))],lerp(6.88,14.4,u),falloff(k,s))
   return [local(l,f,x),x,s,dark(lerp(.75,1,smooth(u*3))-.07*Math.cos(.204*s+u*3))]
  },k<0)
  escarpment(b,l,k)
  const cut=k<0&&l.start>55&&Math.sin(.039*l.start+.73)>-.45
  const rocky=cut||l.surface!=='asphalt'
  const nearStart=l.start<60
  for(let i=0;i<(nearStart?7:rocky?5:2);i++){
   const f=r(),x=k*(9.5+r()*3.77)
   const p=local(l,f,x)
   const size=.36+r()*(cut?1.817:.75)
   if(rocky||i===0){
    stone(b.rock,p,r,size,size*(cut?.926:.61),k>0)
    if(cut&&i%2)stone(b.rock,shift(p,k*.84,.39,.31),r,size*.77,size*.899,true)
   }
   else rosette(b.tuft,p,r,.53+r()*.55)
  }
  for(let i=0;i<(nearStart?21:9);i++){
   const f=r(),x=k*(7.62+r()*3.44),p=local(l,f,x)
   const scale=.26+r()*(cut?.63:nearStart?1.14:.69)
   if(i%4===0)rosette(b.tuft,p,r,scale)
   else wild(b.groundCover,p,r,scale,i%3===2)
  }
  // Shoulder chips are deliberately below tire contact tolerance.
  for(let i=0;i<(l.bend?4:9);i++){
   const x=k*(5.373+r()*1.2),f=r(),p=ribbonPoint(l,f,x,l.bend?.045:.017)
   const radius=.013+r()*.057
   stone(b.groundCover,p,r,radius,radius*.48,k===-1)
  }
 }
}
