import {neutral,type Mode,type Track,type Actions,type Snapshot,type Physics,type Rules} from './contracts'
import {createYard,yardRules} from './yard'
import {createTrack,createRules} from './world'
import {createPhysics} from './sim'

export const trackFor=(mode:Mode)=>mode==='yard'?createYard():createTrack(mode)
export const rulesFor=(track:Track)=>track.mode==='yard'?yardRules():createRules(track)
/** One fixed-order reducer shared with the headless practice verifier. */
export class Run {
 frame:Snapshot
 constructor(readonly track:Track, readonly sim:Physics, readonly rules:Rules){
  this.frame={mode:track.mode,car:sim.read(),hud:rules.initial(),traffic:sim.traffic?.()??rules.traffic(0)}
 }
 static async start(mode:Mode,lane=0){
  const track=trackFor(mode)
  if(mode==='yard'&&[6.3,12,24,-12,-24].includes(lane))track.spawn.p.x=lane
  return new Run(track,await createPhysics(track),rulesFor(track))
 }
 step(a:Actions){
  const {car,hud,mode}=this.frame
  if(hud.status!=='driving') return this.frame
  const pre=this.rules.before?.(car,a,this.frame.traffic)
  if(pre?.recover) this.sim.recover(pre.recover)
  const plan=this.rules.traffic(hud.tick+1)
  const next=this.sim.step(pre?.neutral?neutral():a,plan)
  const action=this.rules.advance(next,a)
  if(action.refill) this.sim.refill()
  if(action.recover) this.sim.recover(action.recover)
  this.frame={mode,car:action.recover||action.refill?this.sim.read():next,hud:action.hud,traffic:this.sim.traffic?.()??plan}
  return this.frame
 }
 dispose(){this.sim.dispose()}
}
