import * as T from 'three/webgpu'
import {Batch,generator} from '../../art/world/kit'
import {Ribbon} from '../../art/world/ribbon'
import {v} from '../../world/streets'
import type {PlateauRoad,Section} from '../geometry'
import {bounds,Field} from './terrain'
import {offset} from '../geo/ribbon'

const steel=0x194858,rust=0xba492a,gilt=0xffb248,stone=0xbba380
const smooth=(x:number)=>{const u=Math.min(1,Math.max(0,x));return u*u*(3-2*u)}

/** A stream crosses the old service right-of-way obliquely. Its bend and
 * grade are chosen from the actual road and the catchment is claimed
 * before the city lot allocator can populate it with buildings. */
export function crossing(field:Field,f:PlateauRoad,root:T.Group,palette:{paint:T.Material;fixtures:T.Material}){
 const span=f.sections.filter(q=>q.span)
 if(span.length<5)return
 const leg=field.leg,rows=f.sections,landing=f.landing??span[Math.floor(span.length*.67)]
 const centre=span[Math.floor(span.length*.52)].p
 const side=Math.sign(centre.x-leg.pickup.x)||1
 const rand=generator(((leg.seed??42)*53+leg.index*9327)^Math.floor(centre.x))
 const phase=rand()*5,reach=43+rand()*11
 const waterY=('p' in landing?landing.p.y:landing.y)-14
 const left=rand()>.5?1:-1
 const bend=(x:number)=>centre.z-x*.59+6*Math.sin(x*.079+phase)
 const bed=(x:number)=>waterY-.064*x-.93*smooth((x-9)/5)
 const half=(x:number)=>(9+1.85*Math.sin(x*.124+phase)+2.7*Math.cos(x*.088))*(1-.95*smooth((Math.abs(x)-reach+7)/15))
 const stream=(x:number,w:number,lift=0)=>v(centre.x+side*x,bed(x)+lift,bend(x)+w*half(x))
 for(let x=-reach;x<=reach;x+=2){
  const p=stream(x,0)
  field.claim(p.x,p.z,2,half(x)+1,p.y-2)
 }
 const group=new T.Group()
 group.name='Creek • '+f.name
 const water=new Ribbon(),stones=new Batch(),steelwork=new Batch()
 // Deep pool, shallow turquoise edges, whitewater over the sill.
 water.grid(9,80,(u,t)=>{
  const x=(t*2-1)*(reach+8),w=u*2-1
  const p=stream(x,w,Math.sin(t*96+u*19)*.035-2.5*smooth((Math.abs(x)-reach)/8))
  const shade=leg.theme==='snow'?0x9abfc6:Math.abs(w)>.75?0x599889:Math.abs(w)>.42?0x217e82:0x13596b
  return [p,p.x,p.z,shade]
 },side<0)
 for(let i=0;i<84;i++){
  const x=(rand()*2-1)*reach,w=rand()*1.55-.775
  const a=stream(x,w,.08),b=stream(x+.45+rand()*2.2,w+.034,.08)
  stones.beam(a,b,.035,0x9bd5bf,.084)
 }
 for(const sign of [-1,1]){
  for(let i=0;i<=52;i++){
   const x=(i/26-1)*reach
   const q=stream(x,sign*(.97+rand()*.22),-.5)
   const r=.9+rand()*2.65
   stones.piece(q,r*1.6,r*.89,r*1.2,i%3?0x736957:0x9a917c,rand(),.26,rand()*.41,'geo')
   if(i%3===0){
    const p=stream(x,sign*.91,.02)
    stones.piece(p,1.5,.4,.8,0x5c6255,rand(),.03,.08,'geo')
    stones.beam(stream(x-.79,sign*.87,.055),stream(x+.9,sign*.83,.06),.074,0xd4e3d0,.17)
   }
  }
 }
 // The headwater emerges from a tumble of boulders. Both banks
 // converge before the surface descends into the downstream culvert.
 for(const end of [-1,1]){
  const x=reach*end
  for(let j=-6;j<=6;j++){
   const p=stream(x+end*(2+rand()*2),j*.24)
   const r=2.2+rand()*2.1
   stones.piece(p,r,r*(end<0?1.62:.78),r*1.24,j%3?0x88745d:0x665b50,rand(),.35,rand(),'geo')
   if(end<0&&j%2===0){
    const from=stream(x,j*.11,1.1+rand()),to=stream(x+3,j*.112,.09)
    stones.beam(from,to,.45,0x9dcbd1,.86)
    stones.beam(to,stream(x+6,j*.124,.08),.08,0xe3efd8,.65)
   }
  }
 }
 // Keep large trees and end scenery away from ALL routes, including
 // neighboring hairpins and the next spur on mirrored blocks.
 const clear=(x:number,z:number,r:number)=>(leg.features as PlateauRoad[]).every(road=>
  road.sections.every(a=>(a.p.x-x)**2+(a.p.z-z)**2>(a.width/2+r+2)**2))
 const details=()=>{
  for(let i=0;i<48;i++){
   const x=(rand()*2-1)*reach
   const p=stream(x,(i%2?-1:1)*(1.55+rand()*1.48))
   if(!clear(p.x,p.z,3))continue
   p.y=field.at(p.x,p.z)-.4
   const h=3+rand()*6
   const a=stones.local(p,rand()*6)
   a.piece(0,h*.45,0,h*.065,h, .36,0x544537,0,0,.05,'barrel')
   for(let j=-1;j<=1;j++)a.piece(j*h*.17,h*(1-.11*Math.abs(j)),rand()-.5,h*.45,h*.46,h*.52,
    leg.theme==='snow'?0xc5d7d3:j===1?0x498654:0x285845,rand(),.1,.17,'geo')
   field.claim(p.x,p.z,2.7)
  }
  // An open-web girder and paired masonry bents carry the old street.
  let next=-1
  for(let i=0;i<rows.length-1;i++){
   const a=rows[i],b=rows[i+1]
   if(!a.span||!b.span)continue
   const pier=a.s>next&&a.span>.65
   if(pier)next=a.s+19
   for(const k of [-1,1]){
    const at=(q:Section,h:number,off=0)=>offset(q,k*(q.width/2+off),h)
    steelwork.beam(at(a,-.15),at(b,-.15),.24,rust,.28)
    steelwork.beam(at(a,-1.74),at(b,-1.74),.23,steel,.29)
    steelwork.beam(at(a,i%2?-.23:-1.72),at(b,i%2?-1.72:-.23),.18,rust)
    const ha=a.arch??0,hb=b.arch??0
    if(ha+hb>.01){
     const top=at(a,1.1+ha,.12),end=at(b,1.1+hb,.12)
     steelwork.beam(top,end,.32,rust,.4)
     steelwork.beam(at(a,1.24+ha,.12),at(b,1.24+hb,.12),.065,gilt,.33)
     if(ha>.01)steelwork.beam(at(a,.91,.1),top,.115,rust)
     if(ha+hb>1){
      steelwork.beam(at(a,.94,.16),end,.135,rust)
      steelwork.beam(at(b,.94,.18),top,.115,steel)
      steelwork.piece(top,.37,.46,.48,rust)
     }
    }
    if(!pier)continue
    const p=at(a,0,-.68),base=Math.min(p.y-3,field.at(p.x,p.z)-.76)
    const y=p.y-base
    // Paired stone piers with battered bases, strut brackets and
    // transverse ties. The lower piers occasionally stand in the creek.
    const angle=Math.atan2(a.right.z,a.right.x)
    steelwork.piece(v(p.x,base+y*.5-.68,p.z),1.84,y,2.26,stone,angle)
    steelwork.piece(v(p.x,base+y*.16,p.z),2.32,y*.36,2.74,0x887761,angle)
    steelwork.piece(v(p.x,base+.68,p.z),2.9,2.85,3.36,0x625f53,angle)
    for(const t of [1.13,1.98])steelwork.piece(at(a,-t,-.68),2.35,.36,2.8,0xe2c49a,angle)
    const knee=at(a,-Math.min(y*.67,6),-.68)
    for(const direction of [-1,1]){
     const q=rows[i+direction*2]
     if(q?.span)steelwork.beam(knee,at(q,-1.24,-.68),.65,0xa18b72,.85)
    }
    if(k===left&&y>8){
     const far=at(a,-Math.min(6,y*.60),-a.width+.68)
     steelwork.beam(knee,far,.58,0x866e59,1.05)
     steelwork.beam(knee,at(a,-1.12,-a.width*.5),.68,stone,.98)
     steelwork.beam(far,at(a,-1.12,-a.width*.5),.68,stone,.98)
    }
    const lamp=at(a,0,.35)
    const l=steelwork.local(lamp,Math.atan2(a.right.z,a.right.x))
    l.piece(0,1.1,0,.47,2.55,.56,steel)
    for(const h of [.32,1.18,2.16])l.piece(0,h,0,.55,.12,.66,gilt)
    l.piece(0,2.69,0,.48,.63,.51,0xffe8a5)
    l.piece(0,3.04,0,.72,.14,.72,rust)
    if(k===left)steelwork.beam(at(a,-.91),at(a,-.91,-a.width),.62,steel,.86)
   }
  }
  const surface=water.mesh('Tidal creek',palette.paint)
  if(surface)group.add(surface)
  group.add(stones.mesh('Rapids and banks',palette.fixtures),steelwork.mesh('Trestle and lanterns',palette.fixtures))
  bounds(f.guide,group,leg.pickup.z,72);root.add(group)
 }
 return details
}
