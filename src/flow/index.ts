import type {Car,Solid,Track,DistrictTheme} from '../contracts'
import {trafficAt,type Streets} from '../world/streets'
import {plateauTraffic} from '../plateau/traffic'
import {descent,district} from './routes'

const hills=new WeakMap<Track,ReturnType<typeof descent>>()
const districts=new Map<string,ReturnType<typeof district>>()
function fleet(index:number,seed:number,x=0,theme:DistrictTheme='city',plateau=false){
 const key=(plateau?'hill/':'')+theme+'/'+seed+'/'+index+'/'+x
 const known=districts.get(key)
 if(known)return known
 const lanes=plateau?plateauTraffic(index,seed,x,theme):district(index,seed,x,theme)
 if(districts.size===6)districts.delete(districts.keys().next().value!)
 districts.set(key,lanes)
 return lanes
}
const first=(track:Track)=>(track as Track&{startStage?:number}).startStage??0
export function setupFlow(track:Track):void{
 const seed=track.seed??42
 if(track.endless){
  track.seed=seed
  const at=first(track)
  track.solids=track.solids.filter(s=>s.kind!=='traffic').concat(flowStage(at,seed,0,track.spawn.p.x,track.theme,track.plateau))
 }else if(track.mode==='descent'){
  const cars=descent(track as Streets,seed)
  hills.set(track,cars)
  track.solids=track.solids.filter(s=>s.kind!=='traffic').concat(cars.map(move=>move(0,undefined,true)))
 }
}

/** Fare ticks count from district activation. New streets start
 * with a fresh fleet even on long, untimed shifts. */
export function flowStage(index:number,seed:number,tick=0,x=0,theme:DistrictTheme='city',plateau=false):Solid[]{
 return fleet(index,seed,x,theme,plateau).map(move=>move(tick,undefined,true))
}

export function flowTargets(track:Track,tick:number,car?:Car,stage=first(track),x=0):Solid[]{
 if(track.endless){
  if(track.seed===undefined)return []
  return fleet(stage,track.seed,x,track.theme,track.plateau).map(move=>move(tick,car))
 }
 const cars=hills.get(track)
 if(cars)return cars.map(move=>move(tick,car))
 return track.mode==='yard'?[]:trafficAt(track as Streets,tick)
}
