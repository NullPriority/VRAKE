import {Turf} from './turf'
import * as T from 'three/webgpu'
import type {EndlessStage} from '../../world/endless'
import type {PlateauRoad,Section} from '../geometry'
import type {Streetscape} from '../../art/world/modules/surfacing'
import {Batch,generator} from '../../art/world/kit'
import {Ribbon} from '../../art/world/ribbon'
import {v} from '../../world/streets'
import {District} from '../../scenery/mesh'
import {shopFront} from '../../art/world/endless/blocks'
import {walkEdge as lip,curbHeight,edgeWidth,offset} from '../geo/ribbon'
import {Field,bounds} from './terrain'

const ink=0x153647,cream=0xffedc5
const hues={shared:0x40afa6,fast:0xff5344,safe:0x4fa3f7,stunt:0xffbe29}
const edge=(m:Section,side:number)=>offset(m,side*edgeWidth(m,side))
const offsetPoint=(m:Section,k:number,h:number)=>{
 const a=edge(m,k)
 return v(a.x-k*m.right.x*.07,a.y+h,a.z-k*m.right.z*.07)
}
const heading=(m:Section)=>Math.atan2(m.right.z,m.right.x)
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

/** Roadside visual cues are placed from the same stations as collision. */
function highway(f:PlateauRoad,b:Batch){
 for(let i=1;i<f.sections.length-1;i++){
  const q=f.sections[i],next=f.sections[i+1],prev=f.sections[i-1]
  const at=(x:number,y=0)=>v(q.p.x+x*q.right.x,q.p.y+x*q.right.y+y,q.p.z+x*q.right.z)
  if(q.median){
   const side=Math.sign(q.median)
   if(i%2===0){
    const a=b.local(at(side*(q.drive*.5+.12)),heading(q))
    const h=Math.abs(q.median)>.22?.88:.06
    a.piece(0,h,0,.52,.09,.52,0x363532)
    a.piece(0,h+.37,0,.46,.74,.46,0xfe571c,0,0,0,'cone')
    a.piece(0,h+.4,0,.27,.115,.27,cream,0,0,0,'barrel')
   }
   if(!prev.median||!next.median){
    const a=b.local(at(0,.087),heading(q))
    a.piece(0,0,0,.39,.06,.39,0x3c3d3a)
    for(let j=0;j<5;j++)a.piece(0,.08+.145*j,0,.105,.145,.105,j%2?cream:0xf46920,0,0,0,'barrel')
   }
  }
  if(f.type!=='cut')continue
  for(const side of [-1,1]){
   const x=side*q.width/2
   if(q.p===f.landing){
    // Cargo on the raised shoulder leaves the full tire path usable. Two stacks
    // loosely frame the shorter ideal landing zone on the asphalt.
    const a=b.local(at(x-side*.58,.09),heading(q))
    for(let j=0;j<2;j++){
     const h=j*1.21+.6
     a.piece(0,h,0,1.25,1.18,1.23,j?0xca883a:0xad6828)
     for(const y of [-.48,.48])a.piece(0,h+y,0,1.31,.14,1.29,0xf7c780)
     for(const k of [-.51,.51])a.piece(k,h,0,.13,1.18,1.29,0xf4bd66)
     a.piece(0,h,.637,.89,.16,.053,cream,0,0,.75)
     a.piece(0,h,.642,.89,.16,.061,cream,0,0,-.75)
    }
   }
  }
 }
}
// Preserve one mesh per material while yielding between triangle batches.
const batchPoints=3600
export function streetJobs(s:EndlessStage,f:PlateauRoad,root:T.Group,paint:Streetscape){
 const pending=buildStreet(s,f,root,paint)
 const points=f.decks.reduce((n,d)=>n+d.points.length,0)
 return Array.from({length:Math.floor(points/batchPoints)+1},()=>()=>{pending.next()})
}
export function street(s:EndlessStage,f:PlateauRoad,root:T.Group,paint:Streetscape){
 for(const job of streetJobs(s,f,root,paint))job()
}
function* buildStreet(s:EndlessStage,f:PlateauRoad,root:T.Group,paint:Streetscape){
 const deck=new Ribbon(),pad=new Ribbon(),marks=new Ribbon(),props=new Batch()
 const uv:number[]=[]
 const garden=new Turf(811+f.sections.length*17+s.index)
 for(const bed of f.lawns??[])garden.bed(pad,...bed)
 let processed=0
 for(const d of f.decks){
  const target=d.role==='paving'?deck:d.role==='paint'?marks:pad
  const color=target===deck?0xffffff:d.color??0xb8ada3
  for(let i=0;i<d.points.length;i+=3){
   if(processed===batchPoints){processed=0;yield}
   processed+=3
   const p=d.points[i],q=d.points[i+1],r=d.points[i+2]
   if(target!==deck){target.tri(p,q,r,color);continue}
   const start=deck.pos.length/3
   for(const x of [p,q,r]){
    deck.add(x,x.x,-x.z,color)
    if(s.theme!=='city'){
     let best=Infinity,delta=0,half=1
     for(const m of f.sections){
      const dx=x.x-m.p.x,dz=x.z-m.p.z,d=dx*dx+dz*dz
      if(d>=best)continue
      best=d;delta=dx*m.right.x+dz*m.right.z;half=m.drive*.5
     }
     uv.push(delta,Math.min(1,Math.abs(delta)/half))
    }
   }
   deck.index.push(start,start+1,start+2)
  }
 }
 const group=new T.Group()
 group.name=f.name
 garden.add(group,paint.concrete)
 const m=deck.mesh('Coated ribbon',paint.asphalt,true)
 if(m){
  if(uv.length)m.geometry.setAttribute('uv1',new T.Float32BufferAttribute(uv,2))
  group.add(m)
 }
 const plaza=pad.mesh('Promenade',paint.concrete,true)
 const strip=marks.mesh('Markings',paint.paint)
 if(plaza)group.add(plaza)
 if(strip)group.add(strip)
 for(const b of f.boxes??[])if(b.color!==0x968478)props.piece(b.p,b.size.x,b.size.y,b.size.z,b.color,-(b.yaw??0),b.pitch,b.roll)
 highway(f,props)
 if(f.boxes?.length)group.add(props.mesh('Parapets',paint.fixtures))
 bounds(f.guide,group,s.pickup.z,60)
 root.add(group)
}

