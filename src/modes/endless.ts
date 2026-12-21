import {HZ,neutral,type POSE,type Actions,type Car,type HUD,type Rules,type Service,type Solid,type Track,type V} from '../contracts'
import {distance,direction,v} from '../world/streets'
import {stage,commitStation,dropStation} from '../world/endless'
import {forward,stance} from './style'
import {Skills,skillAward} from './skills'
import {riders as riderNames} from '../dialogue/roster'
import {heavyContact} from './fare'
import {planService,updateService} from './service'
import {CityLines} from '../urban/rewards'
import {sidewalks,roads,intersection,previewBend} from '../plateau/streets'
import {StreetHits} from '../chaos/contact'
import {streetProps} from '../chaos/layout'
import {inDispatch,LastStreet,canCoast,precise,stopTicks,crossingAt} from './curb'

const origin=v(0,0,0)
export const shiftStart=90*HZ
// One-based fare number. Independent of seed, skipped stages and the speed tip.
export const shiftAward=(fare:number)=>Math.max(20,40-2*Math.max(0,fare-5))
const meterTicks=(s:Stage)=>HZ*(s.theme==='snow'?55:s.theme==='dirt'?50:45)
const delta=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
type Stage=ReturnType<typeof stage>
type Event={tick:number;stage:number;event:string;value:number;source?:string}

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

/** Shift time covers driving and finding the next rider.
 * Door sequences are free. A passenger's declining tip never ends a run. */
export class Endless implements Rules {
  tick=0
  score=0
  deliveries=0
  ledger:Event[]=[]
  private course:Stage
  private track:Track
  private shift=shiftStart
  private prev?:HUD['prev']
  private street:StreetHits
  private fixtures(){
    const s=this.course
    return new StreetHits(s.plateau?sidewalks(s):streetProps(s.index,s.pickup.x,s.theme,this.track.seed??42,this.prev))
  }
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
  private shortcut?:V[]
  private cut=false
  private alleyDistance=0
  private passed=false
  private selected=0
  private lastStreet:LastStreet
  private returned?:number
  private docking=false
  private crossed=new Set<string>()
  private lines=new CityLines()
  private sky?:{tick:number;start:V}
  private skyLock=0
  private laneChange?:ReturnType<typeof crossingAt>
  private factor=0
  private paidDistance=0
  private pickupTip=0
  private precision=0
  private note=''
  private expires=0
  private frozen?:HUD

