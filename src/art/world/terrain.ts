import {ribbonPoint,type Link} from '../../world/streets'
import type {V} from '../../contracts'
import {lerp,type Cell,type Ribbon,shift} from './ribbon'
import {bunch,cypress,outward,pine,undergrowth,type Seed} from '../../scenery/flora/plant'

const TAU=2*Math.PI
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
const tint=(r:number,g:number,b:number)=>Math.round(clamp(r)*255)*65536+Math.round(clamp(g)*255)*256+Math.round(clamp(b)*255)
const falloff=(k:number,d:number)=>k>0?smooth((d-425)/24)*(1-smooth((d-566)/24)):0

/** The broad contour is continuous in station. Only the road width inherits
 * banking. The shoulder above the harbor loses height to preserve the view. */
function elevation(s:number,x:number){
 const r=Math.abs(x)
 const blend=smooth((r-8.5)/9)
 const noise=.38*Math.sin(.48*s+.66*r)+.23*Math.sin(1.1*s-.93*r)+.37*Math.sin(.21*s)
 const response=x<0?2.55+1.32*Math.sin(s*.041):-.91+1.52*Math.sin(s*.027)
 const mound=.39*Math.sin(.134*s+r*.31)*Math.sin(.89*r)
 return -.168+.22*smooth((r-6.9)/1.08)+(noise+mound*.58)*smooth((r-8.2)/5.2)+response*blend
}
function local(l:Link,f:number,x:number){
 const s=l.start+l.length*f
 const p=ribbonPoint(l,f,x)
 const bank=lerp(Math.tan(l.bankA),Math.tan(l.bankB),f)
 p.y+=elevation(s,x)-bank*(x-Math.sign(x)*7)
 return p
}
export function verge(l:Link,f:number,side:number):V{
 const station=l.start+l.length*f
 return local(l,f,side*lerp(22.5,14.4,falloff(side,station)))
}
/** Shared waterline for the illumination, shore foam and headland layers. */
export function shore(l:Link,f:number,side:number,y=0):V{
 const station=l.start+l.length*f
 const lip=verge(l,f,side)
 const depth=Math.max(0,lip.y-y)
 const projection=(1-Math.exp(-depth*.18))*(2.53+1.57*Math.sin(.088*station)+.54*Math.cos(.27*station))
 const run=lerp(22.5,14.4,falloff(side,station))+projection*(1-.68*falloff(side,station))
 const p=ribbonPoint(l,f,side*run)
 p.y=y
 return p
}

const stations=[6.88,7.1,7.57,8.16,9.26,10.54,11.97,13.35,15.46,18.5,22.5]
const n=stations.length-1
/** Construct from one lattice. Every trunk, grass and rock then uses the
 * same triangle diagonal as the visible bank, including the pinched apex. */
export function slope(l:Link,k:number){
 const m=Math.max(3,Math.ceil(l.length/1.32))
 const row=Array.from({length:m+1},(_,j)=>{
  const s=l.start+l.length*j/m
  return stations.map((x,i)=>{
   const width=lerp(x,lerp(stations[0],14.4,i/n),falloff(k,s))
   return {x:width,p:local(l,j/m,k*width)}
  })
 })
 const clampStep=(f:number)=>Math.min(m-1,Math.floor(clamp(f)*m))
 const ground=(f:number,x:number):V=>{
  const j=clampStep(f),dz=clamp(f)*m-j
  let i=0
  const cut=(i:number)=>lerp(row[j][i].x,row[j+1][i].x,dz)
  while(i<n-1&&cut(i+1)<x)i++
  const u=clamp((x-cut(i))/(cut(i+1)-cut(i)))
  const a=row[j][i].p,b=row[j][i+1].p,c=row[j+1][i+1].p,d=row[j+1][i].p
  const cc=k<0?Math.max(0,u+dz-1):Math.min(u,dz)
  const bb=u-cc,dd=dz-cc,aa=1-dd-u
  const axis=(e:'x'|'y'|'z')=>a[e]*aa+b[e]*bb+c[e]*cc+d[e]*dd
  return {x:axis('x'),y:axis('y'),z:axis('z')}
 }
 function draw(b:Ribbon){
  b.grid(n,m,(u,f)=>{
   const {x,p}=row[Math.round(f*m)][Math.round(u*n)],s=l.start+l.length*f
   const wave=Math.sin(.109*s+.61*x)*.48+Math.cos(x*.78-s*.066)*.28+Math.sin(.41*s)*.24
   const wear=smooth((wave+.22)*1.3)
   const ao=(.68+.29*smooth((x-6.9)/2.38))*(.951+.042*Math.cos(s*.46-u))
   const color=tint(ao*(.71+wear*.33),ao*(1.03-wear*.087),ao*(.92-.086*wear))
   return [p,k*x,s,color]
  },k<0)
 }
 return {ground,draw,m}
}

