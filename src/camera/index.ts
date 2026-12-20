import * as T from 'three/webgpu'
import type {Car,Track,Service,Solid} from '../contracts'
import {stage} from '../world/endless'
import type {Settings} from '../dev/graphics/settings'
const vec=()=>new T.Vector3()
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const {clamp,smoothstep}=T.MathUtils

/** Closed-form critically damped response; rates are in s⁻¹, independent of display refresh. */
export class Damper {
 value=0
 velocity=0
 step(goal:number,dt:number,w:number,snap=false,cap=Infinity){
  if(snap){this.value=goal;this.velocity=0;return goal}
  if(dt<=0)return this.value
  const d=this.value-goal,j=this.velocity+w*d,decay=Math.exp(-w*dt)
  const next=goal+(d+j*dt)*decay
  this.velocity=clamp((this.velocity-j*w*dt)*decay,-cap,cap)
  this.value+=clamp(next-this.value,-cap*dt,cap*dt)
  return this.value
 }
}
type Obstacle={box:T.Box3;into:T.Matrix4;centre:T.Vector3;radiusSq:number;crest:number}
export class Chase{
 private bearing=new Damper()
 private actor=vec()
 private ideal=vec()
 private look=vec()
 private start=vec()
 private fwd=vec()
 private q=new T.Quaternion()
 private boom=new Damper()
 private clearance=new Damper()
 private kick=0
 private dirty=true
 private side=false
 private endless=false
 private district=-1
 private shoulder=new Damper()
 private bank=new Damper()
 private bias=new Damper()
 private grade=new Damper()
 private distance=new Damper()
 private height=new Damper()
 private fov=new Damper()
 private lift=new Damper()
 private contact=new Damper()
 private anchor=[new Damper(),new Damper(),new Damper()]
 private fxX=new Damper()
 private fxY=new Damper()
 private fxYaw=new Damper()
 private response=0
 private acceleration=new Damper()
 private speed=new Damper()
 private groundDirection=0
 private lastKick=true
 private lastTick=-1
 private serviceWeight=new Damper()
 private serviceSide=-1
 private serviceMotion=0
 private serviceTime=new Damper()
 private serviceStart=-1
 private time=0
 private ray=new T.Ray()
 private invRay=new T.Ray()
 private local=vec()
 private hits:Obstacle[]=[]
 readonly lens={rush:0,boost:0,yaw:0,projection:new T.Vector2(.5,.55),drift:0,service:0}
 constructor(readonly camera:T.PerspectiveCamera){}
 track(t:Track){
  this.side=t.mode==='yard'&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('camera')==='side'
  this.endless=!!t.endless;this.district=-1
  if(this.endless)this.stream(0)
  else this.walls(t.solids)
  this.reset()
 }
 private walls(solids:Solid[]){
  this.hits=solids.filter(s=>(s.kind==='road'||s.kind==='wall')&&!s.points).map(s=>{
   const half=vec().copy(s.size).multiplyScalar(.5).addScalar(.17)
   const into=new T.Matrix4().makeRotationFromQuaternion(this.q.copy(s.q)).setPosition(s.p.x,s.p.y,s.p.z)
   const e=into.elements
   const crest=s.p.y+Math.abs(e[1])*half.x+Math.abs(e[5])*half.y+Math.abs(e[9])*half.z
   return {box:new T.Box3(half.clone().negate(),half),into:into.invert(),centre:vec().copy(s.p),radiusSq:(half.length()+14)**2,crest}
  })
 }
 /** Keep camera clearance in step with district retirement without resetting the chase springs. */
 stream(index:number){
  if(!this.endless||index===this.district)return
  const solids:Solid[]=[]
  for(let i=Math.max(0,index-1);i<=index+1;i++)solids.push(...stage(i).solids)
  this.walls(solids)
  this.district=index
 }
 reset(){
  this.dirty=true;this.kick=this.response=0;this.lastKick=true;this.lastTick=-1
  this.lens.rush=this.lens.boost=this.lens.drift=this.lens.yaw=0
  this.serviceWeight.step(0,0,0,true)
  this.lens.service=0;this.serviceStart=-1
 }
 /** A low guardrail only lifts the boom. A full-height occluder shortens it.
  * A second sweep just ahead of the player starts the response before a corner. */
 private obstruction(car:Car,dt:number,snap:boolean){
  const {actor,ideal,start,camera}=this
  start.copy(actor).y+=1.08
  this.ray.direction.subVectors(ideal,start).normalize()
  const full=start.distanceTo(ideal)
  let reach=1,raise=0
  for(const {box,into,centre,radiusSq,crest} of this.hits){
   if(centre.distanceToSquared(actor)>radiusSq||crest<actor.y-.8)continue
   for(let k=0;k<2;k++){
    this.ray.origin.copy(start)
    if(k)this.ray.origin.addScaledVector(car.v,.105)
    const ray=this.invRay.copy(this.ray).applyMatrix4(into)
    if(!ray.intersectBox(box,this.local))continue
    const fraction=ray.origin.distanceTo(this.local)/full
    if(fraction>=1)continue
    const weight=k?.48:1
    const amount=crest-this.ray.origin.y-this.ray.direction.y*fraction*full
    if(crest-actor.y<2.5){
     raise=Math.max(raise,weight*clamp((amount+.12)/Math.max(.18,fraction),0,1.85))
    }else{
     reach=Math.min(reach,1-weight*(1-fraction))
    }
   }
  }
  const boom=clamp(this.boom.step(reach,dt,reach<this.boom.value?32:11,snap,4.8),.28,1)
  const lift=this.clearance.step(raise,dt,raise>this.clearance.value?22:10,snap,5)
  camera.position.lerpVectors(start,ideal,boom)
  camera.position.y+=(1-boom)*4.25+lift
 }
 show(car:Car,elapsed:number,s:Settings,showroom:boolean,tick=0,service?:Service){
  const {camera,ideal,look,actor,fwd,lens}=this
  const w=innerWidth,h=innerHeight,dt=clamp(elapsed,0,.065)
  const aspect=w/h
  camera.aspect=aspect;camera.near=.09;camera.far=1700;camera.up.set(0,1,0)
  this.q.copy(car.q)
  if(showroom){
   actor.copy(car.p)
   const mobile=aspect<1
   this.time+=dt
   const turn=.735+.105*Math.sin(.27*this.time)*s.shake
   const distance=mobile?9:8.9
   camera.position.set(-distance*Math.sin(turn),2.25,-distance*Math.cos(turn)).applyQuaternion(this.q).add(actor)
   camera.fov=T.MathUtils.radToDeg(2*Math.atan((mobile?2.82:4.14)/Math.min(2.15,aspect)/distance))
   camera.setViewOffset(w,h,mobile?-.03*w:-.201*w,mobile?.2*h:-.042*h,w,h)
   look.copy(actor);look.y+=.72
   camera.lookAt(look);this.dirty=true
  }else if(this.side){
   if(camera.view?.enabled)camera.clearViewOffset()
   actor.copy(car.p)
   camera.position.set(6,1.6,-1.8).add(actor)
   look.copy(actor);look.y+=.59
   camera.fov=47;camera.lookAt(look);this.dirty=true
  }else{
   if(camera.view?.enabled)camera.clearViewOffset()
   const snap=this.dirty||tick<this.lastTick||actor.distanceToSquared(car.p)>100
   const motion=Math.min(1,s.shake*1.9)
   const flatSpeed=Math.hypot(car.v.x,car.v.z)
   const speed=this.speed.step(flatSpeed,dt,24,snap)
   const surge=smoothstep(speed,5,38)
   const face=fwd.set(0,0,-1).applyQuaternion(this.q)
   const upright=1-2*(this.q.x*this.q.x+this.q.z*this.q.z)
   const tumbling=car.roof||upright<.32||Math.abs(face.y)>.86
   const air=this.lift.step(car.airborne?1:0,dt,car.airborne?17:13,snap)
   const load=(1-air)*smoothstep(upright,.35,.82)
   const heading=Math.atan2(face.x,-face.z)
   const travel=Math.atan2(car.v.x,-car.v.z)
   // Never follow the yaw singularity of a nose-down car or reverse the camera on a roof strike.
   if(snap||!tumbling&&!car.airborne)this.groundDirection=heading
   const slip=wrap(travel-this.groundDirection)
   const signed=clamp(slip,-.92,.92),angle=Math.abs(slip)
   const speedBias=smoothstep(speed,4,15)
   const slide=smoothstep(angle,.10,.54)*(1-smoothstep(angle,1.27,2.10))*speedBias
   const groundLead=car.reverse?0:signed*(.30+.74*slide)*speedBias*(1-smoothstep(angle,1.5,2.42))
   const normal=this.groundDirection+groundLead
   const airborneTravel=flatSpeed>4&&!car.reverse?travel:this.bearing.value
   const follow=tumbling||car.airborne?airborneTravel:normal
   const yawRate=clamp(car.omega.y,-1.15,1.15)*load
   const wanted=snap?heading:this.bearing.value+wrap(follow-this.bearing.value)
   const bearing=this.bearing.step(wanted,dt,16-3*slide-5*air,snap,2.5)
   const signedSlide=slide*clamp(signed*2.3,-1,1)*load
   const shoulder=this.shoulder.step(-signedSlide*.57-yawRate*.17,dt,11,snap,2.35)
   const bank=this.bank.step((yawRate*.033+signedSlide*.024)*motion,dt,10,snap,.23)
   // Steering rack input can reverse in one frame. Look through the turn using measured yaw and lateral travel.
   const bias=this.bias.step((-yawRate*1.11-signedSlide*.86)*speedBias,dt,11.5,snap,5.3)
   const pathSlope=flatSpeed>5?-car.v.y/flatSpeed:0
   const gradeGoal=tumbling||car.airborne?0:clamp(-face.y*.62+pathSlope*.38,-.20,.20)
   const grade=this.grade.step(gradeGoal,dt,13-air*6,snap,.59)
   const accel=this.acceleration.step(clamp(this.speed.velocity,-15,15),dt,11,snap)
   if(!snap&&this.lastKick&&!car.tools.kick)this.response=1
   this.lastKick=car.tools.kick
   this.response=Math.max(this.response*Math.exp(-dt*3.5),car.drift?.boost??0)
   this.kick*=Math.exp(-11*dt)
   if(this.lastTick!==tick)for(const hit of car.impacts)this.kick=Math.max(this.kick,clamp((hit.speed-3)/14,0,1))
   this.lastTick=tick
   const impact=this.contact.step(this.kick,dt,34,snap)
   const push=this.response,narrow=Math.max(0,1.2-aspect)
   // Springs affect only offsets. Workbench settings remain live while practice is paused.
   const zoom=this.fov.step(-2.4+surge*9.8+push*6+accel*.036,dt,13,snap,41)
   camera.fov=clamp(s.fov+motion*zoom,50,87)
   const length=s.distance+this.distance.step(surge*.12+slide*.32+push*.25+air*.95,dt,12,snap)+narrow*1.9
   const height=s.height+this.height.step(-surge*.32+slide*.24+air*.68+Math.max(0,-accel)*.006,dt,13,snap)
   // Stabilize the true chassis centre instead of the ground datum that circles it during a roll.
   // Small velocity lead cancels spring lag at constant speed without extrapolating the vehicle itself.
   this.local.set(0,.57,0).applyQuaternion(this.q).add(car.p)
   this.local.y-=.57
   actor.x=this.anchor[0].step(this.local.x+(snap?0:car.v.x*.044),dt,44,snap)
   actor.y=this.anchor[1].step(this.local.y+(snap?0:clamp(car.v.y,-8,8)*.062),dt,24,snap)
   actor.z=this.anchor[2].step(this.local.z+(snap?0:car.v.z*.044),dt,44,snap)
   const sin=Math.sin(bearing),cos=Math.cos(bearing)
   ideal.set(-sin*length+cos*shoulder,height+length*grade*.89,cos*length+sin*shoulder).add(actor)
   const lead=2.2+surge*3.6
   look.set(sin*lead+cos*bias,.42-grade*lead+surge*.68-air*.34,sin*bias-cos*lead).add(actor)
   // Dollying along an arc keeps the camera outside the sedan. Frame the hips, head and door sill
   // from behind the hinge, then clear the driver's sightline before the taxi leaves.
   const t=service?clamp(service.elapsed/Math.max(service.duration,1),0,1):0
   const pickup=service?.phase==='boarding'
   const phase=service?smoothstep(t,0,pickup?.365:.222)*(1-smoothstep(t,pickup?.738:.59,.97)):0
   const framing=this.serviceWeight.step(phase,dt,35,snap)
   lens.service=framing
   if(service){
    this.serviceSide=service.side
    this.serviceMotion=this.serviceTime.step(pickup?t:1-t,dt,32,snap||this.serviceStart!==service.start)
    this.serviceStart=service.start
   }
   if(framing>.0001){
    const u=this.serviceMotion,side=this.serviceSide
    const tuck=smoothstep(u,.29,.76)
    const arc=(.954+.132*tuck)*framing
    const range=length*(1-framing)+(5.16-tuck*1.02+narrow*2.7)*framing
    const shotEye=this.local.set(side*Math.sin(arc)*range,1.53-.22*tuck,Math.cos(arc)*range).applyQuaternion(this.q).add(car.p)
    shotEye.y=ideal.y+(shotEye.y-ideal.y)*framing
    // Keep the approach in the chase frame until the opening maneuver starts.
    const startX=-sin*range+cos*shoulder
    const startZ=cos*range+sin*shoulder
    ideal.x=actor.x+startX+(shotEye.x-actor.x-startX)*framing
    ideal.z=actor.z+startZ+(shotEye.z-actor.z-startZ)*framing
    ideal.y=shotEye.y
    const target=this.local.set(side*(1.24-.42*tuck),.83+.12*tuck,.77).applyQuaternion(this.q).add(car.p)
    look.lerp(target,framing)
    camera.fov+=(48-3*tuck-camera.fov)*framing
   }
   this.obstruction(car,dt,snap)
   camera.position.y+=impact*.19*s.shake
   camera.lookAt(look)
   camera.rotateZ(bank*(1.32-s.horizon))
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   const projected=this.local.copy(car.v).normalize().multiplyScalar(150).add(actor).project(camera)
   const inside=Number.isFinite(projected.x+projected.y)&&speed>4&&angle<1.25&&!car.reverse
   lens.projection.set(this.fxX.step(inside?clamp(.5+.5*projected.x,.23,.77):.5,dt,12,snap),this.fxY.step(inside?clamp(.5+.5*projected.y,.35,.68):.5,dt,12,snap))
   lens.rush=surge*motion*(1-framing);lens.boost=push*motion*(1-framing);lens.drift=slide
   lens.yaw=this.fxYaw.step(yawRate,dt,12,snap)*motion
   this.dirty=false
   return
  }
  camera.updateProjectionMatrix()
 }
}
