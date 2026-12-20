import type {Impact,V} from '../contracts'
import { profile } from './profile'

interface Episode { emitted:number;quiet:number;absent:number;peak:number;sequence:number;active:boolean }
interface Candidate extends Impact {part:string;substep:number}
interface Emission extends Candidate {
  tick:number;sequence:number
  severityMethodId:typeof profile.severityMethodId
  severityMetric:typeof profile.severityMetric
  impactSeverityMmps:number;emittedRiseMmps:number
}
const policy=profile.episode
/** Impulses are per physical contact (N·s); severity uses pre-solve relative point speed only. */
export class Contacts {
  readonly pairs=new Map<string,Episode>()
  readonly candidates=new Map<string,Candidate>()
  substep=0
  observe(part:string,id:string,speed:number,point:V,impulse:number,direct=true,normal?:V,relative?:V,breakaway=false){
    const key=part+'/'+id
    const candidate=Math.floor(Math.max(0,speed)*1000+.5)
    if (!Number.isFinite(candidate)) throw Error('Invalid impact velocity')
    const old=this.candidates.get(key)
    if(!old || old.speed<candidate) this.candidates.set(key,{id,part,substep:this.substep,speed:candidate,point,impulse,direct,normal,relative,breakaway})
    if(!this.pairs.has(key)) this.pairs.set(key,{emitted:0,quiet:0,absent:0,peak:0,sequence:0,active:false})
  }
  reduce(tick=0){
    const emitted:Emission[]=[]
    for (const key of [...this.pairs.keys()].sort()){
      const state=this.pairs.get(key)!
      const candidate=this.candidates.get(key), level=candidate?.speed??0
      if(level>policy.quiet&&!state.active){state.active=true;state.sequence++}
      state.peak=Math.max(level,state.peak)
      if(candidate&&level>=policy.minimum&&level-state.emitted>=policy.rise){
        emitted.push({...candidate,speed:level/1000,tick,sequence:state.sequence,
          severityMethodId:profile.severityMethodId,severityMetric:profile.severityMetric,
          impactSeverityMmps:level,emittedRiseMmps:level-state.emitted})
        state.emitted=level
      }
      if (!state.active) continue
      state.quiet=level<=policy.quiet?state.quiet+1:0
      state.absent=candidate?0:state.absent+1
      if(state.quiet>=policy.quietTicks||state.absent>=policy.absentTicks){
        state.active=false; state.quiet=state.absent=state.peak=state.emitted=0
      }
    }
    this.candidates.clear()
    return emitted
  }
}
