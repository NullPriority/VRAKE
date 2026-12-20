import {HZ,neutral,type Car,type HUD,type Rules,type V,type Actions,type Solid} from '../contracts'
import {at,location,trafficAt,type Streets} from '../world/streets'
import {Skills} from './skills'
import {heavyContact} from './fare'

export class Descent implements Rules {
  tick=0
  sector=1
  along=18
  private previous:V
  private frozen?:HUD
  private t:Streets
  private skills=new Skills()
  private credit?:HUD['credit']
  constructor(t:Streets){this.t=t;this.previous=t.spawn.p}
  traffic(tick:number){return trafficAt(this.t,tick)}
  private hud(status:HUD['status']='driving'):HUD{
    const t=this.t
    const next=t.sectors[Math.min(t.sectors.length-1,this.sector)]
    const p=at(t,next.at).p
    const current=at(t,this.along)
    const guide=at(t,Math.min(next.at,this.along+(Math.abs(current.l.bend)/current.l.length>.045?15:30))).p
    const turn=at(t,this.along+42).l.bend
    const now=current.l.bend
    const cue=turn||now
    const message=status==='wrecked'?'DNF · Wrecked':status==='timeout'?'DNF · Time limit':
      status==='finished'?'Tideglass · Finish':
      this.along>398&&this.along<547?'Hairpin right · Needle Point':
      this.along>663&&this.along<743?'Jump left · Bypass right':
      this.along>918&&this.along<1028?'Dirt chicane · Right then left':
      cue?(cue>0?'Right':'Left')+' · '+next.name:next.name
    // Time remains the finish and personal-ghost criterion. The style
    // score is independent, with 15 points per second left on the clock.
    const bonus=status==='finished'?Math.max(0,Math.floor((180*HZ-this.tick)*15/HZ)):0
    return {status,tick:this.tick,limit:180*HZ,score:this.skills.stunts+bonus,credit:this.credit,bonus,pending:0,progress:Math.max(0,Math.min(1,(this.along-18)/(t.finish-18))),
      message,dwell:0,fareTicks:0,recovery:0,guide,targets:[{type:next.at===t.finish?'finish':'gate',label:next.name,p}]}
  }
  initial(){return this.hud()}
  advance(c:Car,a:Actions=neutral(),traffic:Solid[]=[]){
    if(this.frozen)return {hud:this.frozen}
    const events=this.skills.update(this.tick,c,a,traffic,c.impacts.some(i=>!i.breakaway&&heavyContact(i)),[])
    if(events.length){
      const best=events.reduce((x,y)=>x.points>y.points?x:y)
      this.credit={tick:this.tick+1,label:best.label+(events.length>1?' combo':''),points:events.reduce((n,x)=>n+x.points,0)}
    }
    this.tick++
    const t=this.t, next=t.sectors[this.sector], gate=at(t,next.at)
    const signed=(p:V)=>(p.x-gate.p.x)*Math.sin(gate.h)-(p.z-gate.p.z)*Math.cos(gate.h)
    const cross=(c.p.x-gate.p.x)*Math.cos(gate.h)+(c.p.z-gate.p.z)*Math.sin(gate.h)
    const loc=location(t,c.p)
    if(!c.wreck&&signed(this.previous)<0&&signed(c.p)>=0&&Math.abs(cross)<10&&Math.abs(c.p.y-gate.p.y)<10)this.sector++
    this.previous=c.p
    this.along=Math.min(loc.s,t.sectors[this.sector]?.at??t.finish)
    if(c.wreck||c.p.y< -5||loc.residual>60*60)this.frozen=this.hud('wrecked')
    else if(this.sector>=t.sectors.length)this.frozen=this.hud('finished')
    else if(this.tick>=180*HZ)this.frozen=this.hud('timeout')
    return {hud:this.frozen??this.hud()}
  }
}
