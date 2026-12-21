import {HZ,type Snapshot} from '../contracts'
import {riders,type RiderName} from './roster'
import {passenger26} from './passenger26'
import cuts from './cuts26.json'
import {lines} from './lines'
import timings from './cues.json'

export type Rider=RiderName
export type Cue=keyof typeof lines.Nori
export const roster=Object.keys(lines) as (keyof typeof lines)[]
export type Quote={bank?:string;id:string;who:Rider;cue:Cue;text:string;start:number;seconds:number;tick:number}
const travel=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z)

/** Voice selection is strictly presentational. Never touch a physics input or random stream. */
export class PassengerDirector {
 private cursors=new Map<string,number>()
 private last=-Infinity
 private air=0
 private slow=0
 private slip=0
 private count=0
 private said=new Set<Cue>()
 private previous?:Snapshot
 private take=0
 reset(){this.last=-Infinity;this.air=this.slow=this.slip=this.count=0;this.previous=undefined;this.said.clear()}
 select(who:Rider,cue:Cue,tick:number,endless=false):Quote{
  const original=lines[who as keyof typeof lines]
  const choices=(!endless&&original?original:passenger26[who])[cue],slot=who+cue+(endless?'shift':'')
  const i=this.cursors.get(slot)??(this.take++%choices.length)
  this.cursors.set(slot,(i+1)%choices.length)
  const id=cue+i
  const legacy=(timings[who as keyof typeof timings] as Record<string,number[]>|undefined)?.[id]
  const [start,seconds]=legacy??(cuts[who] as Record<string,number[]>)[id]
  return {who,id,cue,text:choices[i],start,seconds,tick,bank:legacy?undefined:who}
 }
 step(frame:Snapshot,blocked=false):Quote|undefined{
  if(frame.mode!=='fare')return
  const {car:c,hud:h}=frame
  const old=this.previous
  this.previous=frame
  if(!old||h.status!=='driving')return
  const who=riders[h.service?.rider??h.rider??-1]
  if(!who)return
  const t=h.tick, gap=(t-this.last)/HZ
  if(h.service?.phase==='boarding'&&old.hud.service?.phase!=='boarding'){
   this.said.clear();this.slow=this.slip=this.air=this.count=0
  }
  if(blocked)return
  const play=(cue:Cue)=>{
   this.said.add(cue);this.last=t;this.count++
   return this.select(who,cue,t,!!h.endless)
  }
  if(h.service){
   if(h.service.phase==='boarding'&&!this.said.has('pickup')&&h.service.elapsed>HZ*1.28&&gap>4)return play('pickup')
   if(h.service.phase==='alighting'&&!this.said.has('paid')&&h.service.elapsed>HZ*.68&&gap>3.5)return play('paid')
   return
  }
  if(!h.passenger)return
  this.slow=c.speed<4?this.slow+1:0
  this.slip=c.wheels.some(w=>w.contact&&Math.abs(w.lateralSlip??0)>3.2)?this.slip+1:0
  this.air=c.airborne?this.air+1:0
  if(gap<4.1||this.count>=5)return
  const near=h.targets[0]&&travel(h.targets[0].p,c.p)<38
  if(!this.said.has('hit')&&c.impacts.some(i=>i.direct&&i.speed>5.5&&(!i.part?.startsWith('wheel')||i.speed>14)))return play('hit')
  if(!this.said.has('air')&&this.air>=23)return play('air')
  if(!this.said.has('drift')&&this.slip>=24)return play('drift')
  if(!this.said.has('boost')&&old.car.tools.kick&&!c.tools.kick)return play('boost')
  if(gap<6.8)return
  if(!h.sandbox&&!this.said.has('hurry')&&h.fareTicks>0&&h.fareTicks<=7*HZ&&!near)return play('hurry')
  if(!this.said.has('slow')&&this.slow>HZ*1.6&&!near)return play('slow')
  if(!this.said.has('near')&&near&&c.speed>6&&gap>8)return play('near')
 }
}
