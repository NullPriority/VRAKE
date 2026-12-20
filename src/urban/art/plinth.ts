import {Shop,type Pt,trim,shade,pine,leaf,brass,snow,steel,both} from './detail'
import type {Parcel} from './parcels'

/** Stepped, weather-toned walls around a narrower base. Recesses and
 * strips at the foot of each terrace read as contact occlusion at distance. */
export function terraces(a:Shop,p:Parcel,alpine:boolean){
 const {size,use}=p
 const industrial=use==='freight'
 const masonry=industrial?0x6e7076:alpine?0x696777:0x9b7963
 const stone=industrial?0x626569:alpine?0xceE3ed:0xbcb29d
 const extent=use==='villa'?16.6:use==='wheel'?12.65:use==='market'?14:use==='clock'?11.1:use==='freight'?21.5:use==='resort'?13.85:15.2
 const D=use==='market'?11.6:use==='wheel'?6:use==='resort'?11.43:extent
 a.box(0,-8.6,0,extent*2,20.76,D*2,masonry)
 const wall=(f:Shop,span:number,d:number,i:number)=>{
  const apron=Math.max(.1,size-d-.52)
  const front=i===0
  const offset=i%2?Math.min(apron,1.4):Math.min(apron,2)
  const z=d+offset/2
  f.box(0,-3.23,z,span*2,10.02,offset,stone)
  f.box(0,1.81,d+.11,span*2,.04,.22,0x64584c)
  f.box(0,.86,d+offset,span*2,.36,.23,masonry)
  const gap=front&&!industrial?3.9:0
  if(!industrial){
   for(const k of both){
    const w=span-gap
    f.box(k*(gap+w/2),1.91,d+offset,w,.38,.32,alpine?snow:0xd3c2a3)
    f.box(k*(gap+w/2),2.17,d+offset-.06,w-.24,.5,.73,alpine?0xc2dbee:pine)
   }
  }
  if(apron-offset<.28)return
  // Each side gets a different lower garden. Steps meet the street-level
  // apron at the front. No diagonal corners hover above the grade.
  const z1=d+offset,w=apron-offset
  for(const k of both){
   const section=span-gap
   const width=section*(i%2?.79:.97),x=k*(span-width/2)
   const outer=z1+w*.46
   f.box(x,-5.46,outer,width,12.05,w*.93,masonry)
   f.box(x,.59,outer,width+.12,.28,w*.94,alpine?snow:0x767d41)
   f.box(x,.81,z1+w*.91,width,.41,.63,alpine?0xeefaff:leaf)
   f.box(x,.68,z1+.16,width,.13,.43,0x463f36)
   for(const frac of [.16,.5,.82]){
    const x0=x+width*(frac-.5)
    f.box(x0,-2.68,z1+w*.93,.45,6.87,.44,stone)
   }
   if(w>2.2){
    const h=3.2+2*Math.abs(Math.cos(x*.38+i))
    f.round(x,.73,outer,1.03,.22,h,alpine?0x26515a:pine,7)
    if(alpine)f.round(x,1.6,outer,.92,.14,h-.7,snow,7)
   }
  }
 }
 wall(a,extent,D,0)
 wall(a.side(0,0,0,Math.PI),extent,D,2)
 for(const k of both)wall(a.side(0,0,0,k*Math.PI/2),D,extent,1)
 if(!industrial){
  const start=D+Math.min(2,size-D-.52),end=size-.3
  for(let i=0;i<6;i++){
   const step=(end-start)/6,h=1.82-.18*(i+1)
   a.box(0,h-2,start+step*(i+.5),7.75,4,step+.02,stone)
   a.box(0,h,start+step*(i+.95),7.69,.039,.049,trim)
  }
  for(const k of both){
   a.box(k*3.89,1.26,(start+end)/2,.36,1.91,end-start,masonry)
   a.box(k*3.89,2.29,(start+end)/2,.43,.18,end-start,stone)
   a.box(k*3.89,3.36,end-.25,.12,2.13,.12,shade)
   a.box(k*3.89,4.44,end-.25,.42,.58,.42,brass)
   a.box(k*3.89,4.74,end-.25,.53,.12,.53,steel)
  }
 }
}

/** Last metres of the approach between the promenade and public sidewalk. */
export function access(a:Shop,p:Parcel,alpine:boolean){
 const q=p.access
 if(!q)return
 const x=p.p.x-q.x,z=q.z-p.p.z
 const count=Math.max(5,Math.ceil(Math.abs(x)/2))
 const industrial=p.use==='freight'
 const stone=industrial?0x545665:alpine?0xc2d6e3:0xb49778
 const point=(j:number,w:number):Pt=>{
  const t=j/count
  return [x*t,(industrial?1.93:.81)*(1-t)+(q.y-p.p.y+.1)*t,z+w]
 }
 for(let j=0;j<count;j++){
  const from=point(j,0),to=point(j+1,0)
  const A=(w:number)=>a.at(...point(j,w)),B=(w:number)=>a.at(...point(j+1,w))
  a.d.quad(A(-1.73),B(-1.73),B(1.73),A(1.73),stone)
  for(const k of both){
   const u=point(j,2*k),v=point(j+1,2*k)
   a.d.quad(a.at(u[0],u[1]-7,u[2]),a.at(...u),a.at(...v),a.at(v[0],v[1]-7,v[2]),0x745d50)
   a.d.quad(A(1.73*k),B(1.73*k),B(2*k),A(2*k),industrial?brass:trim)
  }
  if(j%2===0)a.beam([from[0],from[1],z-1.7],[from[0],from[1],z+1.7],.044,shade)
  if(industrial)a.beam(from,to,.08,brass)
  if(!industrial&&Math.abs(from[0])>p.size+1.5&&j%3!==1){
   const k=j%3?1:-1
   const [cx,cy,cz]=point(j,1.53*k)
   a.box(cx,cy+.23,cz,1.07,.48,.78,0x815446)
   const high=Math.abs(Math.sin(cx+cz))
   a.round(cx,cy+.42,cz,.53,.29,1+high,alpine?0x35615e:leaf,6)
   if(alpine)a.round(cx,cy+.98,cz,.48,.18,.78+high,snow,6)
  }
 }
}
