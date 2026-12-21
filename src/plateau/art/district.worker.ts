import * as T from 'three/webgpu'
import {buildPlateau} from '../geometry'
import {plateauJobs} from '../art'
import {pack} from './transfer'
import type {Streetscape} from '../../art/world/modules/surfacing'
import type {ground} from '../../surfaces'

// The worker has no DOM and never allocates a renderer.
const slot=(name:string)=>{
 const material=new T.MeshStandardNodeMaterial()
 material.userData.slot=name
 return material
}
const palette={asphalt:slot('asphalt'),concrete:slot('concrete'),paint:slot('paint'),fixtures:slot('fixtures')} as Streetscape
const coast={grass:slot('grass')} as ReturnType<typeof ground>
const buildings=slot('buildings')
self.onmessage=({data})=>{
 const {id,x,theme,seed}=data
 try{
  const group=new T.Group(),leg=buildPlateau(id,x,theme,seed)
  for(const job of plateauJobs(leg,group,palette,coast,buildings,true)){
   job()
   while(group.children.length){
    const node=group.children[0],buffers=new Set<ArrayBuffer>()
    const item=pack(node,buffers)
    group.remove(node)
    self.postMessage({id,x,item},{transfer:[...buffers]})
   }
  }
  self.postMessage({id,x,done:true})
 }catch(e){self.postMessage({id,x,error:String(e)})}
}