/** Chipped ridge blocks. A warped elliptical cross-section and an inclined
 * bedding plane preserve large shapes across the close and middle distance. */
function outcrop(b:Ribbon,p:V,r:Seed,w:number,h:number,heading:number,small=false){
 const scale=1.12+r()*.64
 const slope=(r()-.46)*.36,tilt=(r()-.5)*.22
 const theta=TAU*r(),steps=small?6:9
 const xform=(x:number,y:number,z:number)=>shift(p,
   Math.cos(heading)*x+Math.sin(heading)*z,y,-Math.sin(heading)*x+Math.cos(heading)*z)
 const rows=small?[[-.73,1],[.32,1],[.76,.63],[.78,0]]:
   [[-.94,1],[.16,1],[.46,.94],[.52,.88],[.84,.8],[.94,.58],[1,.09],[1.004,0]]
 b.grid(steps,rows.length-1,(u,v)=>{
  const angle=TAU*u
  const [y,span]=rows[Math.round(v*(rows.length-1))]
  const profile=.88+.12*Math.sin(angle*2+theta)+.073*Math.sin(angle*5-theta)
  const x=Math.sin(angle)*profile*span
  const z=Math.cos(angle)*profile*span
  const height=y+x*slope+z*tilt+.051*Math.cos(angle*3+theta)*span
  const position=xform(w*(x-height*.124),height*h,w*(z*scale+.067*height))
  const fleck=.853+.081*Math.cos(theta+angle*2+v)
  const occlusion=(.51+.49*smooth((height+.32)*.82))*(v>.39&&v<.48?.71:1)
  const rgb=tint(fleck*occlusion,occlusion*(.71+.08*v),occlusion*(.68+.036*Math.sin(theta)))
  return [position,p.x+u*TAU*w,p.y+height*h,rgb]
 })
}

/** Keep a compact exposed-earth section along the difficult cuts. Breccia,
 * sediment and moss seams follow the same station coordinate across cells. */
function bed(b:Ribbon,l:Link,k:number,surface:ReturnType<typeof slope>){
 const table=[[0,-.47],[.017,.12],[.12,.37],[.26,.51],[.275,.67],[.51,1.06],[.66,1.11],[.72,1.32],[.88,1.35],[1,1.89]]
 const tint=[0x694236,0x7d513d,0xbb8f62,0x85523b,0x795238,0xd7b487,0xe7c899,0x90734c,0xaba870,0x77623a]
 b.grid(surface.m,table.length-1,(f,q)=>{
  const s=l.start+l.length*f,i=Math.round(q*(table.length-1))
  const [t,reach]=table[i],wave=Math.sin(s*.288-.17)
  const rise=(.84+.64*Math.sin(s*.084)+.38*wave)*smooth((s-48)/32)
  const a=surface.ground(f,9.88+.6*Math.cos(.268*s)+reach+.12*wave)
  const y=(1-t)*(.65*Math.sin(t*4+.4*s)+.49)*.21
  a.y+=(rise*t+y-.22)*smooth((1-t)*6)-.33*t**5
  return [a,s,a.y+t*.58,tint[i]]
 },k<0)
}

