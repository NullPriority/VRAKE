import type { Mode, Rules, Track, SetupOptions } from '../contracts'
import {Descent} from '../modes/descent'
import {Fare} from '../modes/fare'
import {buildStreets,type Streets} from './streets'
import {stage} from './endless'
import {Endless} from '../modes/endless'

export const createTrack=(mode:Mode):Streets=>buildStreets(mode)
export function createEndlessTrack(index=0,options?:SetupOptions):Track&{startStage:number}{
  const first=stage(index,0,options?.theme,options?.plateau?options.seed:undefined)
  return {mode:'fare',endless:true,startStage:index,plateau:!!options?.plateau,seed:options?.seed,theme:first.theme,sandbox:!!options?.sandbox,
    spawn:{p:{...first.pickup,y:first.pickup.y+.08},q:{x:0,y:0,z:0,w:1}},
    solids:[...first.solids]}
}
export function createRules(track:Track):Rules{
  if(track.endless)return new Endless(track)
  if(!('links' in track))throw new Error('createRules requires Tidebreak street data')
  return track.mode==='descent'?new Descent(track as Streets):new Fare(track as Streets)
}
