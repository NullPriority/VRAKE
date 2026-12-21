import * as T from 'three/webgpu'
import type {Track,Snapshot} from '../../contracts'
import type {Environment} from '../../assets'
import {createCarrierArt} from '../../urban/carrierArt'
import {plateauJobs} from '../../plateau/art'
import {boroughJobs} from '../../urban/boroughs'
import {streets,underneath} from '../../urban/render'
import {stage,spacing,stageFall} from '../../world/endless'
import {point} from '../../world/streets'
import {racingPaint} from '../../plateau/racingArt'
import {createEndlessWayfinding} from '../../trackside/endless'
import {sceneryJobs,skyline} from '../../scenery/endless'
import {gardenJobs} from '../../scenery/flora'
import {ground} from '../../surfaces'
import {Batch,breakable,label} from './kit'
import {surfaces} from './modules/surfacing'
import {avenueJobs} from './endless/avenue'
import {signs} from './endless/signs'
import {frontageMaterial} from './endless/frontage'
import {configureBiome,dressBiome} from './endless/biome'
import {paceFurniture} from './endless/pacing'
import {harbor} from './endless/harbor'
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
 const line=track.plateau?racingPaint(root):undefined
 const peaks=skyline()
 root.add(guide.root,peaks)
 const palette=surfaces(),coast=ground({hillside:!!track.plateau}),buildings=frontageMaterial()
 configureBiome(track.theme??'city',palette,coast)
 const shared=new Set<T.Material>([...Object.values(palette),...Object.values(coast),buildings])
 const parts=new Map<number,ReturnType<typeof prepare>>()
 function prepare(id:number,x:number){
  const leg=stage(id,x,track.theme,track.plateau?track.seed:undefined),district=new T.Group()
  district.name='District '+id+' · '+leg.title
  if(id===0)harbor(leg,district,palette)
  district.userData.stage=id
  district.userData.stageX=x
  const jobs=leg.plateau?plateauJobs(leg,district,palette,coast,buildings):[
   ()=>streets(leg,district,palette),
   ...boroughJobs(leg,district),
   ()=>signs(leg,district,palette.fixtures),
   ...avenueJobs(leg,district,palette,coast.grass,buildings),
   ()=>dressBiome(leg,district),
   ()=>paceFurniture(leg,district),
   ...sceneryJobs(leg,district),
   ...gardenJobs(leg,district),
  ]
  if(!leg.plateau&&typeof document!=='undefined'){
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
  return {id,x,district,props,jobs,leg}
 }
 // A successor's origin is the committed branch's next stop. Geometry is
 // prepared in bounded sections during the ride, never on a guessed fork.
 function mount(id:number,x:number){
  let part=parts.get(id)
  if(part&&part.x!==x){
   discard(part.district,shared)
   parts.delete(id)
   part=undefined
  }
  if(!part){
   part=prepare(id,x)
   part.district.visible=false
   root.add(part.district)
   parts.set(id,part)
  }
  return part
 }
 function finish(part:ReturnType<typeof prepare>){
  for(const job of part.jobs)job()
  part.jobs.length=0
  part.district.visible=true
 }
 const start=(track as Track&{startStage?:number}).startStage??0
 const initial=mount(start,track.spawn.p.x)
 finish(initial)
 // All Plateau branches end at the same stop. Build and upload the
 // successor during the existing hidden pipeline warm-up, before GO.
 const firstX=initial.leg.routes[0]?.nextPickup.x
 if(initial.leg.plateau&&firstX!==undefined)finish(mount(start+1,firstX))
 const carrier=createCarrierArt(root,track)
 const fleet=mountTraffic(root,track.solids)
 return {
  root,
  apply(frame:Snapshot){
   const {car,hud,traffic}=frame
   carrier.update(frame)
   const active=hud.stage??start
   const along=-car.p.z-active*spacing
   peaks.position.set(car.p.x,-24+car.p.z*stageFall/spacing,car.p.z)
   const ahead=hud.nextX??(parts.get(active)?.leg.plateau?parts.get(active)?.leg.routes[0]?.nextPickup.x:undefined)
   for(const [id,part] of parts){
    if(id===active||id===active-1&&along<90||id===active+1&&ahead!==undefined)continue
    discard(part.district,shared)
    parts.delete(id)
   }
   const live=mount(active,hud.stageX??track.spawn.p.x)
   if(!live.district.visible)finish(live)
   if(ahead!==undefined){
    const next=mount(active+1,ahead)
    if(along>660)finish(next)
    else{
     // Amortize small batches even at low refresh rates. Never start
     // another job if the work already used two milliseconds.
     if(next.jobs.length){
      const deadline=performance.now()+2
      do{next.jobs.shift()!()}while(next.jobs.length&&performance.now()<deadline)
     }
     next.district.visible=!next.jobs.length&&along>440
    }
   }
   fleet.apply(traffic,hud.tick)
   guide.apply(car,hud)
   line?.apply(frame)
   for(const {id,district,props,leg} of parts.values()){
    if(!district.visible)continue
    const center=-car.p.z-id*spacing
    const under=underneath(leg,car.p)
    for(const obj of district.children){
     const cap=obj.userData.canopy
     if(cap!==undefined)obj.visible=!under||cap<car.p.z-4||cap>car.p.z+20
     const {station,length}=obj.userData
     if(station!==undefined)obj.visible=station<center+490&&station+length>center-190
    }
    for(const {s,mesh} of props){
     const broken=car.broken.includes(s.id)
     mesh.scale.set(broken?1.27:1,broken?.092:1,broken?1.35:1)
     mesh.position.y=s.p.y-(broken?.447*s.size.y:0)
    }
   }
  },
  dispose(){
   carrier.dispose();fleet.dispose()
   discard(root,shared)
   const maps=new Set<T.Texture>()
   for(const m of [...Object.values(palette),...Object.values(coast),buildings]){
    for(const t of [m.map,m.normalMap,m.roughnessMap,m.bumpMap])if(t)maps.add(t)
    m.dispose()
   }
   for(const map of maps)map.dispose()
   parts.clear()
  }
 }
}
