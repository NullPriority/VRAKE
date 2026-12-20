import type {EndlessStage} from '../../world/endless'
import {spacing,stageFall,streetPoint} from '../../world/endless'
import type {V} from '../../contracts'

type Span={a:number;b:number}
type Band=Map<number,Span[]>
export type Use='clock'|'villa'|'market'|'freight'|'resort'|'dome'|'wheel'
export type Parcel={p:V;s:number;use:Use;size:number;side:number;access?:V}
type Plan={reserved:Band;places:Parcel[]}
const plots=new WeakMap<EndlessStage,Plan>()
const row=(z:number)=>Math.floor(z/4)
function claim(bands:Band,x:number,z:number,right:number,end:number,margin=0){
 for(let i=row(z-margin);i<=row(end+margin);i++){
  const spans=bands.get(i)??[]
  // Consecutive deck triangles almost always share an edge inside this
  // band. Collapse them at insertion to keep the planning pass cheap.
  const last=spans[spans.length-1],a=x-margin,b=right+margin
  if(last&&a<=last.b&&b>=last.a){
   last.a=Math.min(a,last.a);last.b=Math.max(b,last.b)
  }else{
   spans.push({a,b})
   if(spans.length===1)bands.set(i,spans)
  }
 }
}
function scan(bands:Band,z:number,r:number){
 const result:Span[]=[]
 for(let i=row(z-r);i<=row(z+r);i++){
  const spans=bands.get(i)
  if(spans)for(const span of spans)result.push(span)
 }
 return result
}
function combine(spans:Span[]){
 spans.sort((u,v)=>u.a-v.a)
 const joined:Span[]=[]
 for(const {a,b} of spans){
  const tail=joined.at(-1)
  if(tail&&a<=tail.b)tail.b=Math.max(tail.b,b)
  else joined.push({a,b})
 }
 return joined
}
export function pad(s:EndlessStage,station:number,x:number){
 const edges=s.pieces.filter(m=>m.station<=station&&m.endStation>station&&m.kind!=='launch').flatMap(m=>
  [-1,1].map(k=>{
   const f=(station-m.station)/(m.endStation-m.station)
   return streetPoint(m,f,k*(m.widthA+(m.widthB-m.widthA)*f)/2)
  }))
 const l=edges.filter(e=>e.x<x).sort((a,b)=>b.x-a.x)[0],r=edges.filter(e=>e.x>=x).sort((a,b)=>a.x-b.x)[0]
 if(l&&r)return l.y+(r.y-l.y)*(x-l.x)/(r.x-l.x)
 if(l||r){
  const edge=l??r
  return edge.y-Math.max(0,Math.abs(x-edge.x)-38)*.113
 }
 return s.pickup.y-stageFall*station/spacing
}

/** Four-metre slices also reserve the airspace around gaps in road meshes.
 * A tower can stand inside a looping road, but never inside its flight arc. */
