import {berms} from './berms'
import {vertical} from './vertical'
import {transfer} from './transfer'
import type {EndlessStage} from '../world/endless'
import type {Feature} from './types'
import {conflicts} from './clearance'

export function urbanize(s:EndlessStage){
 const features:Feature[]=[...transfer(s),...vertical(s),...berms(s)]
 s.features=features
 s.solids=s.solids.filter(o=>o.family!=='facade'||!conflicts(features,o.p,Math.max(o.size.x,o.size.z)*.65))
 for(const f of features)for(const [i,d] of f.decks.entries()){
  if(d.visualOnly||!d.points.length)continue
  s.solids.push({id:'city/'+s.index+'/'+f.id+'/'+i,family:'ribbon',kind:'road',points:d.points,surface:d.surface??(s.theme==='city'?'asphalt':s.theme),p:{x:0,y:0,z:0},q:{x:0,y:0,z:0,w:1},size:{x:1,y:1,z:1}})
 }
 for(const f of features)if(f.solids)s.solids.push(...f.solids)
 return s
}
