import type { Mode, Rules, Track } from '../contracts'
import {Descent} from '../modes/descent'
import {Fare} from '../modes/fare'
import {buildStreets,type Streets} from './streets'

export const createTrack=(mode:Mode):Streets=>buildStreets(mode)
export function createRules(track:Track):Rules{
  if(!('links' in track))throw new Error('createRules requires Tidebreak street data')
  return track.mode==='descent'?new Descent(track as Streets):new Fare(track as Streets)
}
