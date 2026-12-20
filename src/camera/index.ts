import {Pickup,reducedPickup} from './pickup'
import * as T from 'three/webgpu'
import type {Car,Track,Service,Solid} from '../contracts'
import {stage} from '../world/endless'
import type {Settings} from '../dev/graphics/settings'
import {Showcase} from './showcase'
import {Orbit,type Look} from './orbit'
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
 /** Offset the lag of the filter with its own velocity. Abrupt changes of the
  * solved velocity (a landing or rebound) cannot jump the camera position. */
 track(target:number,dt:number,rate:number,snap:boolean){
  const value=this.step(target,dt,rate,snap)
  return value+this.velocity*(2/rate-.008)
 }
}
type Obstacle={box:T.Box3;into:T.Matrix4;centre:T.Vector3;radiusSq:number;crest:number}
export class Chase{
 private pickup=new Pickup()
 private readonly reduceMotion=reducedPickup()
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
 private showcase?:Showcase
 private runwaySide=0
 private runway=new Damper()
 private drop=new Damper()
 private sweep=new Damper()
 private releaseTime=0
 private touchdown=0
 private impactAge=1
 private vertical=0
 private arc=1
 private replayArc=false
 private tumbleHold=0
 private endless=false
 private district=-1
 private stageX=0
 private plateauSeed?:number
 private theme:Track['theme']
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
 private tension=new Damper()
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
 readonly orbit=new Orbit()
 readonly lens={rush:0,boost:0,yaw:0,projection:new T.Vector2(.5,.55),drift:0,service:0}
 constructor(readonly camera:T.PerspectiveCamera){}
 info(){
  const c=this.camera
  const {yaw,pitch,weight}=this.orbit
  return {view:this.side?'side':this.showcase?'showcase':'chase',orbit:{yaw,pitch,weight,locked:this.orbit.locked},drop:this.drop.value,arc:this.sweep.value,landing:this.touchdown,position:c.position.toArray(),rotation:c.quaternion.toArray(),fov:c.fov}
 }
 track(t:Track){
  const view=typeof location==='undefined'?null:new URLSearchParams(location.search).get('camera')
  this.side=t.mode==='yard'&&view==='side'
  const film=view==='cinematic'||(t.cinematic===true&&view!=='chase'&&!this.side)
  this.showcase=t.mode==='yard'&&t.showcase===true&&film?new Showcase(t):undefined
  this.runwaySide=t.mode==='yard'&&t.showcase?(Math.sign(t.solids.find(s=>s.id==='catch')?.p.x??1)||1):0
  this.endless=!!t.endless;this.district=-1;this.theme=t.theme;this.plateauSeed=t.plateau?t.seed:undefined
  this.replayArc=!!t.endless&&film
  if(this.endless)this.stream((t as Track&{startStage?:number}).startStage??0,t.spawn.p.x)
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
 stream(index:number,x=0){
  if(!this.endless||index===this.district&&x===this.stageX)return
  const solids=[...stage(index,x,this.theme,this.plateauSeed).solids]
  if(index===this.district+1&&this.district>=0)solids.push(...stage(this.district,this.stageX,this.theme,this.plateauSeed).solids)
  this.walls(solids)
  this.district=index;this.stageX=x
 }
 reset(){
  this.dirty=true;this.kick=this.response=0;this.lastKick=true;this.lastTick=-1
  this.tumbleHold=0
  this.touchdown=this.releaseTime=this.vertical=0
  this.orbit.reset()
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
  let reach=1,raise=0,limit=1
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
    // Crossing the rail-height threshold on a bounce must not exchange a
    // full lift for a full retraction in one frame.
    const wall=smoothstep(crest-actor.y,2.05,3.12)
    if(!k&&wall===1)limit=Math.min(limit,fraction)
    raise=Math.max(raise,weight*(1-wall)*clamp((amount+.12)/Math.max(.18,fraction),0,1.85))
    reach=Math.min(reach,1-weight*wall*(1-fraction))
   }
  }
  let boom=clamp(this.boom.step(Math.max(.28,reach),dt,reach<this.boom.value?26:10,snap,3.2),.28,1)
  // A fast mouse drag can outrun the spring. Keep the eye in front of the
  // inflated wall and let the spring extend it again when the sightline clears.
  if(boom>limit)boom=this.boom.step(limit,0,0,true)
  const lift=this.clearance.step(raise,dt,raise>this.clearance.value?22:10,snap,5)
  camera.position.lerpVectors(start,ideal,boom)
  camera.position.y+=(1-boom)*4.25+lift
 }
 show(car:Car,elapsed:number,s:Settings,showroom:boolean,tick=0,service?:Service,stick?:Look){
  const {camera,ideal,look,actor,fwd,lens}=this
  const w=innerWidth,h=innerHeight,dt=clamp(elapsed,0,.065)
  const aspect=w/h
  camera.aspect=aspect;camera.near=.09;camera.far=1700;camera.up.set(0,1,0)
  this.q.copy(car.q)
  if(!showroom)this.orbit.step(dt,stick)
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
   if(this.orbit.weight){
    this.orbit.apply(actor,ideal.copy(camera.position),look)
    this.obstruction(car,dt,this.dirty)
   }
   camera.fov=47;camera.lookAt(look);this.dirty=true
  }else{
   if(camera.view?.enabled)camera.clearViewOffset()
   const snap=this.dirty||tick<this.lastTick||actor.distanceToSquared(car.p)>100
   const motion=Math.min(1,s.shake*1.9)
   const flatSpeed=Math.hypot(car.v.x,car.v.z)
   const speed=this.speed.step(flatSpeed,dt,24,snap)
   const surge=smoothstep(speed,4,34)
   const face=fwd.set(0,0,-1).applyQuaternion(this.q)
   const upright=1-2*(this.q.x*this.q.x+this.q.z*this.q.z)
   this.kick*=Math.exp(-11*dt)
   if(this.lastTick!==tick)for(const hit of car.impacts)this.kick=Math.max(this.kick,clamp((hit.speed-3)/14,0,1))
   this.lastTick=tick
   const impact=this.contact.step(this.kick,dt,34,snap)
   // Follow the cell centre. The axle datum circles the centre through a front flip.
   this.local.set(0,.53,0).applyQuaternion(this.q).add(car.p)
   // The chase origin shares the rendered cell's clock. Filtering world
   // translation again lets the camera overtake a held pose and then
   // fall behind the next one. Dampen only relative framing below.
   actor.copy(this.local)
   actor.y-=.53
   if(this.showcase){
    // The detached film rig deliberately travels independently.
    actor.x=this.anchor[0].track(this.local.x,dt,28,snap)
    actor.y=this.anchor[1].track(this.local.y-.53,dt,18,snap)
    actor.z=this.anchor[2].track(this.local.z,dt,28,snap)
    lens.rush=motion*surge*this.showcase.show(camera,actor,car,upright,s,dt,snap,impact)*(1-this.orbit.weight)
    if(this.orbit.weight){
     this.orbit.apply(actor,ideal.copy(camera.position),this.showcase.look)
     this.obstruction(car,dt,snap)
     camera.lookAt(this.showcase.look)
    }else{
     this.boom.step(1,0,0,true)
     this.clearance.step(0,0,0,true)
    }
    lens.projection.set(.5,.54)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this.dirty=false
    return
   }
   const rolling=Math.hypot(car.omega.x,car.omega.z)>2.2
   if(snap)this.tumbleHold=0
   if(car.roof||upright<.48||Math.abs(face.y)>.79||rolling)this.tumbleHold=.18
   else if(!car.airborne)this.tumbleHold=Math.max(0,this.tumbleHold-dt)
   const tumbling=this.tumbleHold>0
   const air=this.lift.step(car.airborne?1:0,dt,car.airborne?17:13,snap)
   // Keep the horizon in the launch shot, then look down into the
   // receiver. The boom follows fall speed, not a fixed jump timeline.
   // A glancing curb hit or a wheel unloading alone cannot trigger it.
   if(snap)this.touchdown=this.releaseTime=this.vertical=0
   if(dt>0){
    this.touchdown*=Math.exp(-dt*10)
    this.impactAge+=dt
    if(car.airborne){
     if(!this.releaseTime)this.arc=car.v.x>0?-1:1
     this.releaseTime+=dt
     this.vertical=Math.max(this.vertical,-car.v.y)
    }else{
     if(this.releaseTime>.28){this.touchdown=smoothstep(this.vertical,3,16);this.impactAge=0}
     this.releaseTime=this.vertical=0
    }
   }
   const flight=smoothstep(this.releaseTime,.06,.5)
   const plunging=this.drop.step(flight*smoothstep(-car.v.y,-1.5,14),dt,car.airborne?9:14,snap,5)
   const pan=this.sweep.step(flight*this.arc,dt,car.airborne?5.6:8.4,snap,3.2)
   const visibleMotion=motion*(1-this.orbit.weight)
   const fall=plunging*visibleMotion
   const compression=this.touchdown*visibleMotion
   const load=tumbling?0:(1-air)*smoothstep(upright,.35,.82)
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
   const airborneTravel=flatSpeed>4&&!car.reverse&&(!tumbling||angle<1.57)?travel:this.bearing.value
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
   const gradeGoal=tumbling||car.airborne?0:clamp(-face.y*.62+pathSlope*.38,-.20,.37)
   const grade=this.grade.step(gradeGoal,dt,13-air*6,snap,.59)
   const accel=this.acceleration.step(clamp(this.speed.velocity,-15,15),dt,11,snap)
   // Squat on throttle and see further up the road at speed. There is
   // deliberately no periodic shake. Motion comes from the actual pull.
   const pull=this.tension.step(smoothstep(accel,1.2,10)*smoothstep(speed,2,17),dt,10,snap)*visibleMotion
   if(!snap&&this.lastKick&&!car.tools.kick)this.response=1
   this.lastKick=car.tools.kick
   const pulse=car.flowBoost
   const release=pulse?.kind==='landing'?1.22:pulse?.kind==='drift'?.84:1
   this.response=Math.max(this.response*Math.exp(-dt*4.3),pulse?pulse.strength*release:car.drift?.boost??0)
   const push=this.response,narrow=Math.max(0,1.2-aspect)
   // Springs affect only offsets. Workbench settings remain live while practice is paused.
   const zoom=this.fov.step(-2.4+surge*14.35+push*9.2+pull*2.6+accel*.055-2.3*air+fall*5.2-compression*5,dt,14,snap,57)
   camera.fov=clamp(s.fov+motion*zoom*(1-this.orbit.weight*.64),50,91)
   // In a portrait viewport keep the taxi, both shoulders and upcoming
   // choice in view without moving the controls over the wheels.
   const portrait=1-smoothstep(aspect,.48,.91)
   const length=s.distance+this.distance.step(-.36*surge*load+slide*.32+push*.43+pull*.32+air*.95,dt,12,snap)+narrow*1.9+portrait*2.9
   const height=s.height+.42+.4*smoothstep(grade,.04,.35)+this.height.step(-surge*.22-.19*pull*load+slide*.24+air*.68+Math.max(0,-accel)*.013,dt,13,snap)+portrait*1.45
   const sin=Math.sin(bearing),cos=Math.cos(bearing)
   // On the tall yard jump the car would hide the landing block all the way
   // down. Ease up and across the opposite shoulder as the climb slows.
   const runway=this.runway.step(this.runwaySide&&car.airborne?smoothstep(-car.v.y,-11,2):0,dt,7,snap,1.55)
   const orbit=pan*visibleMotion*(this.replayArc?.63:.135)*(1-.54*fall)
   const shift=shoulder-2.18*runway*this.runwaySide
   const elevation=height+length*grade*.89+2.35*runway+fall*(this.replayArc?3.36:2.47)
   ideal.set(-Math.sin(bearing-orbit)*length+cos*shift,elevation,Math.cos(bearing-orbit)*length+sin*shift).add(actor)
   const lead=2.2+surge*4.3+smoothstep(grade,.07,.32)*1.9
   look.set(sin*lead+cos*bias,.42-grade*lead+surge*.46-air*.34-runway*.78,sin*bias-cos*lead).add(actor)
   // Frame the body against a moving background while crossing the lip.
   look.lerp(actor,Math.abs(orbit)*.72)
   look.y-=fall*1.52
   // Dollying along an arc keeps the camera outside the sedan. Frame the hips, head and door sill
   // from behind the hinge, then clear the driver's sightline before the taxi leaves.
   const t=service?clamp(service.elapsed/Math.max(service.duration,1),0,1):0
   const pickup=service?.phase==='boarding'
   const sweep=pickup&&service.path.length>=2&&!this.reduceMotion
   const phase=service&&!sweep?smoothstep(t,0,pickup?.365:.222)*(1-smoothstep(t,pickup?.738:.59,.97)):0
   const framing=this.serviceWeight.step(phase,dt,35,snap)*(1-this.orbit.weight)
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
   // The passenger is already walking at the beginning of a shift.
   // Frame the curb and sedan together before moving up to the door.
   if(!sweep&&this.endless&&service&&pickup&&t<.47){
    const opening=(1-smoothstep(t,.03,.47))*(1-this.orbit.weight)
    const extent=Math.hypot(service.curb.x-car.p.x,service.curb.z-car.p.z)
    const focus=Math.min(.52,.31+Math.max(0,extent-3)*.044)
    const target=this.local.copy(car.p).lerp(service.curb,focus)
    target.y=car.p.y+.98
    const off=service.side*1.14
    const range=Math.max(5.95,extent*.95)/Math.min(1,Math.max(.37,aspect*.89))
    const eye=this.start.set(off,2.62,range).applyQuaternion(this.q).add(target)
    ideal.lerp(eye,opening);look.lerp(target,opening)
    camera.fov+=(54-camera.fov)*opening
   }
   if(sweep){
    this.pickup.apply(car,service,t,ideal,look,camera)
    lens.service=1-smoothstep(t,.58,.92)
   }
   this.orbit.apply(actor,ideal,look)
   this.obstruction(car,dt,snap)
   camera.position.y+=impact*.19*s.shake
   // Damped single compression with a smaller rebound. Drive phase in
   // seconds so a lighter strike starts at the same point in the cycle.
   if(compression>0){
    const age=this.impactAge
    camera.position.y-=Math.sin(24*age)*compression*.56
    look.y+=Math.sin(19*age)*compression*.15
   }
   camera.lookAt(look)
   camera.rotateZ(bank*(1.32-s.horizon)*(1-this.orbit.weight))
   if(portrait>.001)camera.setViewOffset(w,h,0,h*.072*portrait*(1-framing),w,h)
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   const projected=this.local.copy(car.v).normalize().multiplyScalar(150).add(actor).project(camera)
   const inside=Number.isFinite(projected.x+projected.y)&&speed>4&&angle<1.25&&!car.reverse
   lens.projection.set(this.fxX.step(inside?clamp(.5+.5*projected.x,.23,.77):.5,dt,12,snap),this.fxY.step(inside?clamp(.5+.5*projected.y,.35,.68):.5,dt,12,snap))
   const effects=motion*(1-framing)*(1-this.orbit.weight)
   lens.rush=(surge+.14*pull+.26*smoothstep(speed,33,53))*effects;lens.boost=push*effects;lens.drift=slide
   lens.yaw=this.fxYaw.step(clamp(yawRate+.44*signedSlide,-1.85,1.85),dt,12,snap)*effects
   this.dirty=false
   return
  }
  camera.updateProjectionMatrix()
 }
}
