import * as T from 'three/webgpu'
import {HZ,type Snapshot,type Service,type V} from '../../contracts'
import type {Sedan} from '../../assets'
import type {PassengerRig} from '../model'
import {createCast} from '../cast'
import {greet,selectGreeting} from './greetings'
import {doorFraction,type DoorSide} from '../door'
import {acting,articulate,basePose,doorPose,ease,overPlane,vec,alignDoor,type Basis} from './pose'

const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const yaw=(dir:V)=>Math.atan2(-dir.x,-dir.z)
const blend=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u
const home=(i:number,endless?:boolean)=>endless?1.4:-i*Math.PI/2-1.4
const aim=(a:number)=>vec(-Math.sin(a),0,-Math.cos(a))
function waitingPose(bay:number,tick:number,rider:number,endless?:boolean){
 const t=tick/HZ+bay*.79
 const stance=Math.sin([1.86,1.12,1.38,1.63][rider%4]*t+.61)
 const phase=t%[4.4,6.2,5.3,4.9][rider%4],yaw=home(bay,endless)
 const shift=.048*stance
 const pose=basePose(vec(shift*Math.cos(yaw),.856+.003*stance,-shift*Math.sin(yaw)),yaw)
 pose.lean=[.057,-.068,-.032,.042][rider%4]+.014*Math.cos(3*t)
 pose.weight=.059*stance
 pose.tilt=-.052*stance
 pose.twist=-.167*stance
 pose.look=.32*Math.sin(.85*t)+.11*stance
 pose.nod=[.033,.108,.068,.075][rider%4]+.057*Math.sin(1.68*t)
 pose.wave=ease(phase,.046,.53)*(1-ease(phase,1.27,1.99))*(.94+.072*Math.sin(phase*13))
 acting(pose,rider,tick/HZ,pose.wave)
 return pose
}
function idle(r:PassengerRig,v:V,bay:number,tick:number,endless?:boolean){
 const pose=waitingPose(bay,tick,r.rider,endless)
 articulate(r,{p:vec().copy(v),q:new T.Quaternion()},pose,[-1,1].map(k=>overPlane(vec(),pose.yaw,k)))
}

