import {neutral,type Actions} from '../contracts'

export type Steering='tilt'|'touch'
export type Control='gas'|'brake'|'boost'|'stick'
export type Attitude={lean:number;pitch:number}
const clamp=(x:number)=>Math.max(-1,Math.min(1,x))
const rad=Math.PI/180
const wrap=(d:number)=>Math.atan2(Math.sin(d*rad),Math.cos(d*rad))/rad

/** Project world up onto screen axes. Unlike using gamma alone this
 * handles landscape in either direction and beta/gamma wrap at 90°. */
export function attitude(beta:number|null,gamma:number|null,rotation:number):Attitude|undefined{
 if(beta==null||gamma==null||!Number.isFinite(beta+gamma+rotation))return
 const x=-Math.cos(beta*rad)*Math.sin(gamma*rad),y=Math.sin(beta*rad),z=Math.cos(beta*rad)*Math.cos(gamma*rad)
 const c=Math.cos(rotation*rad),s=Math.sin(rotation*rad)
 return {lean:Math.asin(clamp(y*s-x*c))/rad,pitch:Math.atan2(x*s+y*c,z)/rad}
}
function axis(deg:number,dead:number,range:number){
 const t=clamp(Math.max(0,Math.abs(deg)-dead)/(range-dead))
 return Math.sign(deg)*t*(.65+.35*t)
}
type Finger={kind:Control;x:number;y:number;dx:number;dy:number;size:number}

/** No browser objects or unadapted device measurements enter the tape. */
export class PhoneDrive{
 mode:Steering='touch'
 sensitivity=1
 private center?:Attitude
 private reading?:Attitude
 private last=-Infinity
 private fingers=new Map<number,Finger>()
 private edge=false
 private wasAir=false
 private inhibit=0
 private steer=0
 private pitch=0
 private assisted=0
 private direction=0
 read(value:Attitude,now:number){this.reading=value;this.last=now}
 valid(now:number){return !!this.reading&&now-this.last<1400}
 calibrate(now:number){
  if(!this.valid(now))return false
  this.clear()
  this.center=this.reading
  this.mode='tilt'
  return true
 }
 forget(){
  this.clear()
  this.center=this.reading=undefined
  this.last=-Infinity
 }
 get lean(){return this.reading?.lean??0}
 get count(){return this.fingers.size}
 get x(){return this.steer}
 get y(){return this.pitch}
 get pedal(){return this.direction}
 down(id:number,kind:Control,x:number,y:number,scale:number){
  if(this.fingers.has(id)||this.has(kind))return false
  this.fingers.set(id,{kind,x,y,dx:0,dy:0,size:Math.max(1,scale)})
  if(kind==='boost')this.edge=true
  return true
 }
 move(id:number,x:number,y:number){
  const p=this.fingers.get(id)
  if(p){p.dx=(x-p.x)/p.size;p.dy=(y-p.y)/p.size}
 }
 up(id:number){this.fingers.delete(id)}
 private get(kind:Control){
  for(const p of this.fingers.values())if(p.kind===kind)return p
 }
 has(kind:Control){return !!this.get(kind)}
 clear(){
  this.fingers.clear()
  this.edge=this.wasAir=false
  this.steer=this.pitch=this.inhibit=this.direction=this.assisted=0
 }
 sample(dt:number,now:number,air:boolean,tipped=false):Actions{
  const a=neutral(),gas=this.get('gas'),lock=this.get('brake')
  const stick=this.get('stick')??lock??this.get('boost')
  const tilt=this.mode==='tilt'
  let x=0,y=0
  if(tilt&&this.center&&this.reading&&this.valid(now)){
   x=axis(this.reading.lean-this.center.lean,2.1,25/this.sensitivity)
   y=axis(wrap(this.reading.pitch-this.center.pitch),4,24/this.sensitivity)
  }else if(!tilt&&stick){
   x=axis(stick.dx,.055,.82/this.sensitivity)
   y=axis(stick.dy,.095,.83/this.sensitivity)
  }
  const lerp=1-Math.exp(-Math.min(.1,dt)*(tilt?18:26))
  this.steer+=(x-this.steer)*lerp
  this.pitch+=(y-this.pitch)*lerp
  if(!x&&Math.abs(this.steer)<.008)this.steer=0
  if(!y&&Math.abs(this.pitch)<.008)this.pitch=0
  if(gas){
   // A small neutral band between throttle and brake, with independent
   // horizontal travel for fine yaw while the wheels are unloaded.
   a.throttle=Math.max(0,Math.min(1,(.37-gas.dy)/.21))
   a.brake=Math.max(0,Math.min(1,(gas.dy-.37)/.28))
  }
  this.direction=a.throttle-a.brake
  if(air){
   if(!this.wasAir)this.inhibit=Math.abs(this.steer)>.17?Math.sign(this.steer):0
   if(Math.abs(x)<.08||Math.sign(x)!==this.inhibit)this.inhibit=0
   a.roll=this.inhibit?0:this.steer
   a.pitch=this.pitch
   a.steer=gas?axis(gas.dx,.13,.74):0
  }else a.steer=this.steer
  this.wasAir=air
  a.handbrake=!!lock
  this.assisted=lock&&tipped?this.assisted+dt:0
  a.recover=this.assisted>.28
  a.kick=this.edge
  this.edge=false
  return a
 }
}
