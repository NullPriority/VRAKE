import { HZ, type Actions, type Car, type HUD, type Objective, type Rules, type Service, type Solid, type V } from '../contracts'
import { bays, distance, mix, onRoad, stops, trafficAt, waiting, type Streets } from '../world/streets'
import { award, stance, Style } from './style'
import { Recovery } from './recovery'
import { profile } from '../sim/profile'
import { Guidance } from './routes'
import {atPickup,planService,updateService} from './service'

export const shiftTicks=90*HZ
export const dwellTicks=Math.ceil(.4*HZ)
export const heavySpeed=profile.heavyThresholdMmps/1000
type Contact=Car['impacts'][number]&{severityMethodId?:string;severityMetric?:string;impactSeverityMmps?:number;emittedRiseMmps?:number}
export function heavyContact(event:Contact){
  if(!event.direct||/^(crate|sign)-/.test(event.id))return false
  if(event.severityMethodId===undefined)return event.speed>=heavySpeed
  return event.severityMethodId===profile.severityMethodId&&event.severityMetric===profile.severityMetric&&
    (event.impactSeverityMmps??0)>=profile.heavyThresholdMmps&&(event.emittedRiseMmps??0)>0
}
export const destinations=['Kiln Market','Pump House Nine','Tideglass Terminal']
export const jobs=[
  {id:'valve',name:'Nori',from:0,to:1,base:600,seconds:22,risk:'Easy'},
  {id:'ferry',name:'Kei',from:1,to:2,base:600,seconds:22,risk:'Easy'},
  {id:'spices',name:'Mina',from:2,to:0,base:1200,seconds:39,risk:'Hard'},
  {id:'film',name:'Sato',from:3,to:1,base:900,seconds:40,risk:'Medium'}
].map(j=>({...j,duration:j.seconds*HZ,open:0,close:shiftTicks}))
type Job=typeof jobs[number]
type Active={job:Job; deadline:number; style:Style; nav:Guidance;side:-1|1}
// A finite queue for the unranked practice map. Even impossible instant travel
// cannot consume more than one offer per dwell. No completed offer is recycled.
function manifest(wave:number):Job[]{
  if(!wave)return jobs
  return jobs.map(j=>({...j,id:j.id+'-'+wave}))
}
export const inBay=(p:V,b:V)=>Math.abs(p.y-b.y)<1.5&&distance(p,b)<=9
const junctions=[0,82,164].flatMap(x=>[0,-71,-142].map(z=>onRoad(x,z)))
function clear(a:V,b:V){
  for(let i=1;i<40;i++){
    const {x,z}=mix(a,b,i/40)
    if(((z< -21&&z> -61)||(z< -81&&z> -121))&&
       ((x>20&&x<74)||(x>90&&x<144)))return false
  }
  return true
}
// All junctions are on a two-way grid. Pick the shortest clear first leg with
// remaining orthogonal cost to avoid guiding players through solid blocks.
export function waypoint(from:V,to:V){
  if(clear(from,to))return to
  let best=to,cost=Infinity
  for(const j of junctions){
    const d=distance(from,j)
    const score=d+(clear(j,to)?distance(j,to):Math.abs(j.x-to.x)+Math.abs(j.z-to.z))
    if(d>9&&score<cost&&clear(from,j)){cost=score;best=j}
  }
  return best
}