// Arc-length route, quarter-step arrival ramps and an explicit transfer of
// support. Ankles are solved at fixed station targets, not parented to the hip.
function walk(r:PassengerRig,basis:Basis,service:Service,t:number,endless?:boolean,seed?:number){
 const cue=selectGreeting(r.rider,service.bay,seed)
 const {side,phase}=service
 const leaving=phase==='alighting'
 const inverse=basis.q.clone().invert()
 const path=service.path.map(p=>vec().copy(p).sub(basis.p).applyQuaternion(inverse))
 const cumulative=path.map(()=>0)
 let length=0
 for(let i=1;i<path.length;i++)cumulative[i]=length+=path[i].distanceTo(path[i-1])
 function at(d:number){
  let i=1
  while(i<path.length-1&&cumulative[i]<d)i++
  return path[i-1].clone().lerp(path[i],clamp((d-cumulative[i-1])/Math.max(.0001,cumulative[i]-cumulative[i-1])))
 }
 const standing=yaw(aim(home(service.bay,endless)).applyQuaternion(inverse))
 const travel=(u:number)=>{
  const a=.123
  return u<a?.5*u*u/a/(1-a):u>1-a?1-.5*(1-u)**2/a/(1-a):(u-a*.5)/(1-a)
 }
 function atTime(u:number){
  const distance=travel(u)*length
  const point=alignDoor(at(distance),side,leaving?1-u:u)
  // Clear the small raised waiting pad, then plant on the flat service bay.
  if(!leaving)point.y=path.at(-1)!.y+.14*(1-ease(distance,.45,.86))
  const direction=yaw(at(distance+.38).sub(at(distance-.38)))
  const start=leaving?side*1.08:standing
  const end=leaving?direction:side*1.08
  const facing=blend(blend(start,direction,ease(u,0,.25)),end,ease(u,.77,1))
  return {point,facing}
 }
 const time=clamp(leaving?1-t/.4:t/.4)
 const u=time+(cue[6]-1)*Math.sin(Math.PI*time)/Math.PI
 const n=Math.max(2,Math.ceil(length/.613)+1)
 const stride=Math.min(n-.000001,n*u),beat=Math.floor(stride),progress=stride-beat
 const {point,facing}=atTime(u)
 const feet=[-1,1].map((k,i)=>{
  const moving=i===beat%2
  const swing=moving?progress:0
  const previous=beat-(moving?0:1)
  const planted=(interval:number)=>interval<0?0:interval>=n-2?1:(interval+1.5)/n
  const from=atTime(planted(moving?beat-2:previous))
  const to=atTime(planted(beat))
  const s=ease(swing)
  const foot=overPlane(from.point,from.facing,k)
  const goal=overPlane(to.point,to.facing,k)
  foot.p.lerp(goal.p,s)
  const arc=Math.sin(Math.PI*swing)
  foot.p.y+=arc*(.083+.051*(1-s))
  foot.q.slerp(goal.q,s).multiply(new T.Quaternion().setFromAxisAngle(vec(1),-.254*Math.sin(2*Math.PI*swing)))
  return foot
 })
 const run=Math.sin(Math.PI*stride)
 const weight=ease(u,0,.16)*(1-ease(u,.85,1))
 const hip=point.clone().addScaledVector(vec(Math.cos(facing),0,-Math.sin(facing)),run*.032*weight)
 hip.y+=.856-.064*weight+.052*run*run*weight
 for(const [i,foot] of feet.entries()){
  const x=hip.x+Math.cos(facing)*(i?1:-1)*.092-foot.p.x
  const z=hip.z-Math.sin(facing)*(i?1:-1)*.092-foot.p.z
  hip.y=Math.min(hip.y,foot.p.y+Math.sqrt(Math.max(.36,.811**2-x*x-z*z)))
 }
 const pose=basePose(hip,facing)
 pose.lean=.04+[.187,.118,.143,.162][r.rider%4]*weight
 pose.nod=(.029+.044*Math.cos(stride*Math.PI*2-.77))*weight
 // At left heel strike the right arm leads. Keep some elbow bend on the
 // passing beat, when the arms move fastest, instead of pumping both wrists.
 pose.swing=-Math.cos(stride*Math.PI-.191)*weight
 pose.bob=weight*(.83+.162*Math.cos(stride*Math.PI*2-.6))
 pose.twist=.163*pose.swing
 pose.weight=.049*run*weight
 pose.tilt=-.084*run*weight
 pose.look=-.58*pose.twist-side*.333*weight
 const seconds=(service.start+service.elapsed)/HZ
 acting(pose,r.rider,seconds,leaving?0:(1-ease(u,.65,.95)))
 const near=ease(t,.305,.4)
 const meet=doorPose(.4,side)
 pose.hip.lerp(meet.pose.hip,ease(t,.37,.4))
 pose.lean=T.MathUtils.lerp(pose.lean,meet.pose.lean,near)
 pose.nod=T.MathUtils.lerp(pose.nod,meet.pose.nod,near)
 pose.side=side
 pose.reach=ease(t,.325,.397)
 if(!leaving&&u<.22){
  const idle=waitingPose(service.bay,service.start+service.elapsed,r.rider,endless)
  const w=1-ease(u,0,.22)
  pose.hip.addScaledVector(vec(idle.hip.x,0,idle.hip.z).applyQuaternion(inverse),w)
  pose.nod+=idle.nod*w
  pose.wave=idle.wave*w
  pose.look+=idle.look*w
  pose.weight+=idle.weight*w
  pose.tilt+=idle.tilt*w
  pose.twist+=idle.twist*w
 }
 if(!leaving)greet(pose,cue,time/.78)
 articulate(r,basis,pose,feet)
}

// Narrow contact shadows beneath the boots prevent an overcast curb from
// reading as an airborne stride. They disappear before the feet enter the car.
function bootContact(scene:T.Scene){
 const bytes=new Uint8Array(32*32*4)
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const d=((x-15.5)**2+(y-15.5)**2)/250
  bytes.set([8,10,16,220*Math.max(0,1-d)**2],(y*32+x)*4)
 }
 const map=new T.DataTexture(bytes,32,32)
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 const geometry=new T.PlaneGeometry(.48,.64)
 const planes=[0,1].map(()=>{
  const m=new T.MeshBasicNodeMaterial({map,transparent:true,depthWrite:false})
  const shadow=new T.Mesh(geometry,m)
  shadow.visible=false;scene.add(shadow)
  return shadow
 })
 return {
  clear(){for(const p of planes)p.visible=false},
  update(r:PassengerRig,s:Service){
   r.root.updateMatrixWorld(true)
   for(const [i,foot] of [r.left.foot,r.right.foot].entries()){
    const center=foot.localToWorld(vec(0,-.053,-.05))
    const lift=Math.max(0,center.y-s.door.y)
    if(lift>.155)continue
    const q=foot.getWorldQuaternion(new T.Quaternion()),shadow=planes[i]
    shadow.position.set(center.x,s.door.y+.014,center.z)
    shadow.rotation.set(-Math.PI/2,yaw(vec(0,0,-1).applyQuaternion(q)),0,'YXZ')
    shadow.material.opacity=1-ease(lift,0,.16)
    shadow.visible=true
   }
  },
  dispose(){
   for(const m of planes){m.removeFromParent();m.material.dispose()}
   map.dispose();geometry.dispose()
  }
 }
}

