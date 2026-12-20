import {HZ,type Snapshot} from '../contracts'

type Word='3'|'2'|'1'|'GO'
type Cue='impact'|'smash'|'landing'|'boost'|'drift'|'near miss'|'slip'|'gravel'|'snow'|'grass'|'countdown'|'go'
type Pulse={cue:Cue;duration:number;strongMagnitude:number;weakMagnitude:number}
const unit=(x:number)=>Math.min(1,Math.max(0,x))

/** Output only. The input owner supplies an armed controller, never a
 * replay, and calls reset on focus, pad or run changes. Nothing here
 * polls devices or feeds state back into the simulation. */
export class Haptics{
 private on=true
 private motor?:GamepadHapticActuator
 private slot=-1
 private generation=0
 private blocked=false
 private attempted=0
 private rejected=0
 private last?:Pulse
 private word?:Word
 private tick=-1
 private quiet=0
 private impactAfter=0
 private textureAfter=0
 private broken=0
 private brushAfter=0
 private missAfter=0
 private credit=-1
 private landed=-1
 private boost?:string
 private sliding=false
 private fall=0

 get enabled(){return this.on}
 set enabled(value:boolean){
  if(!value&&this.on)this.reset()
  this.on=value
 }
 info(){
  return {enabled:this.on,supported:!!this.motor,blocked:this.blocked,attempted:this.attempted,
   rejected:this.rejected,last:this.last?{...this.last}:null}
 }
 reset(){
  const motor=this.motor
  this.generation++
  this.motor=undefined
  this.slot=-1
  this.word=undefined
  this.blocked=this.sliding=false
  this.tick=this.credit=this.landed=-1
  this.broken=this.brushAfter=this.quiet=this.impactAfter=this.textureAfter=this.missAfter=this.fall=0
  this.boost=undefined
  if(motor){
   try{Promise.resolve(motor.reset?.()).catch(()=>{})}catch{/* disconnected */}
  }
 }
 private select(pad:Gamepad|null){
  if(!this.on||!pad?.connected){
   if(this.slot!==-1)this.reset()
   return false
  }
  if(this.slot!==pad.index){
   if(this.slot!==-1)this.reset()
   this.slot=pad.index
   try{
    const motor=pad.vibrationActuator as GamepadHapticActuator & {effects?:readonly string[]}
    if(typeof motor?.playEffect==='function'&&(!motor.effects?.length||motor.effects.includes('dual-rumble')))this.motor=motor
   }catch{/* unsupported platform */}
  }
  return !!this.motor&&!this.blocked
 }
 private pulse(cue:Cue,ms:number,strong:number,weak:number){
  const duration=Math.round(ms),strongMagnitude=unit(strong),weakMagnitude=unit(weak)
  if(!Number.isFinite(duration+strongMagnitude+weakMagnitude))return
  const generation=this.generation
  const fail=()=>{
   // A late failure from a disconnected pad cannot disable its replacement.
   if(generation===this.generation){this.blocked=true;this.rejected++}
  }
  this.last={cue,duration,strongMagnitude,weakMagnitude}
  this.attempted++
  this.quiet=this.tick+Math.ceil((duration+62)*HZ/1000)
  try{
   const result=this.motor!.playEffect('dual-rumble',{duration,strongMagnitude,weakMagnitude,startDelay:0})
   void Promise.resolve(result).catch(fail)
  }catch{fail()}
 }
 countdown(pad:Gamepad|null,word:Word){
  if(!this.select(pad)||word===this.word)return
  this.word=word
  if(word==='GO')this.pulse('go',137,.49,.64)
  else this.pulse('countdown',39,.045,.16+(3-Number(word))*.055)
 }
 update(pad:Gamepad|null,{car,hud}:Snapshot){
  const t=hud.tick
  if(t<this.tick)this.reset()
  if(!this.select(pad)||t===this.tick)return
  this.tick=t
  this.word=undefined
  const smashed=(hud.smashed?.length??0)>this.broken
  this.broken=hud.smashed?.length??0
  const kind=car.flowBoost?.kind
  const onset=kind!==this.boost
  this.boost=kind
  const drift=!!car.drift?.active,slide=drift&&!this.sliding
  this.sliding=drift
  const landing=car.landing
  const touch=landing&&landing.tick!==this.landed&&Math.abs(t-landing.tick)<=8
  if(landing)this.landed=landing.tick
  const credit=hud.credit
  const miss=credit?.label==='Near miss'&&credit.tick!==this.credit&&Math.abs(t-credit.tick)<=8
  if(credit)this.credit=credit.tick
  if(car.airborne)this.fall=Math.max(this.fall,-car.v.y)

  // Select one significant contact per frame. Motor channels are low
  // and high frequency, so a nose strike gets more sharpness, while
  // a hit from behind or across the side carries more low end.
  if(t>=this.impactAfter){
   let hit:typeof car.impacts[number]|undefined
   for(const h of car.impacts)if(h.direct&&h.speed>2.4&&(!hit||h.speed>hit.speed))hit=h
   if(hit){
    const {x,y,z,w}=car.q,p=hit.point
    const nose=-(2*(x*z+w*y)*(p.x-car.p.x)+2*(y*z-w*x)*(p.y-car.p.y)+(1-2*(x*x+y*y))*(p.z-car.p.z))
    const front=unit(.5+nose*.26)
    const energy=unit((hit.speed-2)/17)**.7
    this.pulse('impact',54+119*energy,.13+energy*(.85-.26*front),.09+energy*(.42+.39*front))
    this.impactAfter=t+Math.round(HZ*.22)
    this.fall=0
    return
   }
  }
  if(touch){
   const weight=unit(this.fall/17+landing.angle/100)
   this.fall=0
   if(t>=this.impactAfter)this.pulse('landing',68+weight*75,.21+.53*weight,landing.grade==='Clean'?.13:.37)
   return
  }
  if(!car.airborne)this.fall*=.96
  if(hud.status!=='driving'||hud.service||t<this.impactAfter)return
  if(onset&&kind==='boost')return this.pulse('boost',113,.41,.29)
  if(miss&&t>=this.missAfter){
   this.missAfter=t+HZ
   return this.pulse('near miss',48,.035,.32)
  }
  if(t<this.quiet)return
  if(smashed&&t>=this.brushAfter){
   this.brushAfter=t+Math.round(HZ*.18)
   return this.pulse('smash',40,.07,.23)
  }
  if(slide)return this.pulse('drift',54,.08,.24)
  if(t<this.textureAfter||car.airborne||car.speed<7)return
  let slip=0,loose=0
  let surface:Cue='gravel'
  for(const wheel of car.wheels){
   if(!wheel.contact)continue
   slip=Math.max(slip,Math.abs(wheel.lateralSlip??0))
   if(wheel.surface==='grass'||wheel.surface==='dirt'||wheel.surface==='snow'||wheel.surface==='gravel'){
    loose++
    surface=wheel.surface==='dirt'?'gravel':wheel.surface
   }
  }
  if(slip<4&&loose<2)return
  const speed=unit((car.speed-7)/34)
  this.textureAfter=t+Math.round(HZ*(.48-.21*speed))
  if(slip>=4)this.pulse('slip',34,.035,.08+.12*unit(slip/14))
  else this.pulse(surface,28+speed*14,.035+.065*speed,surface==='snow'?.055:.09+.07*speed)
 }
}
