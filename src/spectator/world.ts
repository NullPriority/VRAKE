import * as T from 'three/webgpu'
import {plateauJobs} from '../plateau/art'
import {boroughJobs} from '../urban/boroughs'
import {streets} from '../urban/render'
import {createEnvironment} from '../art/world'
import {buildStreets} from '../world/streets'
import {stage,spacing} from '../world/endless'
import {sceneryJobs} from '../scenery/endless'
import {gardenJobs} from '../scenery/flora'
import {surfaces} from '../art/world/modules/surfacing'
import {ground} from '../surfaces'
import {avenueJobs} from '../art/world/endless/avenue'
import {frontageMaterial} from '../art/world/endless/frontage'
import {configureBiome,dressBiome} from '../art/world/endless/biome'
import {signs} from '../art/world/endless/signs'
import type {RunLine} from '../score/types'
import type {Pose} from './playback'

function retire(group:T.Group,keep:Set<T.Material>){
 group.removeFromParent()
 const used=new Set<T.Material>()
 group.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  o.geometry.dispose()
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!keep.has(m))used.add(m)
  }
 })
 release(used)
}
function release(materials:Set<T.Material>){
 const maps=new Set<T.Texture>()
 for(const m of materials){
  for(const value of Object.values(m))if(value instanceof T.Texture)maps.add(value)
  m.dispose()
 }
 for(const t of maps)t.dispose()
}

/** Use the same graded decks, shop rows and hillside geometry as a
 * live ride. No traffic, particles or driver guidance are simulated. */
export function airWorld(parent:T.Group,lines:RunLine[]){
 const {mode,theme}=lines[0]
 if(mode==='descent'){
  const street=buildStreets('descent')
  street.solids=street.solids.filter(s=>s.kind!=='traffic')
  const env=createEnvironment(street)
  parent.add(env.root)
  return {show:(_line:number,_pose:Pose)=>{},matches:(_pose:Pose,_line:number)=>true,dispose:()=>env.dispose()}
 }
 const palette=surfaces(),coast=ground(),buildings=frontageMaterial()
 configureBiome(theme,palette,coast)
 const keep=new Set<T.Material>([...Object.values(palette),...Object.values(coast),buildings])
 const origins=lines.map(line=>new Map(line.poses.map(s=>[s[9],s[10]])))
 function prepare(id:number,x:number){
  const leg=stage(id,x,theme,lines[0].plateau?lines[0].seed:undefined),root=new T.Group()
  root.name='Flight / '+id+' · '+leg.title
  const tasks=leg.plateau?plateauJobs(leg,root,palette,coast,buildings):[
   ()=>streets(leg,root,palette),...boroughJobs(leg,root),
   ...avenueJobs(leg,root,palette,coast.grass,buildings),
   ...sceneryJobs(leg,root),...gardenJobs(leg,root),
   ()=>dressBiome(leg,root),()=>signs(leg,root,palette.fixtures)
  ]
  root.visible=false
  parent.add(root)
  return {root,tasks,x}
 }
 const parts=new Map<number,ReturnType<typeof prepare>>()
 function show(line:number,pose:Pose){
  const id=pose.stage,at=-pose.p.z-id*spacing
  const visible=new Map([[id,pose.origin]])
  const previous=origins[line].get(id-1),next=origins[line].get(id+1)??pose.next
  if(previous!==undefined&&at<260)visible.set(id-1,previous)
  if(typeof next==='number'&&at>310)visible.set(id+1,next)
  for(const [i,part] of parts)if(visible.get(i)!==part.x){
   retire(part.root,keep)
   parts.delete(i)
  }
  for(const [i,x] of visible){
   let part=parts.get(i)
   if(!part)parts.set(i,part=prepare(i,x))
   const budget=i===id+1&&at<600?6:part.tasks.length
   for(const step of part.tasks.splice(0,budget))step()
   part.root.visible=!part.tasks.length
   const center=-pose.p.z-i*spacing
   for(const o of part.root.children){
    if(o.userData.canopy!==undefined)o.visible=false
    const {station,length}=o.userData
    if(station!==undefined)o.visible=station<center+510&&station+length>center-360
   }
  }
 }
 function matches(pose:Pose,line:number){
  const district=pose.stage-Number(-pose.p.z-pose.stage*spacing< -24)
  return parts.get(district)?.x===origins[line].get(district)
 }
 return {show,matches,dispose(){
  for(const p of parts.values())retire(p.root,keep)
  parts.clear()
  release(keep)
 }}
}