function escarpment(b:Ribbon,l:Link,k:number,m:number){
 const layers=[0,.032,.069,.211,.24,.255,.431,.675,.718,.752,1,1.1]
 const colors=[0x94805d,0xa78852,0xd9bb8d,0xac8468,0x856350,0x735044,0xb08b78,0xbfa28a,0xe0c2a2,0xb6a08d,0x776054,0x4e5147]
 b.grid(m,layers.length-1,(f,v)=>{
  const i=Math.round(v*(layers.length-1)),q=layers[i],s=l.start+l.length*f
  const lip=verge(l,f,k)
  const t=Math.min(q,1)
  const y=q>1?-7:lip.y*(1-t)
  const p=shore(l,f,k,y)
  const gore=Math.sin(t*Math.PI)*(.86+.31*Math.cos(.57*s+i*.44))
  p.x+=gore*k;p.z-=gore*(.95+.33*Math.sin(.47*s))
  return [p,s,p.y,colors[i]]
 },k>0)
}

export function landscape(b:Cell,l:Link,r:Seed){
 for(const k of [-1,1]){
  const surface=slope(l,k)
  surface.draw(b.grass)
  escarpment(b.rock,l,k,surface.m)
  if(k<0)bed(b.rock,l,k,surface)
  const s=l.start+.5*l.length
  const sunlit=k>0&&(s<201||(s>676&&s<856)||s>1352)
  const cuts=k<0&&s>57&&Math.sin(.038*s+.7)>-.29
  const pocket=smooth((Math.cos(.205*s+.64*k)+.48)/1.2)
  // Cluster the trees with deliberate breaks through the coastal sightlines.
  const treeZone=!sunlit&&s>18&&(Math.sin(.074*s+1.38*k)>.12||l.surface!=='asphalt')
  if(treeZone&&r()<.63){
   const f=.25+.5*r(),x=11.46+r()*.76
   const p=surface.ground(f,x)
   if(r()>.58){
    cypress(b.tuft,p,r,4.68+r()*4.96)
    if(l.length>5)cypress(b.tuft,surface.ground(f>.5?f-.35:f+.35,x-.36),r,4.95+r()*2.01)
   }else pine(b.tuft,p,r,4.73+r()*2.96)
  }
  const field=cuts||l.surface!=='asphalt'
  if(field||r()<.28){
   const f=r(),x=9.33+1.4*r(),size=(field?1.03:.58)+r()*.62
   outcrop(b.rock,surface.ground(f,x),r,size,size*(cuts?.88:.61),l.h)
   if(field)outcrop(b.rock,surface.ground(f>.5?f-.28:f+.28,x-.54),r,.53+r()*.27,.61,l.h,true)
  }
  const flower=Math.cos(.089*s+k*1.86)>.375
  for(let i=0;i<1+pocket*3;i++){
   const pos=surface.ground(r(),8.83+r()*3.12)
   undergrowth(b.tuft,pos,r,.68+r()*(sunlit?.67:1.34),flower&&i===0)
  }
  for(let i=0;i<6+Math.floor(2.1*l.length);i++){
   const x=7.83+r()*(i%5===0?6.54:2.46),p=surface.ground(r(),x)
   const tile=i%6===0&&flower?10+Math.floor(r()*3):i%4===0?13:i%3===0?14:8+i%2
   bunch(b.tuft,p,r,.47+r()*(.53+.33*pocket),tile)
  }
  // Small clipped scree on the non-driving side of the crash rail.
  for(let j=0;j<6;j++){
   const p=surface.ground(r(),7.59+r()*1.91),w=.057+r()*.15
   const a=outward(p,l.h,w,-.056),c=outward(p,l.h+2,w,-.051),d=outward(p,l.h+4,w,-.059)
   const peak=shift(p,0,w*.63,0)
   b.groundCover.tri(a,c,peak,0x5d463c,0x827063,0xb69977)
   b.groundCover.tri(c,d,peak,0x826858,0x564638,0xb7a087)
   b.groundCover.tri(d,a,peak,0x51493d,0x63534a,0x948473)
  }
 }
}
