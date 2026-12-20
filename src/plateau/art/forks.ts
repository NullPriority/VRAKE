import * as T from 'three/webgpu'
import type {PlateauRoad,Section} from '../geometry'
import type {Streetscape} from '../../art/world/modules/surfacing'
import type {EndlessStage} from '../../world/endless'
import {v} from '../../world/streets'
import {Batch,label} from '../../art/world/kit'
import {District} from '../../scenery/mesh'
import {workshop} from '../../urban/art/detail'
import {cable} from '../../urban/art/terraces'
import {Ribbon} from '../../art/world/ribbon'

const cream=0xffedd0,slate=0x2c4951,iron=0x172f3d,orange=0xffaf26
const colors={safe:0x73c8ff,fast:0xff6635,stunt:0xffc230}
function offset(a:Section,x:number,above=.043){
 return v(a.p.x+x*a.right.x,a.p.y+x*a.right.y+above,a.p.z+x*a.right.z)
}
function point(road:PlateauRoad,s:number){
 const rows=road.sections
 let j=rows.findIndex(p=>p.s>=s)
 if(j<=0)return rows[j===0?0:rows.length-1]
 const a=rows[j-1],b=rows[j],f=(s-a.s)/(b.s-a.s)
 const mix=(a:number,b:number)=>a+f*(b-a)
 return {...a,p:v(mix(a.p.x,b.p.x),mix(a.p.y,b.p.y),mix(a.p.z,b.p.z)),width:mix(a.width,b.width),drive:mix(a.drive,b.drive)}
}
/** A local curvature spike can also occur on a merge. Demand a sustained
 * change of heading in one direction, ending the sweep at a tangent or
 * inflection. Measure in metres so resampling does not alter warnings. */