export class Fare implements Rules {
  tick=0
  bank=0
  deliveries=0
  attempted=new Set<string>()
  spent=new Set<string>()
  ledger:{tick:number;id:string;event:string;value:number;source?:string}[]=[]
  active?:Active
  service?:Service
  private reserved?:Job
  private actors:Solid[]=[]
  dwell=0
  dwelling=''
  recovery=new Recovery()
  private note=''
  private expiry=0
  private frozen?:HUD
  private t:Streets
  constructor(t:Streets){this.t=t}
  traffic(tick:number){return trafficAt(this.t,tick)}
  private notify(note:string,duration=2){this.note=note;this.expiry=this.tick+Math.round(duration*HZ)}
  private available(){
    const wave=Math.floor(this.attempted.size/jobs.length)
    return manifest(wave).filter(j=>this.tick>=j.open&&this.tick<j.close&&!this.attempted.has(j.id))
  }
  private hud(p:V,status:HUD['status']='driving'):HUD{
    const a=this.active
    const fareTicks=a?Math.max(0,a.deadline-this.tick):0
    const targets:Objective[]=a?[{p:stops[a.job.to],type:'drop',label:destinations[a.job.to]}]:
      this.available().map((j):Objective=>({p:bays[j.from],type:'pickup',label:destinations[j.to]+' · '+j.base+' · '+j.risk}))
      .sort((x,y)=>distance(x.p,p)-distance(y.p,p))
    const guide=a?.nav.guide??(targets[0]?waypoint(p,targets[0].p):undefined)
    const service=this.recovery.serviceUntil-this.tick
    const dest=targets[0]?.label
    const riders=this.available().filter(j=>j.from!==this.service?.rider&&j.from!==a?.job.from)
      .map(j=>({rider:j.from,bay:j.from,name:j.name,curb:waiting[j.from]}))
    const message=status==='wrecked'?'Wrecked · banked fares kept':status==='finished'?'Shift complete':
      this.service?.phase==='boarding'?this.service.name+' is boarding':
      this.service?.phase==='alighting'?this.service.name+' is getting out':
      service>0?'Recovering · '+Math.ceil(service/HZ)+'s':
      this.recovery.qualified?'Hold T / D-pad ↓ to recover':
      this.dwell?'Keep still · '+(a?'Arriving':'Boarding'):
      this.expiry>this.tick?this.note:dest?(a?'Stop at ':'Pick up · ')+dest:'All fares attempted'
    const payout=a?award(a.job.base,fareTicks,a.job.duration,a.style.stunts,a.style.property):{pending:0}
    return {status,tick:this.tick,limit:shiftTicks,score:this.bank,...payout,passenger:a?.job.name,
      progress:this.tick/shiftTicks,dwell:this.dwell/dwellTicks,recovery:service>0?service/(8*HZ):this.recovery.progress,
      fareTicks,targets:status==='driving'?targets:[],message,guide,variety:a?.style.last.size,qualified:this.recovery.qualified,
      routes:a?.nav.routes,choice:a?.nav.choice,routeHint:a?.nav.hint,fareTotal:a?.job.duration,deliveries:this.deliveries,
      riders,service:this.service,rider:a?.job.from,riderSide:a?.side}
  }
  initial(){return this.hud(this.t.spawn.p)}
  private end(event:string){
    if(this.active)this.ledger.push({tick:this.tick,id:this.active.job.id,event,value:0})
    this.active=undefined
    this.service=undefined;this.reserved=undefined
    this.dwell=0;this.dwelling=''
  }
  before(c:Car,a:Actions,traffic?:Solid[]){
    if(this.frozen||c.wreck||this.tick>=shiftTicks)return {neutral:true}
    this.actors=traffic??this.traffic(this.tick)
    if(this.service)return {neutral:true,hold:true}
    if(this.active&&this.tick>=this.active.deadline){this.end('expired');this.notify('Fare expired · find another passenger')}
    const next=this.recovery.before(this.t,c,a,this.tick,this.actors)
    if(next.accepted)this.end('forfeit')
    if(next.complete)this.notify(next.recover?'Back on the road':'No clear road · restart with R')
    if(this.dwell&&!a.throttle&&!next.neutral)return {neutral:true,hold:true}
    return next
  }
  advance(c:Car,a:Actions){
    if(this.frozen)return {hud:this.frozen}
    const tick=this.tick
    if(this.active&&tick>=this.active.deadline)this.end('expired')
    const direct=new Set(c.impacts.filter(i=>i.direct).map(i=>i.id))
    const breaks=c.broken.filter(id=>!this.spent.has(id)&&direct.has(id)&&/^(crate|sign)-/.test(id)).sort()
    for(const id of c.broken)this.spent.add(id)
    if(c.wreck){
      this.end('wreck')
      this.recovery=new Recovery()
      this.tick++
      this.frozen=this.hud(c.p,'wrecked')
      return {hud:this.frozen}
    }
    let refill=false
    if(this.service){
      const step=updateService(this.service,c,tick+1)
      if(c.impacts.some(heavyContact)||!stance(c)||c.speed>2){
        this.end('interrupted')
        this.notify('Service interrupted · stop again')
      }else if(step.elapsed>=step.duration){
        if(step.phase==='boarding'){
          const job=this.reserved!
          this.active={job,side:step.side,deadline:tick+job.duration,style:new Style(),nav:new Guidance(job.from,job.to,job.id)}
          this.active.style.previous=c
          this.attempted.add(job.id)
          this.ledger.push({tick,id:job.id,event:'pickup',value:0})
          this.notify(job.name+' → '+destinations[job.to])
        }
        this.service=undefined;this.reserved=undefined
      }else this.service=step
    }else if(!this.recovery.blocked){
      const heavy=c.impacts.some(heavyContact)
      const active=this.active
      if(active){
        for(const event of active.style.update(tick,c,heavy,breaks)){
          this.ledger.push({tick,id:active.job.id,event:event.kind,value:event.points,source:event.source})
          this.notify(event.kind.toUpperCase()+' +'+event.points+' · '+event.factor/10000+'×',1.45)
        }
      }
      const match=active?(inBay(c.p,stops[active.job.to])?active.job:undefined):this.available().find(j=>atPickup(c.p,j.from))
      if(!match||heavy||!stance(c)||a.throttle>.1||Math.hypot(c.v.x,c.v.y,c.v.z)>2){
        this.dwell=0;this.dwelling=''
      }else{
        if(this.dwelling!==match.id){this.dwelling=match.id;this.dwell=0}
        if(++this.dwell>=dwellTicks){
          const obstacles=[...this.t.solids.filter(s=>s.kind==='wall'||s.kind==='prop'&&!this.spent.has(s.id)),...this.actors]
          this.service=planService(c,obstacles,tick+1,match.from,match.name,active?match.to:match.from,active?.side)
          if(!this.service)this.notify('Move closer · rear door blocked')
          else if(active){
            const {pending,base,bonus,tips}=award(match.base,active.deadline-tick,match.duration,active.style.stunts,active.style.property)
            this.ledger.push({tick,id:match.id,event:'delivery',value:pending})
            this.bank+=pending;this.deliveries++;refill=true
            this.notify('Banked '+pending+' · '+base+' fare + '+bonus+' speed + '+tips+' tips',6.5)
            this.active=undefined
          }else{
            this.reserved=match
          }
          this.dwell=0;this.dwelling=''
        }
      }
    }
    this.tick++
    if(this.tick===shiftTicks){
      this.end('cutoff')
      this.recovery=new Recovery()
      this.frozen=this.hud(c.p,'finished')
    }
    this.active?.nav.read(c,waypoint)
    return {hud:this.frozen??this.hud(c.p),refill}
  }
}
