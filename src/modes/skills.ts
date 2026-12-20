import {HZ,type Actions,type Car,type Solid,type V} from '../contracts'
import {clamp,dot,invert,mul,rotate,sub,unit,vec} from '../sim/math'
import {distance} from '../world/streets'
import {flushAngle} from '../sim/flight'
import {profile} from '../sim/profile'
import {forward,rotation,stance} from './style'

const fraction=(x:number)=>Math.max(0,Math.min(1,x))
const speed=(c:Car)=>Math.hypot(c.v.x,c.v.z)
const pitch=(c:Car)=>Math.asin(clamp(forward(c.q).y,1))
const slip=(c:Car)=>{
 const local=rotate(invert(c.q),c.v)
 return Math.atan2(local.x,-local.z)*180/Math.PI
}

/** The displayed base includes route risk. The bonus falls linearly with
 * time, and each skill adds its actual credited points to pending tips. */
export function skillAward(base:number,remaining:number,total:number,stunts:number,property:number,multiplier:number){
 const fare=Math.floor(base*multiplier)
 const bonus=Math.floor(2*fare*fraction(remaining/Math.max(1,total)))
 const tips=stunts+Math.min(Math.floor(base/4),property)
 return {base:fare,bonus,tips,pending:fare+bonus+tips}
}

type Credit={label:string;points:number}
type Slide={start:V;entry:number;sign:number;ticks:number;last:number;metres:number;quality:number;timed:boolean;settled:number}
type Jump={start:V;sideways:boolean;ticks:number;roll:number;flip:number;spin:number;incline:number;touch?:number;settled:number;verify?:boolean}
type Pass={gap:number;closing:number;start:V}
type Cut={start:V;entry:number;boosted:boolean;metres:number;settled:number}

/** One instance lives from boarding to drop-off. Positions for repeat
 * suppression come from the maneuver itself, independent of the district. */
export class Skills {
 stunts=0
 property=0
 private recent=new Map<string,number>()
 get variety(){return this.recent.size}
 private paid=new Set<string>()
 private sites=new Map<string,V[]>()
 private previous?:Car
 private grounded?:{car:Car;tick:number}
 private slide?:Slide
 private jump?:Jump
 private passes=new Map<string,Pass>()
 private cut?:Cut
 private lock=-Infinity
 private held=false
 private pressed=-Infinity
 private boosted=-Infinity
 private now=-1
 private credits:Credit[]=[]

 private pay(label:string,points:number,kind=label){
  points=Math.floor(points)
  if(points<=0)return
  if(kind==='Property')this.property+=points
  else this.stunts+=points
  this.recent.set(kind,this.now)
  this.credits.push({label,points})
 }
 private fresh(kind:string,p:V){
  const prior=this.sites.get(kind)??[]
  if(prior.some(q=>distance(p,q)<25))return false
  prior.push(p)
  this.sites.set(kind,prior)
  return true
 }

 private drift(c:Car,a:Actions,previous:Car){
  const signed=slip(c),angle=Math.abs(signed),v=speed(c)
  if(a.handbrake&&!this.held)this.lock=this.now
  const release=!a.handbrake&&this.held
  this.held=a.handbrake
  if(!stance(c)||c.reverse||angle>58||v<8){this.slide=undefined;return}
  if(angle>=13){
   if(!this.slide||this.slide.sign!==Math.sign(signed)){
    this.slide={start:previous.p,entry:v,sign:Math.sign(signed),ticks:0,last:this.now,metres:0,quality:0,timed:false,settled:0}
   }
   const d=this.slide
   d.last=this.now
   d.settled=0
   d.ticks++
   d.metres+=distance(previous.p,c.p)
   d.quality+=fraction(1-Math.abs(angle-30)/24)
   const hold=this.now-this.lock
   if(release&&hold>=.06*HZ&&hold<=.65*HZ&&angle<=46&&d.ticks<.85*HZ)d.timed=true
   return
  }
  const d=this.slide
  if(!d)return
  if(this.now-d.last>HZ*.4){this.slide=undefined;return}
  if(angle>9||a.handbrake){d.settled=0;return}
  if(++d.settled<.1*HZ)return
  this.slide=undefined
  const retention=fraction(v/d.entry),precision=d.quality/d.ticks
  if(d.ticks<.35*HZ||retention<.65||distance(d.start,c.p)<Math.max(5,d.metres*.65)||!this.fresh('Drift',d.start))return
  const raw=Math.min(35,d.metres)*(9+9*precision)*retention*(.75+.5*fraction(v/25))
  const timed=d.timed&&retention>=.78
  this.pay(timed?'Handbrake drift':precision>.75?'Precision drift':'Drift',raw+(timed?90:0),'Drift')
 }