function lantern(b:Batch,p:ReturnType<typeof v>,h:number,k:number,accent:number){
 const {piece,at}=b.local(p,h)
 piece(0,.67,0,.39,1.73,.39,ink,0,0,0,'barrel')
 piece(0,3.22,0,.15,6.43,.15,0x526271,0,0,0,'barrel')
 for(const y of [1.5,5.85,6.29])piece(0,y,0,.25,.11,.25,0xffc466)
 b.beam(at(0,5.5,0),at(-k*.91,6.36,0),.09,ink)
 piece(-k*.95,6.35,0,2,.13,.15,ink)
 piece(-k*1.84,6.32,0,.92,.21,.49,ink)
 piece(-k*1.84,6.18,0,.82,.1,.37,0xffeabc)
 piece(-k*.59,4.28,0,1.04,2.35,.065,accent)
 for(const y of [3.08,5.48])piece(-k*.56,y,0,1.24,.08,.114,ink)
 for(const y of [3.63,4.19,4.75])for(const j of [-1,1])
  b.beam(at(-k*.59,y+.16,-.055),at(-k*.59+j*.34,y-.07,-.055),.106,cream,.04)
}
function sign(b:Batch,p:ReturnType<typeof v>,h:number,k:number,compact=false){
 const {piece,at}=b.local(p,h+.36*k)
 if(compact){
  // On the narrow chute, keep the turn boards close to the rail.
  piece(0,1.23,0,.08,.66,.08,0x565146)
  piece(0,1.59,0,.79,.78,.085,cream)
  piece(0,1.59,-.055,.73,.72,.035,ink)
  for(const y of [-1,1])b.beam(at(.21*k,1.59+.27*y,-.084),at(-k*.18,1.59,-.084),.142,0xffc032,.032)
  return
 }
 piece(0,1.28,0,.118,2.64,.12,0x565146)
 piece(0,2.23,0,1.69,1.76,.14,0xffffcc)
 piece(0,2.23,-.092,1.58,1.65,.055,ink)
 for(const y of [-1,1])b.beam(at(.47*k,2.23+.62*y,-.133),at(-k*.41,2.23,-.133),.34,0xffc032,.045)
 piece(0,1.12,0,.46,.13,.15,0xea4c15)
}

export function lotClear(s:EndlessStage,x:number,z:number,span:number,depth:number){
 const reach=Math.hypot(span*.5+1,depth*.5+2.4)
 for(const f of s.features as PlateauRoad[]){
  if(f.type!=='cut'&&f.type!=='cross')continue
  for(const q of f.sections){
   // Cross sections are sampled at most 3 m apart. Reserve the full
   // end cap too so the next row cannot mask the advance sightline.
   if((x-q.p.x)**2+(z-q.p.z)**2<(reach+q.width*.5+1.5)**2)return false
  }
 }
 return true
}

