import {normalizeTune,isStockTune} from '../garage/build'
import type {Snapshot,SetupOptions} from '../contracts'
import {DRIVERS,driverSlot} from '../drivers/roster'
import type {RunLine,Sample} from './types'
import {courseSlot,ruleId} from '../tape'

export type Ladder=Pick<RunLine,'mode'|'theme'|'seed'|'drive'|'tune'|'plateau'>
export function bracket(mode:Ladder['mode'],o:SetupOptions):Ladder{
 return {mode,plateau:mode==='fare'&&o.plateau||undefined,tune:isStockTune(o.tune)?undefined:normalizeTune(o.tune),theme:mode==='fare'?o.theme??'city':'city',seed:o.seed,drive:o.drivetrain}
}
export const ladderKey=(b:Ladder)=>[ruleId,b.mode,b.theme,b.seed,b.drive].join('/')+courseSlot(!!b.plateau,b.drive)+(b.tune?'/'+Object.values(normalizeTune(b.tune)).join('.'):'')
export const rank=(a:RunLine,b:RunLine)=>(a.mode==='fare'?b.score-a.score:0)||a.ticks-b.ticks||b.score-a.score||Number(a.source==='demo')-Number(b.source==='demo')||a.created-b.created||a.id.localeCompare(b.id)
export function unique(lines:RunLine[],b:Ladder){
 const seen=new Set<string>()
 return lines.filter(l=>ladderKey(l)===ladderKey(b)&&l.poses.length>=2).sort(rank).filter(l=>{
  if(seen.has(l.id))return false
  seen.add(l.id);return true
 })
}
const round=(n:number)=>Math.round(n*1000)/1000
/** Display keyframes are sampled from solved ticks, ahead of camera interpolation. */
export class Trail {
 poses:Sample[]=[]
 append({hud:h,car:{p,q}}:Snapshot,last=false){
  const prev=this.poses.at(-1)
  if(prev&&(prev[0]>=h.tick||(!last&&h.tick%12&&prev[8]===h.score&&prev[9]===(h.stage??0))))return
  const row:Sample=[h.tick,round(p.x),round(p.y),round(p.z),round(q.x),round(q.y),round(q.z),round(q.w),h.score,h.stage??0,h.stageX??0]
  if(h.nextX!==undefined)row.push(h.nextX)
  this.poses.push(row)
 }
 finish(s:Snapshot,o:SetupOptions,id:string,source:RunLine['source']='local',created=Date.now()):RunLine{
  if(s.mode==='yard'||s.mode==='descent'&&s.hud.status!=='finished'||s.mode==='fare'&&(!s.hud.endless||s.hud.sandbox||!s.hud.deliveries))throw Error('Complete a timed run')
  this.append(s,true)
  const driver=driverSlot(o.driver??0)
  return {id,...bracket(s.mode,o),driver,name:DRIVERS[driver].name,source,created,poses:this.poses,ticks:s.hud.tick,score:s.hud.score,deliveries:s.hud.deliveries??0}
 }
}
