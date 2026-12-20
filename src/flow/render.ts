import {Vector3,type Group} from 'three/webgpu'
import type {Solid} from '../contracts'
import {createTraffic,disposeTraffic,resetTraffic,spinTraffic} from '../traffic'

/** Use the solved poses, including any spin or displacement from a crash.
 * Lifetime follows the stream in the snapshot, independent of the scenery. */
export function mountTraffic(root:Group,solids:Solid[]){
 const actors=new Map<string,Group>()
 const heading=new Vector3(),travel=new Vector3()
 let last=-1
 function apply(traffic:Solid[],tick:number){
  for(const [id,actor] of actors)if(!traffic.some(s=>s.id===id&&s.family===actor.userData.sourceFamily)){
   disposeTraffic(actor)
   actors.delete(id)
  }
  for(const s of traffic){
   let actor=actors.get(s.id)
   if(!actor){
    actor=createTraffic(s)
    actor.userData.sourceFamily=s.family
    actors.set(s.id,actor)
    root.add(actor)
   }else if(tick<last)resetTraffic(actor)
   else if(tick>last){
    heading.set(0,0,-1).applyQuaternion(s.q)
    spinTraffic(actor,travel.copy(s.p).sub(actor.position).dot(heading))
   }
   actor.position.copy(s.p)
   actor.quaternion.copy(s.q)
  }
  last=tick
 }
 apply(solids.filter(s=>s.kind==='traffic'),0)
 return {apply,dispose(){
  for(const actor of actors.values())disposeTraffic(actor)
  actors.clear()
 }}
}
