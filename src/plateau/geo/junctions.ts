import type {PlateauRoad,Section} from '../geometry'
import {lip} from './ribbon'

const ramp=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)}
const end=(f:PlateauRoad,start:boolean)=>start?f.sections[0]:f.sections.at(-1)!
const distance=(f:PlateauRoad,p:Section,start:boolean)=>start?p.s:end(f,false).s-p.s
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

/** Connect pavement, not just the two centerlines. The adjoining road
 * widths define the parent opening and the islands between lanes. */
export function join(parent:PlateauRoad,start:boolean,branches:PlateauRoad[],half:number,run:number){
 const anchor=end(parent,start)
 const neighbor=start?parent.sections[1]:parent.sections.at(-2)!
 const slope=(anchor.p.y-neighbor.p.y)/(neighbor.s-anchor.s)
 const children=branches.map(f=>({f,m:end(f,!start)})).sort((a,b)=>a.m.p.x-b.m.p.x)
 const offsets=children.map(({m})=>m.p.x-anchor.p.x)
 let left=-anchor.width/2
 for(const {f,m} of children){
  const x=m.p.x-anchor.p.x
  if(Math.abs(x-m.width/2-left)>1e-5||Math.hypot(m.p.y-anchor.p.y,m.p.z-anchor.p.z)>1e-5)
   throw Error('Unmatched street opening '+parent.id+' / '+f.id)
  left=x+m.width/2
  // Shared horizontal cross-sections keep the end faces co-planar.
  m.right={...anchor.right}
  const neighbor=start?f.sections.at(-2)!:f.sections[1]
  const grade=(m.p.y-neighbor.p.y)/(neighbor.s-m.s)
  // Keep the intentional ramps in the middle of a street. Where an
  // adjoining grade would introduce a step in pitch, ease it into the
  // common tangent over the last few samples, preserving both endpoints.
  if(Math.abs(Math.atan(grade)-Math.atan(slope))>Math.PI/60){
   for(const p of f.sections){
    const d=distance(f,p,!start)
    if(d<=20)p.p.y=mix(p.p.y,m.p.y-slope*(p.s-m.s),1-ramp((d-3)/17))
   }
  }
  for(const p of f.sections){
   const d=distance(f,p,!start)
   if(d>22)continue
   const w=1-ramp(d/22)
   p.edgeCurb=[-1,1].map(k=>Math.min(p.width/2-.6,mix(lip(p,k),half,w))) as [number,number]
  }
 }
 if(Math.abs(left-anchor.width/2)>1e-5)throw Error('Unclosed street '+parent.id)
 parent.junction={start,half,offsets,run}
 for(const p of parent.sections){
  const d=distance(parent,p,start)
  if(d>run)continue
  if(branches.length===3)continue // the plaza already follows its three lane paths
  const w=ramp(1-d/run)
  const edge=(k:number)=>{
   const target=half+k*offsets[k<0?0:offsets.length-1]
   return Math.min(p.width/2-.65,mix(lip(p,k),target,w))
  }
  p.edgeCurb=[edge(-1),edge(1)]
 }
}
