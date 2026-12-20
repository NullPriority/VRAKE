import {HZ,type Actions,type Car,type HUD,type Rules,type Service,type Solid,type Track,type V} from '../contracts'
import {distance,direction,v,pickupZone} from '../world/streets'
import {stage,commitStation} from '../world/endless'
import {forward,stance} from './style'
import {Skills,skillAward} from './skills'
import {dwellTicks,heavyContact,inBay,jobs} from './fare'
import {planService,updateService} from './service'

const origin=v(0,0,0)
const maxMistakes=2
const legBudget=(seconds:number,loaded:boolean)=>Math.ceil(seconds*HZ)+maxMistakes*Math.ceil((loaded?3:1.35)*HZ)
const riderNames=jobs.map(j=>j.name)
const delta=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
type Stage=ReturnType<typeof stage>
type Event={tick:number;stage:number;event:string;value:number;source?:string}

function inPickup(p:V,s:Stage){
  const dx=p.x-s.pickup.x,dz=p.z-s.pickup.z
  const u=Math.cos(s.heading),w=Math.sin(s.heading)
  return Math.abs(p.y-s.pickup.y)<.9&&Math.abs(dx*u+dz*w)<=pickupZone.halfWidth&&Math.abs(dx*w-dz*u)<=pickupZone.halfLength
}

function projection(path:V[],p:V){
  let offset=Infinity,index=1
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],x=b.x-a.x,z=b.z-a.z
    const u=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)))
    const lateral=Math.hypot(p.x-a.x-u*x,p.z-a.z-u*z)
    if(lateral<offset){offset=lateral;index=i}
  }
  return {index,offset}
}

/** Pickup and delivery have independent clocks. The world still advances
 * throughout a service transition. Only the driving budgets pause. */
export class Endless implements Rules {
  tick=0
  score=0
  deliveries=0
  ledger:Event[]=[]
  private course:Stage
  private track:Track
  private remaining:number
  private total:number
  private mistakes=0
  private paidLanding=false
  private landingCredit?:{tick:number;seconds:number}
  private lastImpact=-Infinity
  private priorDamage=0
  private dwell=0
  private spent=new Set<string>()
  private service?:Service
  private ride?:{side:-1|1;style:Skills}
  private credit?:HUD['credit']
  private locked=false
  private connector?:V[]
  private selected=0
  private note=''
  private expires=0
  private frozen?:HUD