 private flight(c:Car,previous:Car){
  const launch=this.grounded
  if(c.airborne&&!previous.airborne&&!this.jump&&launch&&this.now-launch.tick<=15&&speed(launch.car)>=8){
   const angle=Math.abs(slip(launch.car))
   this.jump={start:launch.car.p,sideways:angle>=22&&angle<110,ticks:0,roll:0,flip:0,spin:0,incline:pitch(previous),settled:0}
   this.grounded=undefined
  }
  const j=this.jump
  if(!j)return
  if(c.airborne){
   // A short rebound can interrupt the tire loads while the suspension
   // settles. It contributes neither more airtime nor a second rotation.
   if(j.touch!==undefined){
    j.settled=0
    if(this.now-j.touch>HZ/2)this.jump=undefined
    return
   }
   const r=rotation(previous.q,c.q)
   j.ticks++
   j.spin+=r.spin
   j.roll+=r.roll
   // Signed pitch in the previous body frame, with the shortest arc
   // retained even when the solver changes quaternion hemisphere.
   const q=mul(invert(previous.q),c.q),n=Math.hypot(q.x,q.y,q.z)
   if(n>0)j.flip+=2*Math.atan2(n,Math.abs(q.w))*q.x*(q.w<0?-1:1)/n
   return
  }
  if(j.touch===undefined){
   if(distance(j.start,c.p)<6){this.jump=undefined;return}
   j.touch=this.now
   j.incline=pitch(previous)-j.incline
  }
  const grade=c.landing&&c.landing.tick>=j.touch?c.landing:undefined
  if(j.ticks<.3*HZ||c.hull||grade?.grade==='Hard'||this.now-j.touch>HZ/2){this.jump=undefined;return}
  j.settled=stance(c)&&c.wheels.filter(w=>w.contact&&!w.failed).length>=3?j.settled+1:0
  // Flight already requires six stable ticks and measures alignment on
  // the actual receiving plane. Preserve that grade through the rebound.
  if(j.settled<(grade?.grade==='Clean'?6:.15*HZ))return
  this.jump=undefined
  if((j.verify&&grade?.grade!=='Clean')||speed(c)<6||!this.fresh('Jump',j.start))return
  this.pay('Airtime',120*Math.min(4,j.ticks/HZ))
  if(j.sideways)this.pay('Sideways launch',135)
  // A full backflip from an uphill lip to a downhill receiver can take
  // less than 360° of pitch. Only correct for measured endpoint slopes
  // on a clean landing, after at least seven eighths of an actual turn.
  const flip=grade?.grade==='Clean'&&Math.abs(j.flip)>=1.75*Math.PI?j.flip-clamp(j.incline,Math.PI/6):j.flip
  for(const [label,radians,points] of [['Roll',j.roll,320],['Flip',flip,360],['Spin',j.spin,240]] as const){
   const turns=Math.min(3,Math.floor(Math.abs(radians)/(2*Math.PI)+.06))
   if(turns)this.pay(turns>1?turns+'× '+label:label,points*turns,label)
  }
  if(grade?.grade==='Clean'&&Math.abs(slip(c))<14){
   const flush=c.plateau?flushAngle(grade.angle):grade.angle<=4
   this.pay(flush?'Flush landing':'Clean landing',flush?180:100,'Landing')
  }
 }

 private nearMiss(c:Car,traffic:Solid[]){
  if(!stance(c)||speed(c)<11||c.reverse||c.impacts.some(i=>i.direct&&!i.part?.startsWith('wheel'))){
   this.passes.clear()
   return
  }
  const along=unit(vec(c.v.x,0,c.v.z)),across=vec(-along.z,0,along.x)
  const halfWidth=(axis:V,w:number,l:number)=>Math.abs(dot(axis,across))*l+Math.abs(dot(axis,along))*w
  const width=halfWidth(forward(c.q),.91,2.25)
  for(const other of traffic){
   const id=other.id,velocity=other.velocity
   if(this.paid.has(id))continue
   const p=sub(other.p,c.p),ahead=dot(along,p)
   if(!velocity||Math.hypot(velocity.x,velocity.z)<2||Math.abs(p.y)>2.5||Math.abs(ahead)>24){
    this.passes.delete(id)
    continue
   }
   const closing=dot(sub(c.v,velocity),along)
   if(closing<4){this.passes.delete(id);continue}
   if(ahead>5&&!this.passes.has(id))this.passes.set(id,{start:c.p,gap:Infinity,closing:0})
   const pass=this.passes.get(id)
   if(!pass)continue
   if(Math.abs(ahead)<2+other.size.z/2){
    const gap=Math.abs(dot(p,across))-width-halfWidth(forward(other.q),other.size.x/2,other.size.z/2)
    if(gap<=0){this.passes.delete(id);continue}
    if(Math.abs(ahead)<1){
     pass.gap=Math.min(pass.gap,gap)
     pass.closing=Math.max(pass.closing,closing)
    }
   }
   if(ahead<-(3+other.size.z/2)){
    this.passes.delete(id)
    if(pass.gap>1.35||distance(pass.start,c.p)<3)continue
    this.paid.add(id)
    this.pay('Near miss',65+100*(1-pass.gap/1.35)+2*Math.min(pass.closing,50))
   }
  }
 }

