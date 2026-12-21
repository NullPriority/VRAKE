import {neutral,type Mode,type Track,type Actions,type Solid,type Snapshot,type Physics,type Rules,type SetupOptions} from './contracts'
import {flowStage,flowTargets,setupFlow} from './flow'
import {createYard,yardRules} from './yard'
import {createTrack,createRules,createEndlessTrack} from './world'
import {stage} from './world/endless'
import {createPhysics} from './sim'
import {repairInterval} from './sim/damage'

export function trackFor(mode:Mode,endless=false,options?:SetupOptions):Track{
 const track:Track=mode==='yard'?createYard(options?.showcase):mode==='fare'&&endless?createEndlessTrack(0,options):createTrack(mode)
 track.tune=options?.tune
 track.seed=options?.seed??42
 track.drivetrain=options?.drivetrain??'awd'
 if(mode!=='yard')setupFlow(track)
 return track
}
export const rulesFor=(track:Track)=>track.mode==='yard'?yardRules():createRules(track)
/** One fixed-order reducer shared with the headless practice verifier. */
export class Run {
 frame:Snapshot
 private previous?:{index:number;x:number}
 private flowEpoch=0
 private future?:Solid[]
 private nextDeck=0
 constructor(readonly track:Track, readonly sim:Physics, readonly rules:Rules){
  this.frame={mode:track.mode,car:sim.read(),hud:rules.initial(),traffic:sim.traffic?.()??rules.traffic(0)}
 }
 static async start(mode:Mode,lane=0,endless=false,options?:SetupOptions){
  const track=trackFor(mode,endless,options)
  if(mode==='yard'&&[6.3,12,24,-12,-24].includes(lane))track.spawn.p.x=lane
  return new Run(track,await createPhysics(track),rulesFor(track))
 }
 step(a:Actions){
  const {car,hud,mode}=this.frame
  if(hud.status!=='driving') return this.frame
  if(this.track.plateau&&this.track.endless&&hud.service?.phase==='alighting'&&this.sim.primeStatic){
   if(!this.future){
    const i=hud.stage??0,seed=this.track.seed??42
    const x=stage(i,hud.stageX,this.track.theme,seed).routes[0].nextPickup.x
    this.future=stage(i+1,x,this.track.theme,seed).solids.slice().sort((a,b)=>Number(!!b.points)-Number(!!a.points))
    this.nextDeck=0
   }
   // Stop at one mesh or a small run of lightweight boxes, independent
   // of wall clock. Local physics and server validation use identical order.
   for(let n=0;n<18&&this.nextDeck<this.future.length;n++){
    const s=this.future[this.nextDeck]
    if(s.points&&hud.service.elapsed%4!==0)break
    this.sim.primeStatic(s);this.nextDeck++
    if(s.points)break
   }
  }
  const pre=this.rules.before?.(car,a,this.frame.traffic)
  if(pre?.recover) this.sim.recover(pre.recover)
  const plan=mode==='descent'||this.track.endless?flowTargets(this.track,hud.tick+1-this.flowEpoch,car,hud.stage??0,hud.stageX):this.rules.traffic(hud.tick+1)
  const next=this.sim.step(pre?.hold?{...neutral(),handbrake:true}:pre?.braking?{...neutral(),brake:1,steer:a.steer}:pre?.neutral?neutral():a,plan)
  let traffic=this.sim.traffic?.()??plan
  const action=this.rules.advance(next,a,traffic)
  if(this.track.endless&&action.hud.stage!==hud.stage){
   const id=action.hud.stage!
   if(id!==(hud.stage??0)+1||!this.sim.stream)throw Error('Lost downhill section sequence')
   // Only the committed destination creates its child district. Keep the
   // entire last connector until service at the next drop, no car warp.
   const seed=this.track.seed??42
   const seeded=this.track.seed!==undefined
   const x=action.hud.stageX??0
   const retire=this.previous?stage(this.previous.index,this.previous.x,this.track.theme,this.track.plateau?seed:undefined).solids.map(s=>s.id):[]
   if(seeded)retire.push(...traffic.map(s=>s.id))
   this.flowEpoch=action.hud.tick
   const insert=stage(id,x,this.track.theme,this.track.plateau?seed:undefined).solids.concat(seeded?flowStage(id,seed,0,x,this.track.theme,this.track.plateau):[])
   this.previous={index:id-1,x:hud.stageX??0}
   this.sim.stream(retire,insert)
   this.future=undefined
   const keys=new Set(retire)
   this.track.solids=this.track.solids.filter(s=>!keys.has(s.id)).concat(insert)
   traffic=this.sim.traffic?.()??[]
  }
  if(action.refill) this.sim.refill()
  if(action.refill&&action.hud.deliveries&&action.hud.deliveries%repairInterval===0)this.sim.repair?.()
  if(action.recover) this.sim.recover(action.recover)
  this.frame={mode,car:action.recover||action.refill?this.sim.read():next,hud:action.hud,traffic}
  return this.frame
 }
 dispose(){this.sim.dispose()}
}