  constructor(track:Track){
    this.track=track
    this.course=stage((track as Track&{startStage?:number}).startStage??0,track.spawn.p.x)
    this.total=this.remaining=legBudget(this.course.nextSeconds,false)
  }
  private get rider(){return this.course.index%riderNames.length}
  private get name(){return riderNames[this.rider]}
  private event(event:string,value=0,source?:string){
    this.ledger.push({tick:this.tick,stage:this.course.index,event,value,source})
    if(this.ledger.length>256)this.ledger.shift()
  }
  private say(text:string){this.note=text;this.expires=this.tick+2*HZ}
  private begin(seconds:number){
    this.credit=undefined
    this.locked=false
    this.paidLanding=false
    this.landingCredit=undefined
    this.remaining=this.total=legBudget(seconds,!!this.ride)
    this.mistakes=0;this.dwell=0;this.lastImpact=-Infinity
    this.service=undefined
  }
  private get route(){return this.course.routes[this.selected]}
  private get drop(){return this.route.destination}
  private get title(){return this.route.title}
  private choose(p:V){
    if(this.locked)return
    const {routes,pickup}=this.course
    const offsets=routes.map(r=>projection(r.via,p).offset)
    const nearest=offsets.indexOf(Math.min(...offsets))
    const commit=pickup.z-p.z>=commitStation
    if(commit||offsets[nearest]+1.15<offsets[this.selected])this.selected=nearest
    if(commit){
      this.locked=true
      this.event('route',this.route.multiplier,this.route.id)
      this.say(this.title+' · ×'+this.route.multiplier)
    }
  }
  private earnings(style:Skills){
    return skillAward(this.course.base,this.remaining,this.total,style.stunts,style.property,this.locked?this.route.multiplier:1)
  }
  private navigate(c:Car){
    const {pickup,routes}=this.course,route=this.route
    const goal=this.ride?this.drop:pickup
    const near=distance(c.p,goal)
    const via=this.ride?route.via:this.connector??[pickup]
    let i=projection(via,c.p).index
    while(i<via.length-1&&distance(via[i],c.p)<Math.max(12,.83*c.speed))i++
    const guide=near<25?goal:via[i]??goal
    const turn=delta(direction(c.p,guide)-direction(origin,forward(c.q)))
    const routeHint=near<12?(this.ride?'Stop in the drop-off zone':'Stop in the pickup box'):
      near<Math.max(36,c.speed*c.speed/14+10)?(this.ride?'Brake for drop-off':'Brake for pickup'):
      this.ride&&!this.locked?'Steer to choose your road':
      Math.abs(turn)>2.25?'Turn around when clear':
      Math.abs(turn)>.34?(turn>0?'Bear right':'Bear left'):this.ride?'Follow '+route.name:'Next pickup'
    return this.ride?{guide,routeHint,choice:route.id,routes}:{guide,routeHint}
  }
  private hud(c?:Car,status:HUD['status']='driving'):HUD{
    const s=this.course,a=this.ride,active=status==='driving'
    const p=c?.p??this.track.spawn.p
    const service=this.service
    const earnings=a?this.earnings(a.style):{pending:0}
    const rideTicks=a?this.remaining:0
    const message=!active?this.note:service?.phase==='boarding'?this.name+' is boarding':
      service?.phase==='alighting'?'Delivered · '+this.title:
      this.dwell?'Hold still':this.tick<this.expires?this.note:
      a?(this.locked?'Drive to '+this.title:'Choose your destination'):'Pick up '+this.name
    return {status,tick:this.tick,limit:0,endless:true,stage:s.index,legTicks:this.remaining,legTotal:this.total,landingCredit:this.landingCredit,
      stageX:s.pickup.x,nextX:this.locked?this.route.nextPickup?.x:undefined,locked:this.locked,connector:this.connector,
      credit:this.credit,mistakes:this.mistakes,score:this.score,deliveries:this.deliveries,...earnings,
      passenger:a?this.name:undefined,rider:a?this.rider:undefined,riderSide:a?.side,
      fareTicks:rideTicks,fareTotal:a?this.total:0,variety:a?.style.variety,
      progress:a?Math.max(0,1-distance(p,this.drop)/Math.max(1,distance(s.pickup,this.drop))):0,
      dwell:this.dwell/dwellTicks,recovery:0,service,message,
      riders:active&&!a&&!service?[{rider:this.rider,bay:s.index,name:this.name,curb:s.curb}]:[],
      targets:!active||service?.phase==='alighting'?[]:[a?{type:'drop',p:this.drop,label:this.title}:
        {type:'pickup',p:s.pickup,label:this.name}],
      ...(c?this.navigate(c):{guide:s.pickup,routeHint:'Stop in the pickup box'})}
  }
  initial(){return this.hud()}
  traffic(_tick:number):Solid[]{return []}
  before(_c:Car,a:Actions){
    const hold=!!this.service||this.dwell>0&&a.throttle<=.1
    return {hold,neutral:hold||!!this.frozen}
  }
  private end(c:Car,reason:string){
    this.event(c.wreck?'wreck':'expired')
    this.ride=undefined;this.service=undefined;this.remaining=0;this.dwell=0
    this.note=reason;this.tick++
    this.frozen=this.hud(c,c.wreck?'wrecked':'timeout')
    return {hud:this.frozen}
  }
  private completeStop(){
    const hold=this.service!
    if(hold.phase==='boarding'){
      this.event('pickup')
      this.ride={side:hold.side,style:new Skills()}
      this.selected=this.course.routes.findIndex(r=>r.risk==='fast')
      this.connector=undefined
      this.begin(this.course.rideSeconds)
      this.say(this.name+' · Choose a route')
    }else{
      this.event('exit')
      const allowance=this.course.nextSeconds
      this.connector=this.route.connector
      this.course=stage(this.course.index+1,this.route.nextPickup.x)
      this.selected=0
      this.begin(allowance)
      this.say('Next pickup · '+this.name)
    }
  }
  advance(c:Car,a:Actions,traffic:Solid[]=[]):{hud:HUD;refill?:boolean}{
    if(this.frozen)return {hud:this.frozen}
    if(c.wreck)return this.end(c,'Wrecked · banked fares kept')
    const prior=this.spent
    this.spent=new Set(c.broken)
    const damaged=c.severity-this.priorDamage>.12
    this.priorDamage=c.severity
    const heavy=c.impacts.some(i=>!i.breakaway&&heavyContact(i))
    const s=this.course
    if(this.service){
      const stop=this.service
      if(c.speed>2||!stance(c)||heavy)return this.end(c,'Service interrupted')
      this.service=updateService(stop,c,this.tick+1,stop.phase==='boarding'?s.pickup.y:this.drop.y)
      if(this.service.elapsed>=stop.duration)this.completeStop()
      this.tick++
      return {hud:this.hud(c)}
    }
    // One crash may emit contacts for four wheels and several chassis pieces.
    // A single 1.25 second rearm window counts the episode once.
    const serious=damaged||c.roof||c.impacts.some(i=>i.direct&&i.speed>=7&&
      this.track.solids.some(o=>o.id===i.id&&(o.kind==='wall'||o.kind==='traffic')))
    if(serious){
      if(this.tick-this.lastImpact>=Math.ceil(HZ*1.25)){
        this.mistakes++;this.event('incident',this.mistakes)
        if(this.mistakes>maxMistakes)return this.end(c,'Third crash · time up')
        this.say(this.mistakes===2?'No more mistakes':'One mistake remaining')
      }
      this.lastImpact=this.tick
    }
    const rider=this.ride
    if(rider){
      this.choose(c.p)
      if(!this.paidLanding&&c.landing?.tick===this.tick+1&&c.landing.grade==='Clean'&&!serious){
        const gained=Math.min(this.total-this.remaining,Math.round(HZ*1.25))
        this.remaining+=gained
        this.paidLanding=true
        this.landingCredit={tick:c.landing.tick,seconds:gained/HZ}
        this.event('clean landing',gained)
        this.say('Clean landing · +'+(gained/HZ).toFixed(2)+'s')
      }
      const props:string[]=[]
      for(const id of this.spent)if(!prior.has(id)&&c.impacts.some(i=>i.id===id&&i.direct)){
        const prop=this.track.solids.find(o=>o.id===id&&o.kind==='prop')
        if(prop)props.push((prop.family==='sign'?'sign/':'crate/')+id)
      }
      const events=rider.style.update(this.tick,c,a,traffic,heavy,props.sort())
      if(events.length){
        for(const event of events)this.event(event.label,event.points)
        const points=events.reduce((n,x)=>n+x.points,0)
        // Put the actual trick first, even when accumulated air time is
        // worth more. Keep the combined popup short on narrow screens.
        const names=events.filter(x=>events.length<3||x.label!=='Airtime').map(x=>x.label)
        const label=names.length<=2?names.join(' + '):names.slice(0,2).join(' + ')+' combo'
        this.credit={tick:this.tick+1,points,label}
      }
    }
    const inside=rider?this.locked&&inBay(c.p,this.drop):inPickup(c.p,s)
    this.dwell=inside&&!heavy&&stance(c)&&c.speed<=2&&a.throttle<=.1?this.dwell+1:0
    let refill=false
    if(this.dwell>=dwellTicks){
      const obstacles=this.track.solids.filter(o=>(o.kind==='wall'||o.kind==='prop'&&!this.spent.has(o.id))&&distance(o.p,c.p)<28)
      this.service=planService(c,obstacles,this.tick+1,this.rider,this.name,s.index,rider?.side,{curb:s.curb,ground:rider?this.drop.y:s.pickup.y})
      this.dwell=0
      if(!this.service)this.say('Move closer · rear door blocked')
      else if(rider){
        const {pending}=this.earnings(rider.style)
        this.event('delivery',pending)
        this.score+=pending;this.deliveries++;this.ride=undefined;refill=true
      }
    }
    if(!this.service&&--this.remaining<=0)return this.end(c,rider?'Fare expired':'Pickup missed')
    this.tick++
    return {hud:this.hud(c),refill}
  }
}