/** A renderer-owned pose evaluation. Service decisions, motion clock and
 * available passengers all come from the same incoming Worker snapshot. */
export function createPassengers(scene:T.Scene,sedan:Sedan){
 const riders=new Map<number,PassengerRig>()
 let pending:number|undefined
 let next=-1
 const dropPrefetch=()=>{
  if(pending!==undefined){window.cancelIdleCallback(pending);pending=undefined}
 }
 // Render-only prefetch. Keep one upcoming actor warm instead of retaining
 // twelve skinned meshes in every world, including the small practice mode.
 function prefetch(i:number){
  if(i===next||typeof window==='undefined'||!window.requestIdleCallback)return
  dropPrefetch()
  next=i
  if(!riders.has(i))pending=window.requestIdleCallback(()=>{pending=undefined;ensure(i)})
 }
 function ensure(i:number){
  const found=riders.get(i)
  if(found)return found
  if(riders.size>=5){
   for(const [id,r] of riders){
    if(r.root.visible||id===0||id===next)continue
    riders.delete(id);r.dispose();break
   }
  }
  const r=createCast(i)
  riders.set(i,r)
  r.root.visible=false
  scene.add(r.root)
  return r
 }
 ensure(0)
 const shadows=bootContact(scene)
 let last:DoorSide|undefined
 function shut(){
  if(last)sedan.door?.(last,0)
  last=undefined
 }
 return {
  apply(frame:Snapshot){
   shadows.clear()
   for(const r of riders.values())r.root.visible=false
   const {hud,car}=frame,service=hud.service
   if(last&&last!==service?.side)shut()
   if(frame.mode!=='fare')return
   for(const person of hud.riders??[]){
    if(person.rider===service?.rider||person.rider===hud.rider)continue
    const rig=ensure(person.rider)
    rig.root.visible=true
    idle(rig,person.curb,person.bay,hud.tick,hud.endless)
   }
   const i=service?.rider??hud.rider
   if(i===undefined)return
   const rig=ensure(i)
   rig.root.visible=true
   if(hud.endless)prefetch((i+1)%12)
   const basis={p:vec().copy(car.p),q:new T.Quaternion().copy(car.q)}
   const t=service?clamp(service.phase==='boarding'?service.elapsed/service.duration:1-service.elapsed/service.duration):1
   const side=service?.side??hud.riderSide??-1
   if(service){
    last=side
    sedan.door?.(side,doorFraction(t))
    if(t<.4){
     walk(rig,basis,service,t,hud.endless,hud.plateauSeed)
     shadows.update(rig,service)
     return
    }
   }
   const {pose,feet}=doorPose(t,side,Math.sin(hud.tick/HZ*2.8))
   const glance=ease(t,.545,.608)*(1-ease(t,.63,.676))
   acting(pose,rig.rider,hud.tick/HZ,glance*.85)
   pose.blink=Math.max(pose.blink,ease(t,.658,.673)*(1-ease(t,.677,.701)))
   if(service?.phase==='boarding'){
    const cue=selectGreeting(i,service.bay,hud.plateauSeed)
    pose.reply=cue
    const glance=ease(t,.425,.51)*(1-ease(t,.547,.61))
    pose.look+=glance*cue[4]*side
    pose.nod+=glance*(cue[1]==='watch'?-.22:.093*Math.sin((t-.44)*Math.PI*cue[3]*7.4))
    // A brief glance to the driver after clearing the jamb. Return to the
    // moving idle before the last frame so that seat position never jumps.
    const settle=ease(t,.80,.87)*(1-ease(t,.92,1))
    pose.look-=side*(.17+Math.abs(cue[4])*.35)*settle
    pose.nod+=.065*settle*Math.sin((t-.8)*Math.PI*cue[3]*5)
    pose.tilt+=cue[4]*.11*settle
   }
   if(!service){
    pose.look+=.064*Math.sin(hud.tick/HZ*1.7)
    pose.tilt+=T.MathUtils.clamp(-car.omega.y*.064,-.105,.105)
    pose.nod+=T.MathUtils.clamp(car.omega.x*.048,-.12,.12)
   }
   articulate(rig,basis,pose,feet)
   if(service&&t<.745)shadows.update(rig,service)
  },
  dispose(){
   shut();dropPrefetch()
   shadows.dispose()
   riders.forEach(r=>r.dispose())
  }
 }
}
