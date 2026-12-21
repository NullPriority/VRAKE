import * as T from 'three/webgpu'
import type {Track,Snapshot} from '../../contracts'
import type {Environment} from '../../assets'
import {createCarrierArt} from '../../urban/carrierArt'
import {plateauJobs} from '../../plateau/art'
import {boroughJobs} from '../../urban/boroughs'
import {streets,underneath} from '../../urban/render'
import {unpackArt,type ParcelMesh} from '../../plateau/art/transfer'
import {finish as facadePaint} from '../../scenery/mesh'
import {panels} from '../../urban/art/painting'
import {forks} from '../../plateau/art/forks'
import {stage,spacing,stageFall,warmStage} from '../../world/endless'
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
  if(m instanceof T.InstancedMesh)m.dispose()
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
 type Pending={id:number;x:number;work:ReturnType<typeof warmStage>;ready:boolean;done:boolean;failed:boolean;items:ParcelMesh[]}
 let build:Worker|undefined,nextArt:Pending|undefined,disabled=false
 let slots:Record<string,T.Material>|undefined
 function request(id:number,x:number){
  const pending:Pending={id,x,work:warmStage(id,x,track.theme,track.seed),ready:false,done:false,failed:false,items:[]}
  nextArt=pending
  try{
   if(!build){
    build=new Worker(new URL('../../plateau/art/district.worker.ts',import.meta.url),{type:'module',name:'vrake-streets'})
    build.onmessage=({data})=>{
     if(!nextArt||nextArt.id!==data.id||nextArt.x!==data.x)return
     if(data.item)nextArt.items.push(data.item)
     if(data.done)nextArt.done=true
     if(data.error){nextArt.failed=true;disabled=true;console.warn('Using local street builder',data.error)}
    }
    build.onerror=()=>{disabled=true;if(nextArt)nextArt.failed=true}
   }
   build.postMessage({id,x,theme:track.theme??'city',seed:track.seed??42})
  }catch{disabled=true;pending.failed=true}
  return pending
 }
 function prepare(id:number,x:number,streamed=false){
  const leg=stage(id,x,track.theme,track.plateau?track.seed:undefined),district=new T.Group()
  district.name='District '+id+' · '+leg.title
  if(id===0)harbor(leg,district,palette)
  district.userData.stage=id
  district.userData.stageX=x
  const jobs=streamed?[()=>forks(leg,district,palette)]:leg.plateau?plateauJobs(leg,district,palette,coast,buildings):[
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
 function mount(id:number,x:number,streamed=false){
  let part=parts.get(id)
  if(part&&part.x!==x){
   discard(part.district,shared)
   parts.delete(id)
   part=undefined
  }
  if(!part){
   part=prepare(id,x,streamed)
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
 // Assemble one transferred group at a time. A missed deadline or a
 // blocked worker falls back to the same synchronous builder.
 function streamNext(id:number,x:number,along:number){
  const existing=parts.get(id)
  if(nextArt&&(nextArt.id!==id||nextArt.x!==x)){
   build?.terminate();build=undefined;nextArt=undefined
  }
  if(!track.plateau||typeof Worker==='undefined'||(!nextArt&&(existing?.x===x||disabled)))return mount(id,x)
  const p=nextArt?.id===id&&nextArt.x===x?nextArt:request(id,x)
  if(p.failed||along>600&&!p.done){
   nextArt=undefined
   if(existing){discard(existing.district,shared);parts.delete(id)}
   return mount(id,x)
  }
  if(!p.ready){
   p.ready=!!p.work.next().done
   if(!p.ready&&along<510)return
   if(!p.ready){while(!p.work.next().done){}p.ready=true}
  }
  const part=mount(id,x,true)
  if(!slots){
   const walls=facadePaint(),garden=new T.MeshStandardNodeMaterial({map:panels(),vertexColors:true,side:T.DoubleSide,roughness:.76,metalness:.072})
   shared.add(walls);shared.add(garden)
   slots={...palette,grass:coast.grass,buildings,walls,garden}
  }
  if(part.jobs.length)part.jobs.shift()!()
  if(p.items.length){
   const deadline=performance.now()+1.25
   do{part.district.add(unpackArt(p.items.shift()!,slots))}while(p.items.length&&(along>570||performance.now()<deadline))
  }
  if(p.done&&!p.items.length){nextArt=undefined;return part}
 }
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
   let live=mount(active,hud.stageX??track.spawn.p.x)
   if(nextArt&&nextArt.id===active){
    // A teleport, spectator seek or slow machine can skip the deadline.
    // Never expose a partial district or a second overlapping copy.
    if(!nextArt.ready||!nextArt.done||nextArt.items.length){
     discard(live.district,shared);parts.delete(active)
     live=mount(active,hud.stageX??track.spawn.p.x)
    }
    nextArt=undefined
   }
   if(!live.district.visible)finish(live)
   if(ahead!==undefined){
    const next=streamNext(active+1,ahead,along)
    if(next&&along>660)finish(next)
    else if(next){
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
   build?.terminate();nextArt=undefined
   carrier.dispose();fleet.dispose()
   discard(root,shared)
   const maps=new Set<T.Texture>()
   for(const paint of shared){
    const m=paint as T.MeshStandardNodeMaterial
    for(const t of [m.map,m.normalMap,m.roughnessMap,m.bumpMap])if(t)maps.add(t)
    m.dispose()
   }
   for(const map of maps)map.dispose()
   parts.clear()
  }
 }
}
