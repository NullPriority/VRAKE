import * as T from 'three/webgpu'
import type {Car,Track} from '../contracts'
import type {Settings} from '../dev/graphics/settings'
const vec=()=>new T.Vector3()
const damp=(a:number,b:number,k:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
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
 private ray=new T.Ray()
 private invRay=new T.Ray()
 private local=vec()
 private hits:{box:T.Box3;into:T.Matrix4}[]=[]
 constructor(readonly camera:T.PerspectiveCamera){}
 track(t:Track){
  this.side=t.mode==='yard'&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('camera')==='side'
  this.hits=t.solids.filter(s=>s.kind==='road'||s.kind==='wall').map(s=>{
   const half=vec().copy(s.size).multiplyScalar(.5).addScalar(.18)
   return {box:new T.Box3(half.clone().negate(),half),into:new T.Matrix4().makeRotationFromQuaternion(this.q.copy(s.q)).setPosition(s.p.x,s.p.y,s.p.z).invert()}
  })
  this.dirty=true
 }
 reset(){this.dirty=true;this.kick=0}
 show(car:Car,dt:number,s:Settings,showroom:boolean){
  const {camera,ideal,look,start,actor,fwd}=this
  const w=innerWidth,h=innerHeight
  this.time+=Math.min(.1,dt)
  actor.copy(car.p)
  this.q.copy(car.q)
  const aspect=w/h
  camera.aspect=aspect
  camera.near=.09
  camera.far=1300
  camera.up.set(0,1,0)
  if(showroom){
   const mobile=aspect<1
   const turn=.735+.14*Math.sin(.27*this.time)*s.shake
   const distance=mobile?9:8.9
   camera.position.set(-distance*Math.sin(turn),2.25,-distance*Math.cos(turn)).applyQuaternion(this.q).add(actor)
   camera.fov=T.MathUtils.radToDeg(2*Math.atan((mobile?2.82:4.14)/Math.min(2.15,aspect)/distance))
   camera.setViewOffset(w,h,mobile?-.03*w:-.201*w,mobile?.2*h:-.042*h,w,h)
   look.copy(actor);look.y+=.72
   camera.lookAt(look)
   this.dirty=true
  }else if(this.side){
   if(camera.view?.enabled)camera.clearViewOffset()
   camera.position.set(6,1.6,-1.8).add(actor)
   look.copy(actor);look.y+=.59
   camera.fov=47
   camera.lookAt(look)
   this.dirty=true
  }else{
   if(camera.view?.enabled)camera.clearViewOffset()
   const speed=Math.min(1,car.speed/33),blend=this.dirty?1:1-Math.exp(-dt*9)
   const face=fwd.set(0,0,-1).applyQuaternion(this.q)
   const heading=Math.atan2(face.x,-face.z)
   const travel=Math.atan2(car.v.x,-car.v.z)
   const slip=Math.abs(Math.atan2(Math.sin(travel-heading),Math.cos(travel-heading)))
   const slide=T.MathUtils.smoothstep(slip,.28,.6)*(1-T.MathUtils.smoothstep(slip,1.15,1.95))
   const follow=car.airborne&&car.speed>6?travel:car.speed>7&&!car.reverse?damp(heading,travel,.23+.32*slide):heading
   this.bearing=damp(this.bearing,follow,blend)
   const grade=car.airborne?0:T.MathUtils.clamp(-face.y,-.15,.15)
   // Track the approximate shell centre during a tumble, rather than a rotating contact datum.
   actor.y-=1.3*(this.q.x*this.q.x+this.q.z*this.q.z)
   const distance=s.distance+speed*.64
   const lean=T.MathUtils.clamp(car.omega.y,-1,1)*s.shake*speed
   ideal.set(-Math.sin(this.bearing)*distance+Math.cos(this.bearing)*lean,s.height+distance*grade*.62+speed*.28,Math.cos(this.bearing)*distance+Math.sin(this.bearing)*lean).add(actor)
   start.copy(actor).y+=.95
   this.ray.origin.copy(start)
   this.ray.direction.subVectors(ideal,start).normalize()
   const full=start.distanceTo(ideal)
   let reach=1
   for(const {box,into} of this.hits){
    const ray=this.invRay.copy(this.ray).applyMatrix4(into)
    if(ray.intersectBox(box,this.local))reach=Math.min(reach,ray.origin.distanceTo(this.local)/full)
   }
   this.boom=this.dirty?reach:Math.min(reach,this.boom+dt*1.7)
   const close=1-this.boom
   camera.position.lerpVectors(start,ideal,this.boom)
   camera.position.y+=close*3.6
   this.kick*=Math.exp(-8*dt)
   for(const hit of car.impacts)this.kick=Math.max(this.kick,Math.min(1,hit.speed/15))
   camera.position.y+=Math.sin(this.time*95)*this.kick*.21*s.shake
   look.set(Math.sin(this.bearing)*3.75,.78-grade*3.75,-Math.cos(this.bearing)*3.75).add(actor)
   camera.fov=s.fov+7*speed*s.shake
   camera.lookAt(look)
   camera.rotateZ((1-s.horizon)*T.MathUtils.clamp(car.omega.y*.09,-.28,.28))
   this.dirty=false
  }
  camera.updateProjectionMatrix()
 }
}
