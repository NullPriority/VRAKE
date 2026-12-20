import * as T from 'three/webgpu'
import type {Car,Track} from '../contracts'
import type {Settings} from '../dev/graphics/settings'
const vec=()=>new T.Vector3()
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const {clamp,smoothstep}=T.MathUtils
export class Chase{
 private bearing=0
 private actor=vec()
 private ideal=vec()
 private look=vec()
 private start=vec()
 private fwd=vec()
 private q=new T.Quaternion()
 private boom=1
 private kick=0
 private time=0
 private dirty=true
 private side=false
 private shoulder=0
 private bank=0
 private bias=0
 private grade=0
 private distance=0
 private height=0
 private fov=60
 private response=0
 private speed=0
 private accel=0
 private lastKick=true
 private ray=new T.Ray()
 private invRay=new T.Ray()
 private local=vec()
 private hits:{box:T.Box3;into:T.Matrix4}[]=[]
 /** Shared with the speed-sensitive composite only. */
 readonly lens={rush:0,boost:0,yaw:0,projection:new T.Vector2(.5,.55),drift:0}
 constructor(readonly camera:T.PerspectiveCamera){}
 track(t:Track){
  this.side=t.mode==='yard'&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('camera')==='side'
  this.hits=t.solids.filter(s=>(s.kind==='road'||s.kind==='wall')&&!s.points).map(s=>{
   const half=vec().copy(s.size).multiplyScalar(.5).addScalar(.18)
   return {box:new T.Box3(half.clone().negate(),half),into:new T.Matrix4().makeRotationFromQuaternion(this.q.copy(s.q)).setPosition(s.p.x,s.p.y,s.p.z).invert()}
  })
  this.reset()
 }
 reset(){
  this.dirty=true;this.kick=this.response=this.accel=0;this.lastKick=true
  this.lens.rush=this.lens.boost=this.lens.drift=this.lens.yaw=0
 }
 show(car:Car,dt:number,s:Settings,showroom:boolean){
  const {camera,ideal,look,start,actor,fwd,lens}=this
  const w=innerWidth,h=innerHeight
  this.time+=Math.min(.1,dt)
  actor.copy(car.p);this.q.copy(car.q)
  const aspect=w/h
  camera.aspect=aspect;camera.near=.09;camera.far=1700;camera.up.set(0,1,0)
  if(showroom){
   const mobile=aspect<1
   const turn=.735+.105*Math.sin(.27*this.time)*s.shake
   const distance=mobile?9:8.9
   camera.position.set(-distance*Math.sin(turn),2.25,-distance*Math.cos(turn)).applyQuaternion(this.q).add(actor)
   camera.fov=T.MathUtils.radToDeg(2*Math.atan((mobile?2.82:4.14)/Math.min(2.15,aspect)/distance))
   camera.setViewOffset(w,h,mobile?-.03*w:-.201*w,mobile?.2*h:-.042*h,w,h)
   look.copy(actor);look.y+=.72
   camera.lookAt(look);this.dirty=true
  }else if(this.side){
   if(camera.view?.enabled)camera.clearViewOffset()
   camera.position.set(6,1.6,-1.8).add(actor)
   look.copy(actor);look.y+=.59
   camera.fov=47;camera.lookAt(look);this.dirty=true
  }else{
   if(camera.view?.enabled)camera.clearViewOffset()
   const blend=(hz:number)=>this.dirty?1:1-Math.exp(-dt*hz)
   const motion=Math.min(1,s.shake*1.9)
   const speed=car.speed
   const surge=smoothstep(speed,5,38)
   const face=fwd.set(0,0,-1).applyQuaternion(this.q)
   const heading=Math.atan2(face.x,-face.z)
   const travel=Math.atan2(car.v.x,-car.v.z)
   const slip=wrap(travel-heading)
   const signed=clamp(slip,-.84,.84)
   const angle=Math.abs(slip)
   const slide=smoothstep(angle,.09,.52)*(1-smoothstep(angle,1.15,2.03))*smoothstep(speed,5,13)
   const slideDirection=Math.sign(signed)
   const rolling=car.airborne||car.roof
   const reversing=car.reverse||Math.abs(slip)>2.2
   // Follow the path of the mass through a drift. A bounded overrun opens the view of the outside wheel.
   const trail=rolling&&speed>6?travel:heading+(reversing?0:signed*(.27+.81*slide)*smoothstep(speed,3,10))
   const high=car.airborne?7:slide>.2?6.4:9.2
   this.bearing+=wrap(trail-this.bearing)*blend(high)
   const yaw=rolling?0:clamp(car.omega.y,-1.3,1.3)
   const steer=rolling?0:clamp((car.wheels[0]?.steer??0)*4,-1,1)
   const shoulder=rolling?0:-slideDirection*slide*.54-.14*yaw
   this.shoulder+=(shoulder-this.shoulder)*blend(5.5)
   this.bank+=((yaw*.034+steer*.019+signed*slide*.045)*motion-this.bank)*blend(5)
   this.bias+=((-yaw*1.3-steer*.64-signed*slide*1.2)*(rolling?0:1)*smoothstep(speed,3,17)-this.bias)*blend(5.4)
   this.grade+=((rolling?0:clamp(-face.y,-.22,.22))-this.grade)*blend(rolling?3.7:8)
   if(this.dirty)this.speed=speed
   const a=clamp((speed-this.speed)/Math.max(.008,dt),-24,21)
   this.accel+=(a-this.accel)*blend(6)
   this.speed=speed
   if(!this.dirty&&this.lastKick&&!car.tools.kick)this.response=1
   this.lastKick=car.tools.kick
   this.response=Math.max(this.response*Math.exp(-dt*3.5),car.drift?.boost??0)
   this.kick*=Math.exp(-8*dt)
   for(const hit of car.impacts)this.kick=Math.max(this.kick,Math.min(1,hit.speed/15))
   const push=this.response
   const grade=this.grade
   const air=car.airborne?1:0
   const narrow=Math.max(0,1.2-aspect)
   // Height and distance use a physical boom. Vertical FOV narrows at rest and opens with real speed.
   const zoom=s.fov+motion*(-3.2+surge*11+push*7+this.accel*.10)
   this.fov+=(zoom-this.fov)*blend(push>.1?12:6)
   camera.fov=clamp(this.fov,50,87)
   const length=s.distance+surge*.12+slide*.31+push*.28+air*.86+narrow*1.9
   const rise=s.height-surge*.37+slide*.27+air*.74+Math.max(0,-this.accel)*.009
   this.distance+=(length-this.distance)*blend(7)
   this.height+=(rise-this.height)*blend(8)
   // Offset the ground datum back toward the physical cell as it rotates past vertical.
   actor.y-=1.3*(this.q.x*this.q.x+this.q.z*this.q.z)
   const sin=Math.sin(this.bearing),cos=Math.cos(this.bearing)
   ideal.set(-sin*this.distance+cos*this.shoulder,this.height+this.distance*grade*.89,cos*this.distance+sin*this.shoulder).add(actor)
   start.copy(actor).y+=.95
   this.ray.origin.copy(start);this.ray.direction.subVectors(ideal,start).normalize()
   const full=start.distanceTo(ideal)
   let reach=1
   for(const {box,into} of this.hits){
    const ray=this.invRay.copy(this.ray).applyMatrix4(into)
    if(ray.intersectBox(box,this.local))reach=Math.min(reach,ray.origin.distanceTo(this.local)/full)
   }
   this.boom=this.dirty?reach:Math.min(reach,this.boom+dt*1.7)
   const close=1-this.boom
   camera.position.lerpVectors(start,ideal,this.boom)
   camera.position.y+=close*4.25
   const vibration=surge*(1-air)*.014
   camera.position.y+=(Math.sin(this.time*84)*this.kick*.22+vibration*(Math.cos(this.time*55)+Math.sin(this.time*83)*.55))*s.shake
   const lead=2.2+surge*3.6
   look.set(sin*lead+cos*this.bias,.42-grade*lead+surge*.68-air*.34,sin*this.bias-cos*lead).add(actor)
   camera.lookAt(look)
   camera.rotateZ(this.bank*(1.35-s.horizon)+s.shake*this.kick*.016*Math.sin(this.time*48))
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   // Project the world velocity vanishing point for peripheral motion, not a fixed screen centre.
   const projected=this.local.copy(car.v).normalize().multiplyScalar(150).add(actor).project(camera)
   const inside=Number.isFinite(projected.x+projected.y)&&speed>4&&!reversing
   lens.projection.set(inside?clamp(.5+.5*projected.x,.23,.77):.5,inside?clamp(.5+.5*projected.y,.35,.68):.5)
   lens.rush=surge*motion
   lens.boost=push*motion
   lens.drift=slide
   lens.yaw=yaw*motion
   this.dirty=false
   return
  }
  camera.updateProjectionMatrix()
 }
}