 private grass(c:Car,a:Actions,previous:Car){
  if(a.kick)this.pressed=this.now
  if(c.flowBoost?.kind==='boost'&&previous.flowBoost?.kind!=='boost'&&c.flowBoost.strength>0&&this.now-this.pressed<=.15*HZ){
   this.boosted=this.now
  }
  const grass=(car:Car)=>car.wheels.filter(w=>w.contact&&!w.failed&&w.surface==='grass').length>=2
  if(!stance(c)||speed(c)<10||c.reverse){this.cut=undefined;return}
  if(grass(c)){
   if(!grass(previous)&&stance(previous)&&!this.cut){
    this.cut={start:c.p,entry:speed(c),boosted:this.now-this.boosted<=.5*HZ,metres:0,settled:0}
   }
   if(this.cut){
    this.cut.settled=0
    this.cut.metres=distance(this.cut.start,c.p)
    if(this.now===this.boosted&&this.cut.metres<4)this.cut.boosted=true
   }
  }else if(this.cut&&++this.cut.settled>=.1*HZ){
   const cut=this.cut
   this.cut=undefined
   const metres=cut.metres
   if(cut.boosted&&metres>=5&&speed(c)>=cut.entry*.75&&this.fresh('Grass',cut.start)){
    this.pay('Boost cut',85+4*Math.min(25,metres))
   }
  }
 }

 update(tick:number,c:Car,a:Actions,traffic:Solid[],heavy:boolean,broken:string[]):Credit[]{
  if(tick<=this.now)return []
  this.now=tick
  this.credits=[]
  for(const [kind,last] of this.recent)if(tick-last>=4*HZ)this.recent.delete(kind)
  const previous=this.previous
  this.previous=c
  for(const impact of c.impacts)if(impact.direct){
   this.passes.delete(impact.id)
   if(traffic.some(other=>other.id===impact.id))this.paid.add(impact.id)
  }
  // A wheel can touch down above the generic impact threshold. Only
  // the solver's aligned Clean landing can validate such a flight.
  const touchdown=this.jump&&!c.airborne&&c.impacts.length>0&&c.impacts.every(hit=>
   hit.part?.startsWith('wheel')&&hit.speed<=(c.plateau?profile.precision.flushImpact:14)&&!traffic.some(actor=>actor.id===hit.id))
  if(heavy&&touchdown&&this.jump)this.jump.verify=true
  if((heavy&&!touchdown)||c.wreck||c.roof||c.recovery||c.rebound?.tick===tick+1){
   this.slide=this.jump=this.cut=this.grounded=undefined
   this.passes.clear()
   this.recent.clear()
   this.held=false
   this.pressed=this.boosted=-Infinity
   return []
  }
  // Only the solver can certify a grounded, aligned full spin and catch.
  // Count the stop once per passenger, irrespective of where it happened.
  const stop=c.spinStop
  if(stop?.phase==='stopped'&&stop.tick===tick+1&&stance(c)&&Math.abs(stop.degrees-360)<9&&
    stop.entry>=18&&speed(c)<.65&&!this.paid.has('360 stop')){
   this.paid.add('360 stop')
   this.pay('360 stop',360)
  }
  if(previous){
   this.flight(c,previous)
   this.drift(c,a,previous)
   this.grass(c,a,previous)
  }
  // The rear tires leave a diagonal lip on different ticks. Keep the
  // last road-supported heading until the airborne classifier catches up.
  if(!c.airborne&&!c.hull&&c.wheels.some(w=>w.contact&&!w.failed))this.grounded={car:c,tick}
  this.nearMiss(c,traffic)
  for(const id of broken)if(!this.paid.has(id)){
   this.paid.add(id)
   this.pay('Property',id.startsWith('sign')?45:35)
  }
  return this.credits
 }
}
