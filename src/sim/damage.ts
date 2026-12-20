import type {Dent,Impact,POSE,V} from '../contracts'
import {rotate,sub,invert,scale,unit,limit,dot,norm,vec,clamp,sum} from './math'
import {profile} from './profile'
import type {Rail} from './rail'

export const panelNames=['FL fender','FR fender','RL fender','RR fender','Front bumper','Rear bumper','Hood','Trunk','LF door','RF door','LR door','RR door','Roof','Windshield','Rear glass','Left sill','Right sill','Left roof rail','Right roof rail'] as const
export const repairInterval=3
const cap=(n:number)=>Math.max(0,Math.min(n,1))

/** One plastic state per panel; within an impact episode only its highest
 * normal closing speed counts. Adjacent panels share a bounded crush field.
 * Fender and wheel-mount damage are alternative measurements, never summed. */
export class BodyDamage{
 dents:Dent[]=[]
 readonly wear=panelNames.map(()=>0)
 readonly last=panelNames.map(()=>-90)
 readonly peaks=panelNames.map(()=>0)
 sections=panelNames.map(()=>0)
 repaired:number[]=[]
 repairTick=-1000
 roofLevel=0
 doorWidth=[0,0]
 railWidth=[0,0]
 fatal=false

 // Preserve a bounded spatial history instead of moving a single dent
 // around as contacts travel. Never mutate a dent held by an earlier frame.
 private imprint(d:Dent){
  let nearest=-1,dist=Infinity,count=0,weak=-1
  for(let j=0;j<this.dents.length;j++){
   const old=this.dents[j]
   if(d.section!==old.section)continue
   count++
   if(weak<0||old.depth<this.dents[weak].depth)weak=j
   const r=norm(sub(d.p,old.p))
   if(r<dist&&dot(old.n,d.n)>.42){nearest=j;dist=r}
  }
  if(nearest>=0&&dist<.53*d.radius){
   const old=this.dents[nearest]
   const w=d.depth/(old.depth+d.depth)
   const blend=(a:V,b:V)=>sum(scale(a,1-w),scale(b,w))
   this.dents[nearest]={...d,p:blend(old.p,d.p),n:unit(blend(old.n,d.n)),
    shear:blend(old.shear,d.shear),depth:Math.min(.26,old.depth+d.depth),radius:Math.max(d.radius,old.radius)}
  }else if(count<3)this.dents.push(d)
  else if(d.depth>this.dents[weak].depth)this.dents[weak]=d
 }

