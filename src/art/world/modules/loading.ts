import * as T from 'three/webgpu'
import type { V } from '../../../contracts'
import type { StreetModule } from '../../../world/kit'
import { batches, deck, grouped, markings } from './piece'
import { surfaces } from './surfacing'

type Region={
 pieces:StreetModule[]
 bounds:T.Box3
 main?:T.Group
 detail?:T.Group
}
const key=(m:StreetModule)=>Math.floor((m.a.x+m.b.x)/148)+'/'+Math.floor((m.a.z+m.b.z)/148)

function retire(group?:T.Group){
 if(!group)return
 group.removeFromParent()
 group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
}

/** The city recipe and collision manifest are stable. This optional
 * residency policy controls only meshes, never route choice / contacts. */
export class StreetChunks{
 readonly root=new T.Group()
 readonly regions=new Map<string,Region>()
 private palette=surfaces()
 private last=new T.Vector3(Infinity,Infinity,Infinity)
 private camera=new T.Vector3()
 private addresses=new Set<string>()
 private destroyed=false
 constructor(modules:StreetModule[]){
  this.root.name='Lowerworks street pieces'
  this.extend(modules)
 }
 /** Add new modules without rebuilding unrelated areas. An existing address
  * cannot silently change dimensions under a live collision fixture. */
 extend(modules:StreetModule[]){
  if(this.destroyed)throw new Error('Disposed street kit')
  const pending=new Set<string>()
  for(const m of modules){
   if(this.addresses.has(m.id)||pending.has(m.id))throw new Error('Duplicated street address '+m.id)
   pending.add(m.id)
  }
  for(const m of modules){
   const id=key(m)
   this.addresses.add(m.id)
   if(!this.regions.has(id))this.regions.set(id,{pieces:[],bounds:new T.Box3()})
   const area=this.regions.get(id)!
   area.pieces.push(m)
   for(const port of m.ports){
    const p=new T.Vector3().copy(port.p),w=m.width*.5
    area.bounds.expandByPoint(p.clone().addScalar(w))
    area.bounds.expandByPoint(p.clone().addScalar(-w))
   }
   if(area.main)this.unload(id)
  }
  if(Number.isFinite(this.last.x))this.update(this.last,true)
 }
 private construct(region:Region,id:string,detail:boolean){
  const collection=batches()
  for(const m of region.pieces){
   if(!detail)deck(m,collection)
   markings(m,collection,detail)
  }
  const result=grouped(collection,this.palette,(detail?'Trim ':'Deck ')+id)
  result.userData.modules=region.pieces.map(item=>item.id)
  this.root.add(result)
  return result
 }
 load(id:string,detail=true){
  const area=this.regions.get(id)
  if(!area)throw new Error('Unknown street region '+id)
  area.main??=this.construct(area,id,false)
  if(detail)area.detail??=this.construct(area,id,true)
 }
 unload(id:string){
  const area=this.regions.get(id)
  if(!area)return
  retire(area.main)
  retire(area.detail)
  area.main=area.detail=undefined
 }
 update(position:V,force=false){
  this.camera.copy(position)
  if(!force&&this.last.distanceToSquared(this.camera)<16)return
  this.last.copy(this.camera)
  for(const [id,r] of this.regions){
   const range=r.bounds.distanceToPoint(this.camera)
   // Keep all current playable streets visible across the entire district.
   // Larger procedural expansions can retire after crossing the outer radius.
   if(range>350){this.unload(id);continue}
   if(range<=304)this.load(id,range<=88)
   if(range>111&&r.detail){retire(r.detail);r.detail=undefined}
  }
 }
 dispose(){
  if(this.destroyed)return
  this.destroyed=true
  for(const [id] of this.regions)this.unload(id)
  this.regions.clear()
  this.addresses.clear()
  const maps=new Set<T.Texture>()
  for(const material of Object.values(this.palette)){
   for(const texture of [material.map,material.normalMap,material.roughnessMap,material.bumpMap])if(texture)maps.add(texture)
   material.dispose()
  }
  for(const map of maps)map.dispose()
  this.root.removeFromParent()
 }
}
