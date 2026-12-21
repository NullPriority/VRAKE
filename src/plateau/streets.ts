import type {EndlessStage} from '../world/endless'
import type {PlateauRoad} from './geometry'
import type {Car,V,HUD} from '../contracts'
import type {StreetProp} from '../chaos/layout'
import {closest} from '../urban/clearance'
import {stance} from '../modes/style'
import {offset,walkEdge,curbHeight} from './geo/ribbon'
import {distance} from '../world/streets'

export const roads=(s:EndlessStage)=>s.features as PlateauRoad[]
const furniture=new WeakMap<EndlessStage,StreetProp[]>()
export function sidewalks(s:EndlessStage){
 const cache=furniture.get(s)
 if(cache)return cache
 const props:StreetProp[]=[]
 const small=['meter','bin','tree','planter','bench','meter','tree','sign','tree','planter'] as const
 const vendors=['hotdog','news','fruit'] as const
 let state=(s.seed!+7)^(s.index*1229)
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 for(const f of roads(s)){
  if(f.type==='cross'||f.type==='cut')continue
  f.plantings?.forEach(({p,side},i)=>{
   props.push({...p,id:f.id+'/island/tree/'+i,kind:'tree',yaw:side*1.57,r:.32})
  })
  for(const side of [-1,1]){
   let next=9+rand()*10
   for(let i=2;i<f.sections.length-3;i++){
    const a=f.sections[i]
    if(a.s<next||a.width-a.drive<5.3||a.gap||a.s<14||f.sections.at(-1)!.s-a.s<14)continue
    if(!f.sections.slice(i-2,i+3).every(q=>side<0?q.leftWall:q.rightWall))continue
    const p=offset(a,side*(a.drive/2+1.35),.095)
    if(distance(p,s.pickup)<15||distance(p,s.drop)<16)continue
    const cart=a.shop&&rand()<.21
    const kind=cart?vendors[Math.floor(rand()*vendors.length)]:small[Math.floor(rand()*small.length)]
    next=a.s+6.3+rand()*7
    // Use the narrowest part of the entire footprint. A cart's canopy
    // must fit behind the gutter without disappearing into a doorway.
    const tall=kind==='tree'||cart,clearance=tall?1.48:kind==='bench'||kind==='planter'?.82:.45
    const rows=f.sections.slice(i-1,i+2)
    if(rows.some(q=>q.median||q.span||q.gap||q.width>34))continue
    const inner=Math.max(...rows.map(q=>walkEdge(q,side)))+clearance+.38
    const outer=Math.min(...rows.map(q=>q.width*.5))-clearance-(a.shop?.76:.30)
    if(outer<inner)continue
    const lateral=side*Math.max(inner,Math.min(outer,a.drive/2+1.35))
    const place=(q:typeof a)=>offset(q,lateral,curbHeight(q,side)+.042)
    const pos=place(a),u=place(rows[0]),w=place(rows[2])
    const run=Math.hypot(w.x-u.x,w.z-u.z)
    if(run<.5||Math.abs(w.y-u.y)>run*(tall?.24:.32))continue
    const slope=(w.y-u.y)/run
    const dx=a.right.x*a.right.y+(w.x-u.x)/run*slope
    const dz=a.right.z*a.right.y+(w.z-u.z)/run*slope
    props.push({id:f.id+'/side/'+side+'/'+i,...pos,kind,dx,dz,yaw:Math.atan2(-a.right.x*side,-a.right.z*side),r:cart?.78:kind==='bench'?.8:.32})
   }
  }
 }
 furniture.set(s,props)
 return props
}

/** The path winds up-valley as well as down. Use distance along the actual
 * road to distinguish a hairpin from a shallow kink near the next block. */
export function previewBend(path:V[],at:number,speed:number){
 const dir=(a:V,b:V)=>Math.atan2(b.x-a.x,a.z-b.z)
 let d=0,angle=0,start=0
 const from=Math.max(1,at-1)
 for(let i=from;i<path.length-1&&d<122;i++){
  const a=path[i-1],b=path[i],c=path[i+1]
  if(distance(a,b)<.03||distance(b,c)<.03)continue
  const delta=dir(b,c)-dir(a,b)
  const bend=Math.atan2(Math.sin(delta),Math.cos(delta))
  if(Math.abs(angle)<.01||bend*angle<-.013){angle=0;start=d}
  angle+=bend
  if(Math.abs(angle)>1.98&&start<Math.max(48,speed*3.3))return 'Hairpin '+(angle>0?'right':'left')+' · '+(start<8?'Turn now':Math.round(start/.9144)+' yd')
  d+=distance(b,c)
 }
}

/** Projection to a surveyed transverse section, valid on return bends too. */
export function height(s:EndlessStage,x:number,z:number){
 let best=Infinity,y=s.pickup.y
 for(const f of roads(s)){
  const {gap,i,t}=closest(f.guide,{x,y:0,z})
  if(gap>=best)continue
  const a=f.sections[i],b=f.sections[i+1]
  if(!a||!b)continue
  const lateral=(x-a.p.x)*a.right.x+(z-a.p.z)*a.right.z
  best=gap
  y=a.p.y+(b.p.y-a.p.y)*t+lateral*(a.right.y+(b.right.y-a.right.y)*t)
 }
 return y
}

export function intersection(s:EndlessStage,route:EndlessStage['routes'][number],c:Car){
 const pos=s.pickup.z-c.p.z
 if(pos<438||pos>536)return
 for(const f of roads(s)){
  if(f.type!=='cross'||(f.from!==route.risk&&f.to!==route.risk))continue
  const dir=f.from===route.risk?1:-1
  const a=f.guide[dir===1?0:f.guide.length-1],b=f.guide[dir===1?f.guide.length-1:0]
  const fraction=((c.p.x-a.x)*(b.x-a.x)+(c.p.z-a.z)*(b.z-a.z))/(distance(a,b)**2||1)
  const other=s.routes.find(r=>r.risk===(dir===1?f.to:f.from))!
  const side=Math.sign(b.x-a.x)
  const active=Math.abs(c.p.z-a.z)<13&&fraction>.01&&fraction<1.12
  if(route.risk==='fast'&&c.v.x*side<-.2&&!active)continue
  const name=route.risk==='fast'&&!active&&Math.abs(c.v.x)<.8?'Both side roads':other.name
  const info:HUD['crossroad']={name,risk:other.risk,side,active,distance:Math.max(0,c.p.z-a.z)}
  return {info,active,switched:active&&fraction>.84&&stance(c),id:f.id,at:516,to:s.routes.indexOf(other),target:b}
 }
}