 update(hits:Impact[],pose:POSE,rails:Rail[],tick:number){
  const inv=invert(pose.q)
  for(const hit of hits){
   if(!hit.direct||hit.speed<1.8)continue
   const part=hit.part??''
   const p=rotate(inv,sub(hit.point,pose.p))
   const n=hit.normal?unit(rotate(inv,hit.normal)):unit(sub(vec(0,.63,0),p))
   // Motion of the obstacle relative to the skin in the tangent plane.
   const v=hit.relative?rotate(inv,hit.relative):vec()
   const tangent=sub(scale(n,dot(v,n)),v)
   const shear=limit(scale(tangent,1/14),1)
   const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z)
   const front=p.z<0,side=p.x>0?1:-1,right=Number(side>0),end=front?-1:1
   const mount=part.startsWith('mount')||part.startsWith('wheel')
   const corner=mount?Number(part.at(-1)):(front?0:2)+right
   const bumper=front?4:5,lid=front?6:7,door=(p.z<.175?8:10)+right
   // Glancing contact removes paint before it buckles metal. Prop sensors
   // break away, so only their limited momentum can mark the body.
   const scrape=cap((norm(tangent)-5)/14)*cap(hit.speed/5)
   const strength=cap((Math.max(0,hit.speed-2.6)/17)**1.24+.13*scrape)*(hit.breakaway?.23:1)
   const mark=(section:number,gain:number,at=p,normal=n)=>{
    const d=cap(strength*gain)
    if(d<.009)return
    const previous=tick-this.last[section]<34?this.peaks[section]:0
    this.last[section]=tick
    this.peaks[section]=Math.max(previous,d)
    const delta=Math.max(0,d-previous)
    if(!delta)return
    this.wear[section]=cap(this.wear[section]+delta)
    // A fully damaged panel can still acquire a second, spatially separate mark.
    const compression=section===13||section===14?.045:section>=15?.125:section===12?.157:section<4?.156:.235
    const depth=Math.min(.26,.006+delta*compression*(1-.24*scrape))
    this.imprint({section,p:at,n:normal,shear,depth,radius:.26+.41*Math.sqrt(d)+.08*scrape})
   }
   const glass=(wind:boolean,gain:number)=>{
    const y=1.06+.23*cap((p.y-.88)/.46)
    const z=wind?-.85+(y-.95)*1.22:1.35-(y-.95)*1.18
    mark(wind?13:14,gain,vec(clamp(p.x,.57),y,z),unit(vec(n.x*.32,-.67,wind?.74:-.74)))
   }
   if(part.startsWith('wheel')){
    // A tire bottoming transfers energy to its own arch. Steering on a
    // bank or touching down on all four wheels is normally within travel.
    const excess=cap((hit.speed-14.5)/9)
    if(excess)mark(corner,.56*excess,vec(.82*side,.57,p.z))
    continue
   }
   if(part==='roof'||p.y>1.02){
    const edge=cap((Math.abs(p.x)-.26)/.38)
    const header=cap((Math.abs(p.z-.1)-.27)/.62)
    const rail=17+right
    mark(12,(.17+.93*ay)*(1-.49*edge),vec(clamp(p.x,.64),1.4,clamp(p.z-.11,.71)+.11))
    if(edge)mark(rail,edge*(.74+.49*ax),vec(side*.655,Math.max(1.06,p.y),p.z))
    if(header)glass(front,header*(.34+.77*az+.34*ay))
    if(edge&&ax>.16)mark(door,edge*ax*.71,vec(.765*side,1.094,clamp(p.z,.7)))
    continue
   }
   const q=Math.abs(p.z)
   const flank=cap((Math.abs(p.x)-.4)/.42)
   if(mount||q>1.1){
    // The carrier's corner identity remains reliable even at full crush.
    // Axial force reaches the bumper and latch. A transverse hit folds
    // the wheel arch instead, and reaches a door only near its hinge.
    mark(corner,.18+.36*az+.56*flank+.34*ax)
    if(q>1.72||az>.48){
     mark(bumper,(.15+.99*az)*cap((q-1.28)/.64),vec(p.x,Math.min(.73,p.y),2.17*end))
     if(az>.3||p.y>.64){
      mark(lid,(.12+.68*az+.21*ay)*(.53+.47*cap((p.y-.28)/.46)),
        vec(clamp(p.x,.64),front?.867:.955,end*(front?1.77:1.91)),unit(vec(n.x*.43,.36,-end*.89)))
      if(hit.speed>12&&az>.54)glass(front,.48*az*cap((hit.speed-12)/7))
     }
    }
    if(q<1.52&&ax>.34)mark(door,.39*ax,vec(side*.88,p.y,front?-.67:.76))
    continue
   }
   if(flank>.12){
    const sill=cap((.62-p.y)/.295)
    const high=cap((p.y-.68)/.27)
    const nearPost=cap(1-Math.abs(p.z-.175)/.32)
    mark(door,(.54+.66*ax)*(1-.71*sill),vec(side*.91,Math.max(.36,p.y),clamp(p.z-.03,.746)+.03))
    if(nearPost)mark(door<10?door+2:door-2,.72*nearPost,vec(side*.91,p.y,door<10?.31:.06))
    if(sill)mark(15+right,sill*(.85+.27*ax),vec(.876*side,.296,p.z))
    if(high)mark(17+right,.41*high,vec(.726*side,1.12,p.z))
    if(q>.67)mark(corner,.87*cap((q-.67)/.4))
   }else if(ay>.52&&n.y>0){
    // A belly strike bends the nearest pinch weld. No phantom bumper dent.
    mark(15+right,.36*ay,vec(.796*side,.236,p.z))
   }
  }
  this.refresh(rails)
  // A torn corner alone remains driveable. Total loss of an axle at
  // speed, or extensive structural destruction, ends an attempt.
  const lost=rails.filter(r=>r.wheel.failed).length
  this.fatal=lost>=3||lost>=2&&(rails[0].wheel.failed&&rails[1].wheel.failed||
    rails[2].wheel.failed&&rails[3].wheel.failed||rails.some(r=>r.rest>=profile.rail.intrusion))||
    this.sections.reduce((n,x)=>n+x,0)>10.5
 }

 refresh(rails:Rail[]){
  this.sections=this.wear.map((s,i)=>i<4?Math.max(s,rails[i].wheel.failed?1:cap(rails[i].rest/profile.rail.intrusion)):s)
 }

 select(rails:Rail[],tick:number){
  this.repaired=this.sections.map((d,i)=>({i,priority:d+(rails[i]?.wheel.failed?2:0)}))
   .filter(s=>s.priority>0).sort((a,b)=>b.priority-a.priority||a.i-b.i)
   .slice(0,2).map(s=>s.i)
  this.repairTick=tick
  for(const i of this.repaired){
   this.wear[i]=this.peaks[i]=0;this.last[i]=-90
  }
  this.dents=this.dents.filter(d=>!this.repaired.includes(d.section))
  return this.repaired
 }
}
