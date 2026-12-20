import type {Car,Solid,Track} from '../contracts'
import {trafficAt,type Streets} from '../world/streets'
import {descent,district} from './routes'

const hills=new WeakMap<Track,ReturnType<typeof descent>>()
const circuits=new Map<string,ReturnType<typeof district>>()
function loop(index:number,seed:number){
 const key=seed+'/'+index
 const known=circuits.get(key)
 if(known)return known
 const lanes=district(index,seed)
 if(circuits.size===6)circuits.delete(circuits.keys().next().value!)
 circuits.set(key,lanes)
 return lanes
}
const first=(track:Track)=>(track as Track&{startStage?:number}).startStage??0
export function setupFlow(track:Track):void{
 const seed=track.seed??42
 if(track.endless){
  track.seed=seed
  const at=first(track)
  track.solids=track.solids.filter(s=>s.kind!=='traffic').concat(flowStage(at,seed),flowStage(at+1,seed))
 }else if(track.mode==='descent'){
  const cars=descent(track as Streets,seed)
  hills.set(track,cars)
  track.solids=track.solids.filter(s=>s.kind!=='traffic').concat(cars.map(move=>move(0,undefined,true)))
 }
}

export function flowStage(index:number,seed:number,tick=0):Solid[]{
 return loop(index,seed).map(move=>move(tick,undefined,true))
}

export function flowTargets(track:Track,tick:number,car?:Car,stage=first(track)):Solid[]{
 if(track.endless){
  if(track.seed===undefined)return []
  const result:Solid[]=[]
  for(let i=Math.max(first(track),stage-1);i<=stage+1;i++){
   for(const move of loop(i,track.seed))result.push(move(tick,car))
  }
  return result
 }
 const cars=hills.get(track)
 if(cars)return cars.map(move=>move(tick,car))
 return track.mode==='yard'?[]:trafficAt(track as Streets,tick)
}
