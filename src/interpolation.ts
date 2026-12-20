import {Quaternion} from 'three/webgpu'
import {HZ,type Car,type POSE,type Snapshot,type V} from './contracts'

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function vec(a:V,b:V,t:number):V{return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)}}
const from=new Quaternion(),to=new Quaternion()
function pose(a:POSE,b:POSE,t:number):POSE{
 const {x,y,z,w}=from.copy(a.q).slerp(to.copy(b.q),t)
 return {p:vec(a.p,b.p,t),q:{x,y,z,w}}
}
function car(a:Car,b:Car,t:number):Car{
 const wheel=(i:number)=>{
  const w=a.wheels[i],v=b.wheels[i]
  if(w.failed!==v.failed)return w
  const ds=v.spin-w.spin
  return {...w,center:vec(w.center,v.center,t),steer:mix(w.steer,v.steer,t),
   spin:w.spin+Math.atan2(Math.sin(ds),Math.cos(ds))*t,load:mix(w.load,v.load,t)}
 }
 return {...a,...pose(a,b,t),speed:mix(a.speed,b.speed,t),v:vec(a.v,b.v,t),omega:vec(a.omega,b.omega,t),
  wheels:[wheel(0),wheel(1),wheel(2),wheel(3)],
  detached:a.detached?.map((d,i)=>b.detached?.[i]?.epoch===d.epoch?{...d,...pose(d,b.detached[i],t)}:d)
 }
}
/** Display samples are buffered by a small fraction of a second. The two
 * bounding ticks are both solved. No extrapolation or feedback to inputs. */
export class Motion {
 private queue:Snapshot[]=[]
 private cursor=0
 private last=0
 private lag=3.25
 freezes=0
 samples=0
 reset(frame:Snapshot,clean=false){
  this.queue=[frame]
  this.cursor=this.last=frame.hud.tick
  this.lag=3.25
  if(clean)this.freezes=this.samples=0
 }
 push(frame:Snapshot){
  const prev=this.queue.at(-1)
  if(!prev||frame.hud.tick<=prev.hud.tick||
     Math.hypot(frame.car.p.x-prev.car.p.x,frame.car.p.y-prev.car.p.y,frame.car.p.z-prev.car.p.z)>2.5){
   // Local recovery and a new attempt are discontinuities.
   this.reset(frame)
   return
  }
  this.queue.push(frame)
  if(this.queue.length>32)this.queue.shift()
 }
 sample(dt:number,latest:Snapshot):Snapshot{
  if(this.queue.length<2||!dt)return latest
  const end=latest.hud.tick
  const goal=Math.min(6,Math.max(2.3,dt*HZ+1.25))
  this.lag+=Math.min(.04,Math.max(-.03,goal-this.lag))
  const error=end-this.cursor-this.lag
  // A tiny playback-rate correction absorbs Worker jitter without snapping.
  const stride=dt*HZ*(1+Math.max(-.1,Math.min(.12,.069*error)))
  const upper=Math.min(end,this.cursor+stride)
  const next=Math.max(this.queue[0].hud.tick,upper,end-8)
  if(next===this.cursor)this.freezes++
  this.samples++
  this.cursor=next
  const impacts=this.queue.flatMap(s=>s.hud.tick>this.last&&s.hud.tick<=next?s.car.impacts:[])
  while(this.queue.length>2&&this.queue[1].hud.tick<=next)this.queue.shift()
  const [a,b]=this.queue
  const t=Math.max(0,Math.min(1,(next-a.hud.tick)/(b.hud.tick-a.hud.tick)))
  this.last=next
  if(t===1)return {...b,car:{...b.car,impacts}}
  const smoothed=car(a.car,b.car,t)
  smoothed.impacts=impacts
  // Pose the actor, door and camera on the same fractional tick as the car.
  // Never interpolate across a service boundary or modify the solved HUD.
  const start=a.hud.service,endService=b.hud.service
  const hud=start&&endService&&start.start===endService.start&&start.phase===endService.phase
   ?{...a.hud,service:{...start,elapsed:mix(start.elapsed,endService.elapsed,t)}}
   :a.hud
  return {...a,hud,car:smoothed,traffic:a.traffic.map((actor,i)=>b.traffic[i]?.id===actor.id?{...actor,...pose(actor,b.traffic[i],t)}:actor)}
 }
 get time(){return this.cursor}
}