export function promenade(s:EndlessStage,f:PlateauRoad,root:T.Group,palette:Streetscape,buildings:T.Material,field:Field){
 const t=f.sections,rng=generator((s.index*32533+73*f.guide.length)^91)
 // Continue the terraces on the outside of gentler turns. Reserve
 // cross streets, branching mouths and the water's edge for sightlines.
 const faces=t.map((p,i)=>{
  if(f.type!=='main'&&f.type!=='out'||p.flare||p.shop||p.width>23||p.median||p.s<18||t.at(-1)!.s-p.s<18)return 0
  const nearby=t.slice(Math.max(0,i-4),i+5)
  if(nearby.some(q=>!q.leftWall||!q.rightWall||q.width>24))return 0
  const bend=turn(heading(nearby.at(-1)!)-heading(nearby[0]))
  if(Math.abs(bend)>.54)return 0
  const flank=Math.sin((s.seed??42)*.47+s.index+p.s/47)>0?1:-1
  return Math.abs(bend)>.04?-Math.sign(bend):flank
 })
 const next=[0,0],until=[0,0],jobs:Array<()=>void>=[]
 for(let start=0;start<t.length-1;start+=32)jobs.push(()=>{
  const group=new T.Group(),shell=new District(),detail=new District(),sides=new Ribbon(),hardware=new Batch()
  const stop=Math.min(t.length-1,start+32)
  const range=t.slice(start,stop+1).map(m=>m.p)
  let any=false
  for(let j=start;j<stop;j++){
   const a=t[j],b=t[j+1],yaw=heading(a)
   const change=turn(heading(t[Math.min(t.length-1,j+3)])-heading(t[Math.max(j-1,0)]))
   for(const k of [-1,1]){
    const l=edge(a,k),r=edge(b,k)
    if(a.span||b.span)continue
    // Cover grade changes with only one skin. The baked side wall
    // already extends eight metres below the deck.
    const lower=(q:typeof l)=>v(q.x,Math.min(q.y-8.01,field.at(q.x,q.z)-5),q.z)
    const top=(q:typeof l)=>v(q.x,q.y-7.998,q.z)
    const tint=j%4===0?0x81766c:0x807265
    sides.tri(top(l),top(r),lower(r),tint,tint,0x483d37)
    sides.tri(top(l),lower(r),lower(l),tint,0x483d37,0x483d37)
    if(k<0?!a.leftWall:!a.rightWall)continue
    const span=Math.hypot(r.x-l.x,r.z-l.z)
    if(span<1)continue
    const slot=k<0?0:1
    const h=Math.atan2(r.x-l.x,l.z-r.z)
    const p=v((l.x+r.x)/2,(l.y+r.y)/2,(l.z+r.z)/2)
    // Leave the approach sightline to the neighborhood name unobstructed.
    if(a.s>=next[slot]&&!(f.type==='finish'&&k>0&&a.s>50)){
     if(change*k<-.29){
      const compact=f.type==='cut'&&f.branch==='fast'
      sign(hardware,p,h,k,compact);any=true;next[slot]=a.s+(compact?9:5)
     }else if(a.s>9&&t.at(-1)!.s-a.s>16&&f.type!=='cut'&&f.type!=='cross'){
      lantern(hardware,p,h,k,hues[f.branch]);any=true;next[slot]=a.s+31
     }
    }
    if(!a.shop){
     // Black rub rail and white marker blocks on the outside of bends.
     if(j%2===0){
      const x=(m:Section,h:number)=>offsetPoint(m,k,h)
      hardware.beam(x(a,.61),x(b,.61),.071,0x535554)
      hardware.beam(x(a,.79),x(b,.79),.051,hues[f.branch])
      if(j%4===0)hardware.piece(x(a,.82),.12,.22,.26,0xffecae,h)
      any=true
     }
     // Contraction joints and curb scuppers.
     const section=(m:Section,w:number)=>offset(m,k*w,curbHeight(m,k)+.022)
     if(j%2===0&&edgeWidth(a,k)-lip(a,k)>.59)hardware.beam(section(a,lip(a,k)+.37),section(a,edgeWidth(a,k)-.12),.025,0x847564)
     // Inlets are inlaid into the lower bevel, on the exact two
     // triangles used by the curb face. No level box above a slope.
     if(j%7===1&&Math.min(curbHeight(a,k),curbHeight(b,k))>.105&&
       Math.min(edgeWidth(a,k)-lip(a,k),edgeWidth(b,k)-lip(b,k))>.49){
      const corner=(m:Section,u:number)=>offset(m,k*(lip(m,k)+u*.16),u*.65*curbHeight(m,k)+.018)
      const A=corner(a,0),B=corner(a,1),C=corner(b,0),D=corner(b,1)
      const at=(u:number,t:number,depth:number)=>{
       const m=u+t<=1?A:D,n=u+t<=1?B:C,o=u+t<=1?C:B
       const U=u+t<=1?u:1-u,T=u+t<=1?t:1-t
       return v(m.x+U*(n.x-m.x)+T*(o.x-m.x),m.y+U*(n.y-m.y)+T*(o.y-m.y)+depth,m.z+U*(n.z-m.z)+T*(o.z-m.z))
      }
      const half=Math.min(.35,.54/Math.max(1,Math.hypot(A.x-C.x,A.z-C.z)))
      const inset=(u:number,w:number,t:number,z:number,d:number,color:number)=>{
       const p=at(u,.5+t*half,d),q=at(w,.5+t*half,d),r=at(u,.5+z*half,d),s=at(w,.5+z*half,d)
       sides.tri(p,q,r,color);sides.tri(q,s,r,color)
      }
      inset(.05,.95,-1,1,.003,0x605e53)
      inset(.15,.86,-.94,.94,.005,0x152126)
      for(let n=-4;n<=4;n++)inset(.13,.88,n*.203-.022,n*.203+.022,.008,0x79786b)
     }
    }
    if((!a.shop&&faces[j]!==k)||j<until[slot])continue
    let last=j+1
    while(last<t.length-1&&(t[last].shop||faces[last]===k)&&(k===1?t[last].rightWall:t[last].leftWall)&&t[last].s-a.s<6.2&&Math.abs(turn(heading(t[last])-yaw))<.19)last++
    until[slot]=last
    const tail=edge(t[last],k)
    const frontage=Math.hypot(l.x-tail.x,l.z-tail.z)
    const bearing=Math.atan2(tail.x-l.x,l.z-tail.z)
    const center=v((l.x+tail.x)/2,(l.y+tail.y)/2,(l.z+tail.z)/2)
    if(!a.shop&&frontage<4.3)continue
    if(frontage<3.7){
     const post=hardware.local(center,bearing)
     post.piece(0,1.27,0,.56,4.14,frontage+.1,0x8f816f)
     post.piece(0,3.39,0,.74,.2,frontage+.22,0xf9e3ac)
     for(const k of [-1,1])post.piece(0,1.4,k*(frontage/2-.08),.61,3.8,.18,0xcaa88a)
     any=true
     continue
    }
    {const h=bearing,p=center,span=frontage
    const isolated=!t[j-1]?.shop&&!t[last]?.shop
    const depth=6.74,high=(isolated?6.82:last-j<2?7.2:10.2)+Math.floor((isolated?2:3)*rng())*3.14
    const x=p.x+k*Math.cos(h)*(depth/2+.22),z=p.z+k*Math.sin(h)*(depth/2+.22)
    // A folded return, especially the retaining foot of a tall row,
    // can extend through a parallel shortcut even if its street face is
    // behind a legal barrier. Test the complete lot including eaves,
    // sill, planting and arcade piers before emitting any of its meshes.
    if(!a.shop&&(s.features as PlateauRoad[]).some(way=>way.sections.some(q=>{
     if(way===f&&Math.abs(q.s-a.s)<30)return false
     return (q.p.x-x)**2+(q.p.z-z)**2<(q.width*.5+6.4)**2
    })))continue
    if(!lotClear(s,x,z,frontage,depth)){
     if(!a.shop)continue
     // The physical jamb still deflects contact along the street side.
     // Show a slim stone parapet instead of an invisible shop collider.
     for(let i=j;i<last;i++){
      const a=edge(t[i],k),b=edge(t[i+1],k)
      const h=Math.atan2(b.x-a.x,a.z-b.z),span=Math.hypot(b.x-a.x,b.z-a.z)
      const pitch=Math.atan2(b.y-a.y,span),len=Math.hypot(span,b.y-a.y)+.09
      const at=(height:number)=>v((a.x+b.x)/2,(a.y+b.y)/2+height,(a.z+b.z)/2)
      hardware.piece(at(1.55),.38,3.88,len,0x947766,h,pitch)
      hardware.piece(at(3.61),.47,.24,len,0xe0c297,h,pitch)
     }
     any=true
     continue
    }
    const lots=Math.max(1,Math.round(span/6))
    for(let i=0;i<lots;i++){
     const offset=((i+.5)/lots-.5)*span
     const mid=v(x+offset*Math.sin(h),p.y+high*.5-1.5,z-offset*Math.cos(h))
     const w=span/lots
     const seat=hardware.local(v(mid.x,p.y-5.92,mid.z),h)
     const base=Math.max(11,p.y-field.at(x,z)+7,p.y-field.at(x+Math.cos(h)*k*depth*.5,z+Math.sin(h)*k*depth*.5)+7)
     seat.piece(0,3.95-base*.5,0,depth-.09,base+.1,w+.18,0x796653)
     if(base>13){
      seat.piece(k*(depth*.5-.02),-6.44,0,.57,base-6,w+.3,0x6c574b)
      // Recessed arcade and chamfered voussoirs break up blank foundations
      // when the player looks back uphill from a switchback.
      const radius=Math.min(w*.37,2.65),ax=k*(depth*.5+.79)
      const pt=(t:number,r:number,ex=0)=>seat.at(ax+ex*k,-5.8+Math.sin(t)*r,Math.cos(t)*r)
      for(let row=0;row<8;row++){
       const u=row*Math.PI/8,b=(row+1)*Math.PI/8-.014
       const color=row%2?0xb09779:0xad886c
       shell.quad(pt(u,radius),pt(u,radius+.49),pt(b,radius+.49),pt(b,radius),color)
       shell.tri(pt(0,0,-.03),pt(u,radius,-.03),pt((row+1)*Math.PI/8,radius,-.03),0x3f3d38)
      }
      seat.piece(ax-.11*k,-9.82,0,.17,8.05,radius*2,0x343638)
      for(const n of [-1,1])seat.piece(ax,-9.82,n*(radius+.22),.24,8.1,.42,0xb09779)
      for(let n=-2;n<=2;n++)seat.piece(ax+.03*k,-9,n*.65,.13,11,.1,0x504e41)
      for(const d of [-1,1])seat.piece(k*(depth*.5+.34),-5.6,d*(w/2-.32),.79,base-4.6,.79,0x99765b)
     }
     // The sides and backs are visible from another pass on switchbacks.
     // Stone battens, dark reveals and an ivy sill give those tall lifts depth.
     for(let i=0;i<4;i++){
      seat.piece(k*depth*.5,3.98-i*2.36,0,.28,.22,w+.27,i===0?0xe2ceb0:0x986d57)
      seat.piece(k*(depth*.5+.16),3.77-i*2.36,0,.16,.19,w+.14,0x4f453f)
     }
     for(const d of [-1,1])seat.piece(k*depth*.5,-.4,d*(w/2-.32),.49,8.72,.47,0x8b7c6f)
     if(base>12){
      for(const o of [-1,0,1]){
       const shrub=v(x+k*Math.cos(h)*4.2-o*Math.sin(h)*1.8,p.y-2.36+.32*o,z+k*Math.sin(h)*4.2+o*Math.cos(h)*1.8)
       hardware.piece(shrub,2.48,1.68,2.85,s.theme==='snow'?0x92b2bf:o===0?0x517340:0x435e39,h,0,0,'geo')
      }
     }
     any=true
     const wall={id:'facade',kind:'wall' as const,p:mid,q:{x:0,y:Math.sin(-h/2),z:0,w:Math.cos(h/2)},size:v(depth,high+3,w+.18)}
     shopFront(shell,wall,k,p.y,w,j+i,s.index,f.branch==='stunt',s.theme,j%7?0:k,detail,.48)
    }
    field.claim(x,z,Math.abs(Math.cos(h))*depth/2+Math.abs(Math.sin(h))*span/2,Math.abs(Math.cos(h))*span/2+Math.abs(Math.sin(h))*depth/2)
    }
   }
  }
  const edgeMesh=sides.mesh('Retaining courses',palette.concrete)
  if(edgeMesh)group.add(edgeMesh)
  if(any)group.add(hardware.mesh('Turn reflectors and lanterns',palette.fixtures))
  shell.add(group,buildings,'Shop row',true)
  if(detail.indices.length){
   const g=new T.Group(),lod=new T.LOD()
   detail.add(g,buildings,'Bay trim',true)
   const mesh=g.children[0] as T.Mesh
   lod.position.copy(mesh.geometry.boundingSphere!.center);g.position.copy(lod.position).negate()
   lod.addLevel(g,0);lod.addLevel(new T.Group(),110);group.add(lod)
  }
  bounds(range,group,s.pickup.z)
  root.add(group)
 })
 return jobs
}
