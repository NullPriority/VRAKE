import * as T from 'three/webgpu'
import type {Track,Snapshot} from '../../contracts'
import type {Environment} from '../../assets'
import {stage,spacing} from '../../world/endless'
import {point} from '../../world/streets'
import {createEndlessWayfinding} from '../../trackside/endless'
import {dressStage} from '../../scenery/endless'
import {corridorGardens} from '../../scenery/flora'
import {ground} from '../../surfaces'
import {Batch,breakable,label} from './kit'
import {surfaces} from './modules/surfacing'
import {avenue} from './endless/avenue'
import {mountTraffic} from '../../flow/render'

/** Materials baked specifically for a district retire with its geometry.
 * The small shared road palette lives as long as the streaming environment. */
function discard(group:T.Group,keep:Set<T.Material>){
 const seen=new Set<T.Material|T.BufferGeometry|T.Texture>()
 group.removeFromParent()
 group.traverse(m=>{
  if(!(m instanceof T.Mesh))return
  if(!seen.has(m.geometry)){m.geometry.dispose();seen.add(m.geometry)}
  for(const paint of Array.isArray(m.material)?m.material:[m.material]){
   if(keep.has(paint)||seen.has(paint))continue
   for(const t of [paint.map,paint.normalMap,paint.bumpMap,paint.roughnessMap,paint.emissiveMap,paint.alphaMap]){
    if(t&&!seen.has(t)){seen.add(t);t.dispose()}
   }
   paint.dispose()
   seen.add(paint)
  }
 })
 group.clear()
}

export function createDownhill(track:Track):Environment{
 const root=new T.Group(),guide=createEndlessWayfinding(track)
 root.name='Tidebreak · downhill dispatch'
 root.add(guide.root)
 const palette=surfaces(),coast=ground()
 const shared=new Set<T.Material>([...Object.values(palette),...Object.values(coast)])
 const parts=new Map<number,ReturnType<typeof prepare>>()
 function prepare(id:number){
  const leg=stage(id),district=new T.Group()
  district.name='District '+id+' · '+leg.title
  district.userData.stage=id
  const jobs=[()=>avenue(leg,district,palette,coast.grass),()=>dressStage(leg,district),()=>corridorGardens(leg,district)]
  if(typeof document!=='undefined'){
   label(district,leg.title,point(leg.curb,0,-.905,0,2.825),Math.PI/2,2.139,.282,'#123340')
   label(district,leg.title,point(leg.curb,0,0,-1.099,2.825),0,1.705,.237,'#123340')
  }
  const props=leg.solids.filter(s=>s.kind==='prop').map(s=>{
   const b=new Batch()
   breakable(b,s.family==='crate')
   const mesh=b.mesh(s.id,palette.fixtures)
   mesh.position.copy(s.p);mesh.quaternion.copy(s.q)
   district.add(mesh)
   return {s,mesh}
  })
  return {id,district,props,jobs}
 }
 let active=-1,scheduled:number|undefined
 let next:ReturnType<typeof prepare>|undefined
 function cancel(){
  if(scheduled!==undefined){cancelIdleCallback(scheduled);scheduled=undefined}
  if(next){discard(next.district,shared);next=undefined}
 }
 // During a stationary drop, prepare one unseen successor. The three
 // construction tasks need not execute in one frame. A replay or browser
 // without idle callbacks builds synchronously at the same solver boundary.
 function warm(){
  if(next||typeof requestIdleCallback!=='function')return
  next=prepare(active+2)
  function advance(){
   scheduled=undefined
   if(!next)return
   next.jobs.shift()?.()
   if(next.jobs.length)scheduled=requestIdleCallback(advance,{timeout:375})
  }
  scheduled=requestIdleCallback(advance,{timeout:375})
 }
 function load(index:number){
  if(active===index)return
  active=index
  for(const [id,region] of parts)if(id<active-1||id>active+1){
   discard(region.district,shared)
   parts.delete(id)
  }
  for(let id=Math.max(0,active-1);id<=active+1;id++)if(!parts.has(id)){
   const entry=next?.id===id?next:prepare(id)
   if(entry===next)next=undefined
   for(const job of entry.jobs)job()
   entry.jobs.length=0
   root.add(entry.district)
   parts.set(id,entry)
  }
  cancel()
 }
 load((track as Track&{startStage?:number}).startStage??0)
 const fleet=mountTraffic(root,track.solids)
 return {
  root,
  apply({car,hud,traffic}:Snapshot){
   load(hud.stage??0)
   fleet.apply(traffic,hud.tick)
   if(hud.service?.phase==='alighting')warm()
   guide.apply(car,hud)
   for(const [id,{district,props}] of parts){
    district.visible=id>=active||Math.abs(car.p.z+active*spacing)<118
    for(const {s,mesh} of props){
     const broken=car.broken.includes(s.id)
     mesh.scale.set(broken?1.27:1,broken?.092:1,broken?1.35:1)
     mesh.position.y=s.p.y-(broken?.447*s.size.y:0)
    }
   }
  },
  dispose(){
   cancel()
   fleet.dispose()
   discard(root,shared)
   const maps=new Set<T.Texture>()
   for(const m of [...Object.values(palette),...Object.values(coast)]){
    for(const t of [m.map,m.normalMap,m.roughnessMap,m.bumpMap])if(t)maps.add(t)
    m.dispose()
   }
   for(const map of maps)map.dispose()
   parts.clear()
  }
 }
}
