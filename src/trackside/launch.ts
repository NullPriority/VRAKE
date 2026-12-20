import type {Ribbon} from '../art/world/ribbon'
import type {Batch} from '../art/world/kit'
import type {V} from '../contracts'
import {streetPoint,type EndlessStage} from '../world/endless'

const iron=0x344756,galvanized=0xa9b7b5,web=0x758994,boot=0x182831
export type Pier={head:V,base:V}

/** A bay spans two consecutive deck joints. All dimensions in metres.
 * Reuse on banked roads by passing the actual road and lip end points. */
export function trestle(b:Batch,a:Pier,z:Pier,accent:number){
 const front=z.head.y-z.base.y,back=a.head.y-a.base.y
 if(front<.18)return
 const raise=(p:V,y:number)=>({...p,y:p.y+y})
 const mid=(p:Pier,t:number)=>raise(p.base,t*(p.head.y-p.base.y))
 const block=(p:V,y:number,w:number,h:number,d:number,col:number)=>b.piece(raise(p,y),w,h,d,col)
 // Steel column and its cast foot. Both flanges overlap the transverse beam.
 b.beam(z.base,z.head,.229,iron,.29)
 block(z.base,.052,.56,.105,.58,boot)
 block(z.base,.134,.44,.087,.47,galvanized)
 block(z.head,-.057,.39,.14,.41,accent)
 if(front>.73){
  block(z.base,.302,.327,.248,.36,accent)
  block(z.base,.446,.33,.047,.362,galvanized)
 }
 if(back<=.11)return
 b.beam(raise(a.base,.089),raise(z.base,.089),.16,iron)
 b.beam(a.head,z.head,.185,web)
 const levels=Math.max(1,Math.ceil(front/4.9))
 for(let i=0;i<levels;i++){
  const u=i/levels,v=(i+1)/levels
  if(i){
   b.beam(mid(a,u),mid(z,u),.14,web)
   block(mid(z,u),0,.319,.27,.372,accent)
  }
  b.beam(mid(a,u),mid(z,v),.15,galvanized)
  if(front>1.32)b.beam(mid(a,v),mid(z,u),.12,web)
 }
}

/** Fare's segmented launches have the same station cuts as the downhill
 * bypass beneath. Bake directly into its streaming district fixture batch. */
export function launchSupports(b:Batch,stage:EndlessStage,wall:Ribbon){
 const key=(m:EndlessStage['pieces'][number])=>m.branch+'/'+m.station
 const road=new Map(stage.pieces.filter(m=>!m.shortcut&&m.kind!=='launch').map(m=>[key(m),m]))
 for(const m of stage.pieces)if(m.kind==='launch'){
  const lane=road.get(key(m))
  if(!lane)continue
  // Close the exact gap between the two grades. The curb is entirely
  // below the upper surface, including at the start of the crest.
  for(const k of [-1,1]){
   const edge=(t:number,raised:boolean,dy:number)=>{
    const cut=raised?m:lane
    const x=k*(cut.widthA+t*(cut.widthB-cut.widthA))*.5
    return streetPoint(cut,t,x,dy)
   }
   wall.grid(1,1,(u,t)=>{
    const p=edge(t,u===1,u===1?.001:-.18)
    return [p,t,u,u===1?0xb8a48a:0x776458]
   },k<0)
   const a=edge(0,true,-.092),z=edge(1,true,-.092)
   b.beam(a,z,.173,0xcbb99e,.137)
   for(let i=0;i<3;i++){
    const t=(i+.5)/3,base=edge(t,false,-.084),head=edge(t,true,-.145)
    if(head.y>base.y)b.beam(base,head,.148,0x95816d,.126)
   }
  }
 }
}