export function plan(s:EndlessStage):Plan{
 const memo=plots.get(s)
 if(memo)return memo
 const reserved:Band=new Map(),streets:Band=new Map(),places:Parcel[]=[]
 if(s.theme==='snow')for(const side of [-1,1]){
  const x=s.pickup.x+side*66,z=s.pickup.z-61
  claim(reserved,x,z,x,z,5)
 }
 for(const f of s.features??[]){
  for(const deck of f.decks){
   const points=deck.points
   for(let i=2;i<points.length;i+=3){
    const a=points[i-2],b=points[i-1],c=points[i]
    claim(reserved,Math.min(a.x,b.x,c.x),Math.min(a.z,b.z,c.z),Math.max(a.x,b.x,c.x),Math.max(a.z,b.z,c.z),1.9)
   }
  }
  for(const {p,r} of f.clear??[])claim(reserved,p.x,p.z,p.x,p.z,r+3)
  for(let i=0;i<f.guide.length;i++){
   const a=f.guide[i],b=f.guide[i+1]??a
   const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/5)||1
   for(let j=0;j<=count;j++){
    const x=a.x+(b.x-a.x)*j/count,z=a.z+(b.z-a.z)*j/count
    claim(reserved,x,z,x,z,4+f.width/2)
   }
  }
 }
 for(const [k,b] of reserved)reserved.set(k,combine(b))
 for(const m of s.pieces){
  claim(streets,Math.min(m.a.x-m.widthA/2,m.b.x-m.widthB/2),Math.min(m.b.z,m.a.z),Math.max(m.a.x+m.widthA/2,m.b.x+m.widthB/2),Math.max(m.b.z,m.a.z),4.4)
 }
 for(const f of s.solids)if(f.family==='facade'){
  const r=.5*Math.hypot(f.size.x,f.size.z)
  claim(streets,f.p.x,f.p.z,f.p.x,f.p.z,r+1)
 }
 for(const [k,b] of streets)streets.set(k,combine(b))
 const left=s.routes.find(r=>r.risk==='safe')!.destination.x<s.pickup.x?-1:1
 const snow=s.theme==='snow'
 const themes:Use[]=['clock','dome','wheel']
 const place=(use:Use,station:number,side:number,size:number,inner=true)=>{
  let best:Parcel|undefined,cost=Infinity
  for(let delta=-56;delta<=56;delta+=8){
   const z=s.pickup.z-station-delta
   const spans=combine([...scan(streets,z,size),...scan(reserved,z,size)])
   const a=s.pickup.x+(side<0?-274:15),b=s.pickup.x+(side<0?-15:274)
   let x=a
   for(const q of [...spans,{a:b,b:b}]){
    const end=Math.min(q.a,b)
    if(end-x>2*size+3){
     const middle=(x+end)*.5
     const d=Math.abs(middle-s.pickup.x)
     const t=Math.abs(delta)+Math.abs(d-(inner?51:170))*.65
     if(t<cost){
      cost=t;best={p:{x:middle,y:0,z},s:station+delta,side,size,use}
     }
    }
    x=Math.max(x,q.b)
   }
  }
  if(best){
   const {p}=best
   // Level each terrace against the uphill grade as well as the centre.
   // Street elevation may differ by 8 m across a single frontage.
   const ground=pad(s,best.s,p.x)
   let top=ground
   for(const k of [-.92,-.28,0,.28,.92])for(const j of [1,.54,0,-.94]){
    top=Math.max(top,pad(s,best.s-size*j,p.x+size*k))
   }
   p.y=top+.24
   places.push(best)
   claim(reserved,p.x,p.z,p.x,p.z,size+1)
  }
 }
 place(snow?'resort':themes[s.index%3],299,left,18)
 place(snow?'clock':'market',354,-left,18)
 place(snow?'resort':'villa',448,left,22)
 place(snow?'dome':'freight',523,-left,23)
 place(snow?'resort':'villa',647,left,22)
 place(snow?'clock':themes[(s.index+1)%3],686,-left,18)
 place(snow?'resort':'villa',138,left,21,false)
 // A pedestrian mews travels from the side of the front steps to the
 // nearest road verge. Shorten at a feature opening, never cross a deck.
 for(const lot of places){
  const {p,size}=lot,z=p.z+size-2,station=s.pickup.z-z
  const r=scan(streets,z,2)
  const spot=(dir:number)=>{
   let dx=47
   for(const span of [...r,...scan(reserved,z,2)]){
    const near=dir>0?span.a-p.x:p.x-span.b
    if(near>0&&near<dx)dx=near
   }
   const x=p.x+dir*dx
   return {x,z,y:pad(s,station,x)}
  }
  const l=spot(-1),rgt=spot(1)
  const q=p.x-l.x<rgt.x-p.x?l:rgt
  lot.access=q
  claim(reserved,Math.min(q.x,p.x),z,Math.max(q.x,p.x),z,2.41)
 }
 for(const [k,b] of reserved)reserved.set(k,combine(b))
 const value={reserved,places}
 plots.set(s,value)
 return value
}
export const reservations=(stage:EndlessStage,z:number,r:number)=>combine(scan(plan(stage).reserved,z,r))
export const isReserved=(stage:EndlessStage,x:number,z:number,r:number)=>reservations(stage,z,r).some(q=>x>=q.a-r&&x<=q.b+r)
