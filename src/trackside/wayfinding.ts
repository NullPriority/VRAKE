import * as T from 'three/webgpu'
import type {Car,HUD,Track} from '../contracts'
import {distance,streetHeight} from '../world/streets'
import {refuges} from './refuges'
import {delivery,faceSign} from './drop'
import {badge} from './farePaint'
import {layout,trail,streetCues,type Ground} from './trails'

type RouteRows=ReturnType<typeof layout>
/** Anchor a badge on the far side of the first fork. A common approach
 * should show separate strips without piling names on top of one another. */
function fork(rows:RouteRows,i:number){
 const {marks}=rows[i]
 const candidates=marks.filter(m=>m.s>11&&m.s<64)
 let best=candidates[0],score=-Infinity
 for(const m of candidates){
  let gap=Infinity
  for(const [j,r] of rows.entries())if(j!==i){
   for(const n of r.marks)gap=Math.min(gap,distance(m.p,n.p))
  }
  const value=Math.min(7.2,gap)-Math.abs(m.s-17)*.062
  if(value>score){score=value;best=m}
 }
 return best
}

/** All state is derived from the read-only routing snapshot. Placement is
 * stable while driving and all meshes release with their environment. */
export function createWayfinding(track:Track,ground:Ground=streetHeight){
 const root=new T.Group()
 root.name='Lowerworks · physical islands and taxi guidance'
 refuges(root,track)
 const destination=delivery(root,ground)
 const street=streetCues(track)
 const routes=Array.from({length:3},()=>{
  const arrows=trail(ground,track.endless,street),flag=badge(track.endless)
  root.add(arrows.mesh,flag.mesh)
  return {arrows,flag}
 })
 let dispatch='',lines:RouteRows=[],forks:ReturnType<typeof fork>[]=[]
 function prepare(index:number,x:number,options:NonNullable<HUD['routes']>,passenger=''){
  const key=index+'|'+x+'|'+(track.plateau?'':passenger)+'|'+options.map(r=>r.id).join(',')
  if(key!==dispatch){
   dispatch=key
   const position=(risk:'safe'|'fast')=>{
    const r=options.find(route=>route.risk===risk)
    return (track.plateau?r?.via[28]?.x:r?.destination?.x)??r?.via[2]?.x??0
   }
   const left=position('safe')<position('fast')
   lines=layout(options,track.endless?{safe:left?0:2,fast:1,stunt:left?2:0}:undefined)
   forks=lines.map((_,i)=>fork(lines,i))
   for(const [i,ref] of routes.entries()){
    const line=lines[i]
    ref.flag.mesh.visible=false
    ref.arrows.mesh.visible=!!line
    if(!line)continue
    ref.flag.set(line.route.risk,track.plateau?line.route.name:line.route.title??line.route.name)
    ref.arrows.write(line.marks,line.route.risk)
   }
  }
 }
 function apply(car:Car,hud:HUD){
  destination.apply(car,hud)
  const options=(hud.routes??[]).filter(r=>r.via.length>1).slice(0,3)
  if(track.plateau&&!options.length){
   for(const r of routes)r.arrows.mesh.visible=r.flag.mesh.visible=false
   return
  }
  prepare(hud.stage??0,hud.stageX??0,options,hud.passenger??'')
  for(let i=0;i<lines.length;i++){
   const {marks,route}=lines[i],{arrows,flag}=routes[i]
   const anchor=forks[i]
   // The downhill station advances along -Z. Beyond the entrance,
   // neither the compact paint nor the fork tag can still be seen.
   if(street&&marks.length&&marks[0].p.z-car.p.z>114){
    arrows.mesh.visible=flag.mesh.visible=false
    continue
   }
   let closest=0,gap=Infinity
   for(const mark of marks){
    const d=distance(car.p,mark.p)
    if(d<gap){gap=d;closest=mark.s}
   }
   const active=hud.choice===route.id
   const relevant=1-T.MathUtils.smoothstep(gap,10,28)
   const primary=!hud.choice||active||closest<20
   const opacity=(primary?1:.64)*relevant*(street?1-T.MathUtils.smoothstep(closest,38,72):1)
   arrows.mesh.visible=opacity>.025
   if(arrows.mesh.visible)arrows.pulse(hud.tick,closest-2.7,opacity)
   if(!anchor)continue
   const d=distance(car.p,anchor.p)
   const opacityTag=T.MathUtils.smoothstep(d,4.2,10)*(1-T.MathUtils.smoothstep(d,58,82))*relevant
   const width=Math.min(track.endless?7.45:5.56,2.076+d*.123)
   const y=(track.endless?3.2:2.16)+.014*d+.056*Math.sin(.034*hud.tick+i)
   const hit={...anchor.p,y:ground(anchor.p.x,anchor.p.z)}
   faceSign(flag.mesh,hit,car,y,width,closest>anchor.s+2?0:opacityTag)
  }
 }
 return {root,apply,prepare}
}