  constructor(track:Track){
    this.track=track
    this.course=stage((track as Track&{startStage?:number}).startStage??0,track.spawn.p.x,track.theme,track.plateau?track.seed:undefined)
    this.street=this.fixtures()
    this.lastStreet=new LastStreet(track.spawn)
    this.total=this.remaining=0
    // A new shift always begins with a waiting rider walking to the car.
    const s=this.course
    if(inDispatch(track.spawn.p,s.pickup,false)){
      this.service=planService(track.spawn,[],0,this.rider,this.name,s.index,undefined,{curb:s.curb,ground:s.pickup.y})
      this.event('curb')
    }
  }
  private get rider(){
    const offset=((this.track.seed??42)-42)%riderNames.length
    return (this.course.index+offset+riderNames.length)%riderNames.length
  }
  private get name(){return riderNames[this.rider]}
  private event(event:string,value=0,source?:string){
    this.ledger.push({tick:this.tick,stage:this.course.index,event,value,source})
    if(this.ledger.length>256)this.ledger.shift()
  }
  private say(text:string){this.note=text;this.expires=this.tick+2*HZ}
  private begin(){
    this.credit=undefined;this.docking=false;this.precision=0
    this.locked=false
    this.lines=new CityLines();this.sky=undefined;this.skyLock=0;this.crossed.clear();this.paidDistance=this.factor=0;this.laneChange=undefined
    this.paidLanding=false
    this.landingCredit=undefined
    this.remaining=this.total=this.ride?meterTicks(this.course):0
    this.mistakes=0;this.dwell=0;this.lastImpact=-Infinity
    this.service=undefined
  }
  private get route(){return this.course.routes[this.selected]}
  private get drop(){return this.route.destination}
  private get title(){return this.route.title}
  private approach(c:Car){
    if(!this.connector||!this.shortcut)return
    const cut=projection(this.shortcut,c.p),bend=projection(this.connector,c.p)
    const station=this.connector[0].z-c.p.z
    if(station<30||station>173)return
    if(cut.offset+1<bend.offset)this.cut=true
    else if(bend.offset+1<cut.offset)this.cut=false
    // Count supported downhill travel through the narrow part once,
    // independent of which target the display happens to highlight.
    if(this.cut&&stance(c)&&cut.offset<4.4&&station>=54&&station<134&&this.mistakes===0){
      this.alleyDistance+=Math.max(0,-c.v.z/HZ)
      if(!this.passed&&this.alleyDistance>=46&&station>=113){
        this.passed=true
        this.pickupTip+=140
        this.credit={tick:this.tick+1,label:'Alley cut',points:this.pickupTip}
        this.event('alley cut',this.pickupTip)
      }
    }
  }
  private choose(c:Car){
    const p=c.p
    const {routes,pickup}=this.course
    if(this.locked){
      const fly=this.course.features?.find(f=>f.kind==='transfer'&&f.from===this.route.risk)
      if(fly?.launch&&fly.landing){
        const dir=Math.sign(fly.landing.x-fly.launch.x)
        if(c.airborne&&!this.sky&&distance(c.p,fly.launch)<18&&c.v.x*dir>6&&Math.abs(c.p.y-fly.launch.y)<4){
          this.sky={tick:this.tick,start:{...c.p}}
          this.event('sky launch',c.speed,fly.id)
        }
        if(this.sky&&this.tick-this.sky.tick>5*HZ)this.sky=undefined
        if(this.sky&&stance(c)&&!c.airborne){
          const travel=(c.p.x-this.sky.start.x)*dir
          const over=travel>35&&(c.p.x-fly.launch.x)*dir>32
          const age=this.tick-this.sky.tick
          this.sky=undefined
          if(age>30&&travel>9){
            const where=Math.min(dropStation,Math.max(this.paidDistance,pickup.z-p.z))
            this.factor+=(where-this.paidDistance)*this.route.multiplier
            this.paidDistance=where
            this.selected=routes.findIndex(r=>r.risk===(over?fly.to:'fast'))
            this.skyLock=this.tick+HZ*3;this.laneChange=undefined
            this.event('switch',this.route.multiplier,this.route.id)
            if(over&&!this.crossed.has(fly.id)&&this.tick-this.lastImpact>HZ){
              this.crossed.add(fly.id)
              this.ride!.style.stunts+=fly.points
              this.credit={tick:this.tick+1,label:fly.name,points:fly.points}
              this.event('sky transfer',fly.points,fly.id)
            }
            this.say((over?'Over Red':'Lower landing')+' · '+this.title)
          }
        }
      }
      if(this.sky||this.tick<this.skyLock)return
      const turn=this.laneChange=(this.course.plateau?intersection:crossingAt)(this.course,this.route,c)
      if(turn?.switched){
        const where=Math.min(dropStation,Math.max(this.paidDistance,pickup.z-p.z))
        this.factor+=(where-this.paidDistance)*this.route.multiplier
        this.paidDistance=where
        this.selected=turn.to
        this.event('switch',this.route.multiplier,this.route.id)
        this.laneChange=undefined
        if(!this.crossed.has(turn.id)){
          this.crossed.add(turn.id)
          if(this.tick-this.lastImpact>HZ&&c.speed>5){
            this.ride!.style.stunts+=90
            this.credit={tick:this.tick+1,label:'Cross street',points:90}
            this.event('cross street',90,turn.id)
          }
        }
        this.say(this.course.plateau?'Switched to '+this.route.name:'New stop · '+this.title)
      }
      return
    }
    const offsets=routes.map(r=>projection(r.via,p).offset)
    const nearest=offsets.indexOf(Math.min(...offsets))
    const commit=pickup.z-p.z>=commitStation
    if(commit||offsets[nearest]+1.15<offsets[this.selected])this.selected=nearest
    if(commit){
      this.locked=true
      // Only the passenger tip depends on course length. Lock the allowance
      // once, so weaving cannot farm time.
      if(this.course.plateau){
        const extra=Math.round(Math.max(0,this.route.distance-910)/18+(this.route.brief?.pins??0)*4)*HZ
        this.remaining+=extra
        this.total+=extra
      }
      this.event('route',this.route.multiplier,this.route.id)
      this.say((this.course.plateau?this.route.name:this.title)+' · ×'+this.route.multiplier)
    }
  }
  private earnings(style:Skills){
    const rate=(this.factor+(dropStation-this.paidDistance)*this.route.multiplier)/dropStation
    return skillAward(this.course.base,this.remaining,this.total,style.stunts+this.precision,style.property,this.locked?rate:1)
  }
  private navigate(c:Car){
    const {pickup,routes}=this.course,route=this.route
    const goal=this.ride?this.drop:pickup
    const near=distance(c.p,goal)
    const via=this.ride?route.via:(this.cut?this.shortcut:this.connector)??[pickup]
    let i=projection(via,c.p).index
    const bend=this.course.plateau&&this.ride&&this.locked&&route.brief?.pins?previewBend(via,i,c.speed):undefined
    while(i<via.length-1&&distance(via[i],c.p)<Math.max(12,.83*c.speed))i++
    const guide=this.laneChange?.active?this.laneChange.target:near<25?goal:via[i]??goal
    const turn=delta(direction(c.p,guide)-direction(origin,forward(c.q)))
    const routeHint=bend??(near<12?(this.ride?'Stop in the drop-off zone':'Stop in the pickup box'):
      near<Math.max(36,c.speed*c.speed/14+10)?(this.ride?'Brake for drop-off':'Brake for pickup'):
      this.ride&&!this.locked?'Steer to choose your road':
      Math.abs(turn)>2.25?'Turn around when clear':
      Math.abs(turn)>.34?(turn>0?'Bear right':'Bear left'):this.ride?'Follow '+route.name:'Next pickup')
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
      a?(this.locked?'Drive to '+this.title:this.course.plateau?'Choose your road':'Choose your destination'):'Pick up '+this.name
    return {status,tick:this.tick,limit:0,endless:true,shiftTicks:this.shift,
      shiftAward:this.track.sandbox?undefined:shiftAward(this.deliveries+(this.service?.phase==='alighting'?0:1)),prev:this.prev,smashed:this.street.broken,stage:s.index,legTicks:this.remaining,legTotal:this.total,landingCredit:this.landingCredit,
      diversion:a?this.lines.hint:undefined,stageX:s.pickup.x,nextX:this.locked?this.route.nextPickup.x:undefined,locked:this.locked,connector:this.connector,shortcut:this.shortcut,cut:this.cut,
      sandbox:!!this.track.sandbox,theme:s.theme,plateauSeed:s.plateau?s.seed:undefined,crossroad:this.laneChange?.info,roadReturn:this.returned,
      stopHint:this.docking?'Braking to a stop':undefined,
      credit:this.credit,mistakes:this.mistakes,score:this.score,deliveries:this.deliveries,...earnings,
      passenger:a?this.name:undefined,rider:a?this.rider:undefined,riderSide:a?.side,
      fareTicks:rideTicks,fareTotal:a?this.total:0,variety:a?.style.variety,
      progress:a?Math.max(0,1-distance(p,this.drop)/Math.max(1,distance(s.pickup,this.drop))):0,
      dwell:this.dwell/stopTicks,recovery:0,service,message,
      riders:active&&!a&&!service?[{rider:this.rider,bay:s.index,name:this.name,curb:s.curb}]:[],
      targets:!active||service?.phase==='alighting'?[]:[a?{type:'drop',p:this.drop,label:this.title}:
        {type:'pickup',p:s.pickup,label:this.name}],
      ...(c?this.navigate(c):{guide:s.pickup,routeHint:'Stop in the pickup box'})}
  }
  initial(){return this.hud()}
  traffic(_tick:number):Solid[]{return []}
  before(c:Car,a:Actions){
    const coast=this.docking&&a.throttle<=.14
    const hold=!!this.service||coast&&c.speed<.65
    return {hold,braking:coast&&!hold,neutral:hold||!!this.frozen}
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
      this.ride.style.stunts=this.pickupTip
      this.selected=this.course.routes.findIndex(r=>r.risk==='fast')
      this.connector=this.shortcut=undefined;this.cut=this.passed=false;this.alleyDistance=0
      this.begin()
      if(this.pickupTip)this.credit={tick:this.tick+1,label:'Pickup tips',points:this.pickupTip}
      this.pickupTip=0
      this.say(this.name+' · Choose a route')
    }else{
      this.event('exit')
      this.connector=this.route.connector
      this.shortcut=this.route.shortcut
      this.prev={index:this.course.index,x:this.course.pickup.x,id:this.route.id}
      this.course=stage(this.course.index+1,this.route.nextPickup.x,this.track.theme,this.track.plateau?this.track.seed:undefined)
      this.street=this.fixtures()
      this.selected=0
      this.begin()
      this.say('Next pickup · '+this.name)
    }
  }
  advance(c:Car,a:Actions,traffic:Solid[]=[]):{hud:HUD;refill?:boolean;recover?:POSE}{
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
      if(c.speed>2||!stance(c)&&this.tick>12||heavy)return this.end(c,'Service interrupted')
      this.service=updateService(stop,c,this.tick+1,stop.phase==='boarding'?s.pickup.y:this.drop.y)
      if(this.service.elapsed>=stop.duration){this.lastStreet.reset(c);this.completeStop()}
      this.tick++
      return {hud:this.hud(c)}
    }
    // One crash may emit contacts for four wheels and several chassis pieces.
    // A single 1.25 second rearm window counts the episode once.
    if(!this.track.sandbox)this.shift--
    const rescue=this.lastStreet.check(c,s,this.ride?this.route.via:this.connector??[s.pickup],traffic)
    if(!rescue)this.lastStreet.mark(c)
    const serious=!!rescue||damaged||c.roof||c.impacts.some(i=>i.direct&&i.speed>=7&&
      this.track.solids.some(o=>o.id===i.id&&(o.kind==='wall'||o.kind==='traffic')))
    if(serious){
      if(this.tick-this.lastImpact>=Math.ceil(HZ*1.25)){
        this.mistakes++;this.event('incident',this.mistakes)
        if(!this.track.sandbox)this.say('Keep moving · '+Math.ceil(this.shift/HZ)+'s left')
      }
      this.lastImpact=this.tick
    }
    const rider=this.ride
    if(rescue){
      if(this.shift<=0)return this.end(c,'Shift over · banked fares kept')
      rider?.style.update(this.tick,c,neutral(),traffic,true,[])
      this.tick++;this.docking=false;this.dwell=0
      this.returned=this.tick
      this.event('road recovery')
      this.say('Back on the street · Damage kept')
      this.remaining=Math.max(0,this.remaining-1)
      return {hud:this.hud({...c,...rescue}),recover:rescue}
    }
    if(rider){
      this.choose(c)
      if(!this.paidLanding&&c.landing?.tick===this.tick+1&&c.landing.grade==='Clean'&&!serious){
        const gained=Math.min(this.total-this.remaining,Math.round(HZ*1.25))
        this.remaining+=gained
        this.paidLanding=true
        this.landingCredit={tick:c.landing.tick,seconds:gained/HZ}
        this.event('clean landing',gained)
        this.say('Speed tip · +'+(gained/HZ).toFixed(2)+'s')
      }
      const props:string[]=[]
      for(const id of this.spent)if(!prior.has(id)&&c.impacts.some(i=>i.id===id&&i.direct)){
        const prop=this.track.solids.find(o=>o.id===id&&o.kind==='prop')
        if(prop)props.push((prop.family==='sign'?'sign/':'crate/')+id)
      }
      const events=rider.style.update(this.tick,c,a,traffic,heavy,props.sort())
      const awards=this.lines.step(s.plateau?roads(s).filter(f=>f.type==='cut'):s.features??[],this.route.risk,c,this.tick+1,!serious&&this.tick-this.lastImpact>35)
      for(const award of awards){rider.style.stunts+=award.points;events.unshift(award)}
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
    const broken=this.street.step(c)
    if(broken){
      // Bank on delivery. Between riders, carry a small bonus to the next job.
      const points=Math.min(broken,Math.max(0,rider?Math.floor(s.base/4)-rider.style.property:90-this.pickupTip))
      if(rider)rider.style.property+=points
      else this.pickupTip+=points
      this.event('street smash',points)
      if(points)this.credit={tick:this.tick+1,label:'Street smash',points}
    }
    if(!rider)this.approach(c)
    const goal=rider?this.drop:s.pickup
    const inside=(!rider||this.locked)&&inDispatch(c.p,goal,!!rider,this.docking?1.6:0)
    this.docking=inside&&!heavy&&(!c.spinStop||c.spinStop.phase==='stopped')&&canCoast(c,a)
    this.dwell=this.docking&&c.speed<1.4?this.dwell+1:0
    this.precision=this.dwell&&precise(c,goal)?(rider?125:75):0
    let refill=false
    if(this.dwell>=stopTicks){
      const obstacles=this.track.solids.filter(o=>(o.kind==='wall'||o.kind==='prop'&&!this.spent.has(o.id))&&distance(o.p,c.p)<28)
      this.service=planService(c,obstacles,this.tick+1,this.rider,this.name,s.index,rider?.side,{curb:s.curb,ground:rider?this.drop.y:s.pickup.y})
      this.dwell=0;this.docking=false
      if(!this.service)this.say('Move closer · rear door blocked')
      else if(rider){
        if(this.precision&&this.lines.valet){
          rider.style.stunts+=this.lines.valet
          this.event('Valet express',this.lines.valet)
        }
        const {pending}=this.earnings(rider.style)
        if(this.precision){
          const spin=this.credit?.label==='360 stop'&&this.tick-this.credit.tick<HZ*1.5?360:0
          this.credit={tick:this.tick+1,label:spin?'360 stop + precision':this.lines.valet?'Valet express + precision':'Precision stop',points:this.precision+this.lines.valet+spin}
          this.event('precision stop',this.precision)
        }
        if(!this.track.sandbox){
          const added=shiftAward(this.deliveries+1)*HZ
          this.shift+=added
          this.event('shift time',added)
        }
        this.event('delivery',pending)
        this.score+=pending;this.deliveries++;this.ride=undefined;refill=true
      }else{
        this.pickupTip+=this.precision
        if(this.precision)this.event('curb pickup',this.precision)
      }
    }
    if(this.shift<=0)return this.end(c,'Shift over · banked fares kept')
    if(!this.service){
      this.remaining=Math.max(0,this.remaining-1)
    }
    this.tick++
    return {hud:this.hud(c),refill}
  }
}
