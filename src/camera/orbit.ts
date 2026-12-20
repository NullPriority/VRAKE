import {MathUtils,Vector3} from 'three/webgpu'

const {clamp}=MathUtils
const wrap=(r:number)=>Math.atan2(Math.sin(r),Math.cos(r))
export type Look={x:number;y:number}

/** Presentation-only orbit around the stabilized centre of the sedan. Angles
 * are relative to the live camera so a moving car can turn beneath the view. */
export class Orbit{
 locked=false
 private waitForCentre=false
 toggle(){
  this.locked=!this.locked
  if(this.locked){
   this.goalYaw=this.yaw;this.goalPitch=this.pitch
  }else{
   this.hold=0;this.goalYaw=this.goalPitch=0;this.stickReturn=true
   this.waitForCentre=true
  }
  return this.locked
 }
 private goalYaw=0
 private goalPitch=0
 private hold=0
 private dragging=false
 private stickReturn=false
 private centre=new Vector3()
 yaw=0
 pitch=0
 weight=0
 reset(){
  this.goalYaw=this.goalPitch=this.yaw=this.pitch=this.weight=this.hold=0
  this.locked=false;this.waitForCentre=false
  this.dragging=this.stickReturn=false
 }
 private move(yaw:number,pitch:number){
  this.goalYaw=wrap(this.goalYaw-yaw)
  this.goalPitch=clamp(this.goalPitch+pitch,-.88,1.05)
  this.hold=1.24
 }
 /** Pass pointer travel as fractions of the viewport, independent of pixel ratio. */
 drag(dx:number,dy:number){
  if(this.locked||!dx&&!dy)return
  this.dragging=true
  this.stickReturn=false
  this.move(dx*2*Math.PI,dy*1.97)
 }
 release(){this.dragging=false}
 step(dt:number,stick?:Look){
  if(dt<=0||this.locked)return
  if(this.waitForCentre){
   if(!stick||!stick.x&&!stick.y)this.waitForCentre=false
   stick=undefined
  }
  if(!this.dragging){
   if(stick&&(stick.x||stick.y)){
    this.move(stick.x*dt*3.1,stick.y*dt*1.62)
    // Stick release should immediately restore sight of the next turn.
    // Keep just enough dead time to absorb a stick passing through centre.
    this.hold=.075
    this.stickReturn=true
   }
   else this.hold=Math.max(0,this.hold-dt)
  }
  if(!this.hold)this.goalYaw=this.goalPitch=0
  const rate=this.hold?32:this.stickReturn?8.8:6,limit=(this.hold?12:this.stickReturn?4.45:3.55)*dt
  const gain=1-Math.exp(-rate*dt)
  this.yaw=wrap(this.yaw+clamp(wrap(this.goalYaw-this.yaw)*gain,-limit,limit))
  this.pitch+=(this.goalPitch-this.pitch)*gain
  // Keep the car centred until the eye has swung back behind it. A simple
  // click to activate sound has no effect on the camera.
  const aim=this.hold?1:Math.min(1,Math.hypot(this.yaw,this.pitch)*1.55)
  this.weight+=(aim-this.weight)*(1-Math.exp(-dt*11))
  if(!this.hold&&this.weight<.0001&&!this.waitForCentre)this.reset()
 }
 apply(actor:Vector3,eye:Vector3,look:Vector3){
  if(!this.weight)return
  const centre=this.centre.copy(actor)
  centre.y+=.73
  const x=eye.x-centre.x,y=eye.y-centre.y,z=eye.z-centre.z
  const radius=Math.hypot(x,y,z),azimuth=Math.atan2(x,z)+this.yaw
  const elevation=Math.atan2(y,Math.hypot(x,z))
  const tilt=clamp(elevation+this.pitch,Math.min(elevation,-.025),1.17)
  const range=Math.cos(tilt)*radius
  eye.set(Math.sin(azimuth)*range,radius*Math.sin(tilt),Math.cos(azimuth)*range).add(centre)
  look.lerp(centre,this.weight)
 }
}

/** Keep capture through a drag off the canvas, and cancel cleanly on menus,
 * lost focus or a pointer cancellation. This never locks the mouse cursor. */
export function bindOrbit(canvas:HTMLCanvasElement,orbit:Orbit,enabled:()=>boolean){
 let id=-1,x=0,y=0
 const end=()=>{
  const old=id
  id=-1
  if(old!==-1&&canvas.hasPointerCapture(old))canvas.releasePointerCapture(old)
  orbit.release()
  canvas.style.cursor=''
 }
 canvas.addEventListener('pointerdown',e=>{
  if(id!==-1||!enabled()||e.button!==0||!e.isPrimary)return
  id=e.pointerId;x=e.clientX;y=e.clientY
  canvas.setPointerCapture(id)
  canvas.style.cursor='grabbing'
 })
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==id)return
  if(!enabled()||!(e.buttons&1)){end();return}
  orbit.drag((e.clientX-x)/Math.max(1,canvas.clientWidth),(e.clientY-y)/Math.max(1,canvas.clientHeight))
  x=e.clientX;y=e.clientY
 })
 for(const event of ['pointerup','pointercancel','lostpointercapture'] as const){
  canvas.addEventListener(event,e=>{if(e.pointerId===id)end()})
 }
 window.addEventListener('blur',end)
 return end
}