export function hairpins(sections:Section[]){
 const turns:Array<{start:number;end:number;angle:number}>=[]
 let angle=0,start=0
 function close(end:number){
  if(Math.abs(angle)>Math.PI*2/3&&end-start<=130&&end-start>18)turns.push({start,end,angle})
  angle=0
 }
 for(let i=1;i<sections.length;i++){
  const a=sections[i-1],b=sections[i],p=a.right,q=b.right
  const delta=Math.atan2(p.x*q.z-p.z*q.x,p.x*q.x+p.z*q.z)
  if(Math.abs(delta)<.011*(b.s-a.s)||delta*angle<0)close(a.s)
  if(Math.abs(delta)<.011*(b.s-a.s))continue
  if(!angle)start=a.s
  angle+=delta
 }
 if(sections.length)close(sections.at(-1)!.s)
 return turns
}
export function forks(leg:EndlessStage,root:T.Group,palette:Streetscape){
 const roads=leg.features as PlateauRoad[],batch=new Batch(),strip=new Ribbon()
 const chart=(road:PlateauRoad,start:number,end:number,left:number,right:number,color:number,above=.055)=>{
  const a=point(road,start),b=point(road,end)
  strip.grid(1,1,(x,z)=>{
   const p=offset(z?b:a,x?right:left,above)
   return [p,p.x,-p.z,color]
  })
 }
 function stripes(f:PlateauRoad,s:number){
  const n=Math.floor(point(f,s).drive*.44)
  for(let i=-n;i<n;i++)chart(f,s,s+2.46,i*1.04,i*1.04+.56,cream,.084)
  const w=n*1.04
  chart(f,s-1,s-.62,-w,w,cream,.082)
 }
 const decor=new District()
 const rope=workshop(decor,v(0,0,0))
 const start=roads.find(f=>f.type==='start')!,finish=roads.find(f=>f.type==='finish')!
 for(const f of [start,finish]){
  const open=f===start
  stripes(f,open?37:57)
  for(const station of open?[49,61,73]:[27,43]){
   const m=point(f,station),x=m.width/2,h=9.5
   for(const side of [-1,1]){
    const p=offset(m,side*(x+.32),0)
    batch.piece(v(p.x,p.y+h/2,p.z),.184,h+.54,.184,iron)
    batch.piece(v(p.x,p.y+h,p.z),.4,.49,.4,orange,0,0,0,'lamp')
    batch.piece(v(p.x,p.y+2.46,p.z),.29,4.96,.29,slate)
   }
   cable(rope,[m.p.x-x,m.p.y+h,m.p.z],[m.p.x+x,m.p.y+h,m.p.z],false)
  }
  for(const k of [-1,1]){
   for(let i=0;i<f.sections.length-1;i++){
    const a=f.sections[i],b=f.sections[i+1]
    const t=(a.drive-22)/60,u=(b.drive-22)/60
    if(open?a.s<44:a.s>=60)continue
    for(const side of [-1,1]){
     const width=(v:number)=>k*(5.5+v*9.6+side*(v*3.4+.15))
     strip.grid(1,1,(x,z)=>{
      const p=offset(z?b:a,width(z?u:t)+x*.152,.067)
      return [p,p.x,-p.z,cream]
     })
    }
    if(i%2===0&&t>.22){
     const x=k*(5.5+t*9.6)
     strip.grid(1,1,(u,z)=>{
      const p=offset(z?a:b,x+k*(z?1:-1)*(t*3.3-.12)+u*.62,.062)
      return [p,p.x,-p.z,0xe0b66d]
     })
    }
   }
  }
  for(const r of leg.routes){
   const slot=r.via.reduce((a,b)=>Math.abs(a.z-leg.pickup.z+(open?90:650))<Math.abs(b.z-leg.pickup.z+(open?90:650))?a:b)
   const direction=Math.sign(slot.x-f.sections[open?0:f.sections.length-1].p.x)
   const x=(m:Section)=>direction*(m.drive-21)*.49
   if(open){
    // Pavement arrows sit beneath the dynamic fork badges. Create the
    // heads in transverse stations to follow the fan through the crest.
    for(const z of [54,78,99]){
     const start=point(f,z-4.3),tip=point(f,z+3.4)
     const value=(l:number,u:number)=>{
      const h=point(f,z+u),w=(u+4.3)/7.7
      return offset(h,x(start)+(x(tip)-x(start))*w+l,.143)
     }
     for(const k of [-1,1]){
      const tint=colors[r.risk]
      strip.tri(value(0,3.4),value(2.35*k,-.73),value(0,.91),tint)
      strip.tri(value(.48*k,-4.3),value(.48*k,1.88),value(0,1.88),tint)
      strip.tri(value(.48*k,-4.3),value(0,1.88),value(0,-4.3),tint)
     }
    }
   }
   for(let i=0;i<f.sections.length-1;i++){
    const a=f.sections[i],b=f.sections[i+1]
    if(i%3===0||(open?a.s<45:a.s>=51))continue
    strip.grid(1,1,(u,w)=>{
     const m=w?b:a,p=offset(m,x(m)+u*.18,.075)
     return [p,p.x,-p.z,colors[r.risk]]
    })
   }
  }
 }
 function gantry(f:PlateauRoad,s:number,panels:[number,string,string,number][],high=8.8){
  const a=point(f,s),h=Math.atan2(a.right.z,a.right.x),half=a.width*.5
  const {at,piece}=batch.local(a.p,h)
  for(const side of [-1,1]){
   const x=side*(half+.11)
   piece(x,high*.5,0,.35,high+1.3,.4,slate)
   piece(x,.9,0,.58,2.7,.63,iron)
   for(let i=0;i<5;i++)piece(x,.44+i*.34,0,.63,.13,.69,i%2?cream:orange)
   batch.beam(at(x,high-2.7,0),at(x-side*2.7,high,0),.21,slate)
  }
  for(const y of [high,high+.83])piece(0,y,0,half*2+1.2,.18,.31,iron)
  for(let j=0,n=Math.ceil(half*1.2);j<n;j++)
   batch.beam(at(-half+j*2*half/n,high+(j%2)*.83,0),at(-half+(j+1)*2*half/n,high+((j+1)%2)*.83,0),.095,slate)
  for(const [x,text,bg,w] of panels){
   piece(x,high,0,w+.3,2.76,.42,iron)
   piece(x,high+1.41,0,w+.56,.12,.71,slate)
   if(typeof document!=='undefined')label(root,text,at(x,high,-.237),h,w,2.46,bg)
   for(const side of [-1,1]){
    const c=x+side*w*.33
    piece(c,high+1.42,-.69,.089,.11,1.39,slate)
    piece(c,high+1.28,-1.29,1.05,.21,.42,iron)
    piece(c,high+1.15,-1.29,.94,.075,.34,cream)
   }
  }
 }
 for(const f of roads){
  if(f.type==='cut'){
   const jump=f.kind==='jump'&&f.launch
   const bg={safe:'#125694',stunt:'#93541c',fast:'#a42c29',shared:'#175765'}[f.branch]
   const spur=f.id.endsWith('-spur')
   if(spur){
    const main=roads.find(m=>m.type==='main'&&m.branch===f.branch)!
    const mouth=f.sections[0]
    const approach=main.sections.find(q=>Math.abs(q.p.z-mouth.p.z)<.01)!
    const direction=Math.sign(mouth.p.x-approach.p.x)
    const lane=direction*(approach.width+mouth.width)/2
    const title=direction>0?f.name+'   ↗':'↖   '+f.name
    gantry(main,approach.s-31,[[direction*3,title,bg,10.9]],6.9)
    // A dashed mint line follows a smooth lane change over 43 m.
    // Delay its tip until both road beds have reached the same height.
    const path=(s:number,x:number)=>{
     const u=Math.min(1,Math.max(0,(s+11)/43)),l=lane*u*u*(3-2*u)
     return offset(point(main,approach.s+s),x+l,.136)
    }
    for(let j=-10;j<29;j+=5)strip.grid(1,2,(u,v)=>{
     const p=path(j+v*2.6,(u-.5)*.42)
     return [p,p.x,-p.z,0x5ff4c5]
    })
    for(const k of [-1,1])strip.tri(path(32,0),path(27,k*1.84),path(28.7,0),0x88ffda)
    const join=main.sections.find(q=>Math.abs(q.p.z-leg.pickup.z+408)<.01)!
    const back=(s:number,x:number)=>{
     const u=Math.min(1,Math.max(0,s/41))
     return offset(point(main,join.s+s),x+lane*(1-u*u*(3-2*u)),.139)
    }
    for(let j=0;j<34;j+=5)strip.grid(1,2,(u,w)=>{
     const p=back(j+w*2.5,(u-.5)*.42)
     return [p,p.x,-p.z,0x5ff4c5]
    })
    for(const k of [-1,1])strip.tri(back(41,0),back(36,k*1.84),back(37.7,0),0x88ffda)
   }
   gantry(f,spur?47:12,[[0,jump?'JUMP  •  '+f.name:f.name+'  •  CUT',bg,spur?11:15]],spur?6.4:8.8)
   if(jump){
    const lip=f.sections.reduce((a,b)=>Math.hypot(a.p.x-jump.x,a.p.z-jump.z)<Math.hypot(b.p.x-jump.x,b.p.z-jump.z)?a:b)
    for(let i=0;i<6;i++){
     const s=lip.s-29+i*4
     if(s<2)continue
     for(const k of [-1,1])chart(f,s,s+.42,k*1.35,k*(lip.drive*.5-.25),orange,.08)
    }
   }
  }else if(f.type==='cross'){
   const n=f.sections.at(-1)!.s
   if(n>30){stripes(f,4);stripes(f,n-6)}
  }else if(f.type==='main'){
   for(const {start,angle} of hairpins(f.sections)){
    const t=Math.max(12,start-24)
    gantry(f,t,[[Math.sign(angle)*-3,(angle<0?'↶  HAIRPIN':'HAIRPIN  ↷'),'#994214',10]],7.6)
    for(let j=0;j<4;j++)for(const d of [-1,1])chart(f,t-9+j*2.3,t-8.7+j*2.3,d*.73,d*6,orange)
   }
  }
 }
 // Side-mounted civic plaque, well outside the centered delivery beacon.
 const gate=point(finish,78),yaw=Math.atan2(gate.right.z,gate.right.x)+1.12
 const {piece,at}=batch.local(offset(gate,gate.width*.5+.49),yaw)
 for(const k of [-1,1]){
  piece(k*3.73,2.48,0,.28,5.52,.29,iron)
  piece(k*3.73,4.84,0,.34,.31,.34,orange)
 }
 piece(0,4.08,0,8.71,1.97,.38,slate)
 piece(0,5.12,0,9.22,.22,.92,cream)
 if(typeof document!=='undefined')label(root,finish.name,at(0,4.08,-.23),yaw,8.48,1.75,'#175765')
 decor.add(root,palette.concrete,'Parade lights',true)
 const stripe=strip.mesh('Fork contours and threshold stripes',palette.paint)
 if(stripe)root.add(stripe)
 root.add(batch.mesh('Wayfinding bridges',palette.fixtures))
}
