import {PhoneDrive,attitude,type Control} from './drive'
import {neutral,type Actions,type Snapshot} from '../contracts'
import type {Screen} from '../presentation'
import './phone.css'

export function phoneLayout(){
 const setting=new URLSearchParams(location.search).get('mobile')
 return setting!==null?setting!=='0':navigator.maxTouchPoints>0&&
   (matchMedia('(pointer: coarse)').matches||matchMedia('(hover: none)').matches)
}

const icon=(path:string)=>'<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4">'+path+'</svg>'
const brake=icon('<circle cx="16" cy="16" r="9"/><path d="M6 6Q-3 16 6 26M26 6Q35 16 26 26M16 11V17M16 21v.1"/>')
const gas=icon('<path d="M6 17 16 7l10 10M6 26l10-10 10 10"/>')
const boost=icon('<path fill="currentColor" stroke="none" d="M18 1 5 19h9l-2 12 15-19h-9l4-11z"/>')
const pause=icon('<path stroke-width="5" d="M11 8v16m10-16v16"/>')
const phone=icon('<rect x="2" y="7" width="28" height="18" rx="3"/><path d="M6 14v4M13 16h10m-3-3 3 3-3 3"/>')
const finger=icon('<path d="M12 18V7a2.5 2.5 0 1 1 5 0v7l8 2q3 1 2 6l-2 7H12L5 19c-1.5-3 2-5 4-3l3 4M3 10V4h5M23 4h6v6"/>')
const markup=`
<button type=button class="ph-pause" aria-label="Pause game">${pause}</button>
<div class="ph-drive">
 <div class="ph-stick" data-phone="stick" aria-hidden="true"><i></i></div>
 <button type=button data-phone="brake" aria-label="Handbrake">${brake}<b>Handbrake</b></button>
 <button type=button data-phone="boost" aria-label="Boost"><span>${boost}<b>Boost</b></span></button>
 <button type=button data-phone="gas" aria-label="Gas. Slide down for brake or reverse">${gas}<b>Gas</b><small>↓ Brake</small></button>
 <div class="ph-trim"><i></i><span></span></div>
</div>`
const panel=`
<div class="ph-overline"><i></i> VRAKE <span>/</span> Phone controls</div>
<h2>Choose steering</h2>
<div class="ph-choices"><button type=button data-steering="tilt">${phone}<span>Tilt<small>Turn your phone</small></span></button>
<button type=button data-steering="touch">${finger}<span>Touch<small>Drag on the left</small></span></button></div>
<div class="ph-meter" hidden><i></i></div>
<p role=status></p>
<label>Sensitivity <input type=range min="65" max="160" step="5" value="100" aria-label="Steering sensitivity"><output>100%</output></label>
<div class="ph-help"><span>${gas} Hold Gas <em>↓ Brake</em></span><span>${brake} Drift <em>Hold to right car</em></span><span>${boost} Boost <em>Tap on road</em></span></div>
<div class="ph-confirm"><button type=button data-phone-back>Back</button><button type=button data-phone-start>Drive</button></div>`

type MotionAPI=typeof DeviceOrientationEvent&{requestPermission?:()=>Promise<PermissionState>}
const rotation=()=>screen.orientation?.angle??(window as Window&{orientation?:number}).orientation??0

export class PhoneControls{
 readonly drive=new PhoneDrive()
 readonly root=document.createElement('div')
 private sheet=document.createElement('dialog')
 private active=false
 private replay=false
 private configured=false
 private request=0
 private watching=false
 private sensorReady=false
 private angle=0
 private timer=0
 private source='touch'
 private command:Actions=neutral()
 private surface:HTMLElement
 private pedal:HTMLElement
 private booster:HTMLElement
 private lock:HTMLElement
 private stick:HTMLElement
 private meter:HTMLElement
 private message:HTMLElement
 private start:HTMLButtonElement
 private direction=1
 private zoomIndex=2
 private paused=false
 get blocked(){return this.sheet.open}
 get driving(){return this.active&&!this.paused&&!this.replay&&!this.blocked}
 get name(){return this.drive.mode==='tilt'?'Tilt':'Touch'}
 constructor(private app:HTMLElement,private pause:()=>void,private home:()=>void,private zoom:(d:1|-1)=>void){
  app.classList.add('phone')
  this.root.className='ph-layer'
  this.root.innerHTML=markup
  this.root.hidden=true
  this.sheet.className='ph-sheet'
  this.sheet.setAttribute('aria-label','Phone controls')
  this.sheet.innerHTML=panel
  app.append(this.root,this.sheet)
  const el=(selector:string)=>this.root.querySelector<HTMLElement>(selector)!
  this.surface=el('.ph-drive')
  this.pedal=el('[data-phone=gas]')
  this.lock=el('[data-phone=brake]')
  this.booster=el('[data-phone=boost]')
  this.stick=el('.ph-stick')
  this.meter=this.sheet.querySelector<HTMLElement>('.ph-meter')!
  this.message=this.sheet.querySelector('p')!
  this.start=this.sheet.querySelector<HTMLButtonElement>('[data-phone-start]')!
  el('.ph-pause').onclick=this.pause
  const range=this.sheet.querySelector('input')!
  try{
   const gain=Number(localStorage.getItem('vrake.touch.gain'))
   if(gain>=65&&gain<=160)range.value=String(gain)
   if(localStorage.getItem('vrake.touch.mode')==='touch')this.configured=true
  }catch{}
  const tune=()=>{
   this.drive.sensitivity=Number(range.value)/100
   this.sheet.querySelector('output')!.value=range.value+'%'
  }
  tune();range.oninput=tune
  this.sheet.querySelector<HTMLButtonElement>('[data-steering=tilt]')!.onclick=()=>void this.tilt()
  this.sheet.querySelector<HTMLButtonElement>('[data-steering=touch]')!.onclick=()=>this.touch()
  this.start.onclick=()=>{
   if(this.source==='ask'){void this.tilt();return}
   if(this.source==='tilt'&&!this.drive.calibrate(performance.now())){
    this.message.textContent='Move your phone slightly, then set your center.'
    return
   }
   this.drive.mode=this.source==='tilt'?'tilt':'touch'
   this.configured=true
   try{
    localStorage.setItem('vrake.touch.gain',range.value)
    localStorage.setItem('vrake.touch.mode',this.drive.mode)
   }catch{}
   this.close()
  }
  const back=()=>{
   const goHome=this.active&&!this.configured
   this.close()
   if(goHome)this.home()
  }
  this.sheet.querySelector<HTMLButtonElement>('[data-phone-back]')!.onclick=back
  this.sheet.oncancel=e=>{e.preventDefault();back()}
  this.surface.onpointerdown=e=>{
   if(!this.driving||e.button!==0)return
   const target=(e.target as Element).closest<HTMLElement>('[data-phone]')
   const kind=target?.dataset.phone as Control|undefined
   if(!target||!kind)return
   const size=Math.min(92,Math.max(57,Math.min(innerWidth,innerHeight)*.18))
   if(!this.drive.down(e.pointerId,kind,e.clientX,e.clientY,size))return
   e.preventDefault()
   target.setPointerCapture(e.pointerId)
   target.classList.add('pressed')
   if(kind==='stick'){
    this.stick.style.setProperty('--px',e.clientX+'px')
    this.stick.style.setProperty('--py',e.clientY+'px')
   }
  }
  this.surface.onpointermove=e=>{
   if(!this.driving)return
   this.drive.move(e.pointerId,e.clientX,e.clientY)
  }
  const end=(e:PointerEvent)=>{
   this.drive.up(e.pointerId)
   for(const b of this.surface.querySelectorAll<HTMLElement>('[data-phone]')){
    if(!this.drive.has(b.dataset.phone as Control))b.classList.remove('pressed')
   }
  }
  this.surface.onpointerup=this.surface.onpointercancel=this.surface.onlostpointercapture=end
  this.surface.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('blur',()=>this.clear())
  document.addEventListener('visibilitychange',()=>this.clear())
  const rotated=()=>{
   if(this.angle===rotation())return
   this.angle=rotation()
   this.clear()
   if(!this.watching)return
   this.drive.forget()
   this.configured=false
   if(this.driving)this.open(true)
   else if(this.blocked)this.listen()
  }
  screen.orientation?.addEventListener?.('change',rotated)
  window.addEventListener('orientationchange',rotated)
  window.addEventListener('resize',rotated)
  const map=app.querySelector<HTMLElement>('.vr-map')
  if(map){
   map.setAttribute('aria-label','Tap to change map zoom')
   // The map is also part of the left thumb's travel. Distinguish a
   // quick zoom tap from steering without waiting to start the turn.
   let mapFinger=-1,x=0,y=0,moved=false
   map.onpointerdown=e=>{
    if(!this.driving||e.button!==0||mapFinger>=0)return
    e.preventDefault()
    mapFinger=e.pointerId;x=e.clientX;y=e.clientY;moved=false
    map.setPointerCapture(mapFinger)
    if(this.drive.mode==='touch')this.drive.down(mapFinger,'stick',x,y,Math.min(92,Math.max(57,Math.min(innerWidth,innerHeight)*.18)))
   }
   map.onpointermove=e=>{
    if(mapFinger!==e.pointerId)return
    if(Math.hypot(e.clientX-x,e.clientY-y)>7)moved=true
    if(moved)this.drive.move(mapFinger,e.clientX,e.clientY)
   }
   map.onlostpointercapture=map.onpointerup=map.onpointercancel=e=>{
    if(mapFinger!==e.pointerId)return
    this.drive.up(mapFinger)
    mapFinger=-1
    if(!this.driving||moved||e.type!=='pointerup')return
    if(this.zoomIndex===5)this.direction=-1
    if(this.zoomIndex===0)this.direction=1
    this.zoom(this.direction as 1|-1);this.zoomIndex+=this.direction
   }
  }
 }
 private stop(){
  clearTimeout(this.timer)
  this.request++
  window.removeEventListener('deviceorientation',this.observe)
  this.watching=false
 }
 private observe=(e:DeviceOrientationEvent)=>{
  const value=attitude(e.beta,e.gamma,this.angle)
  if(!value)return
  this.drive.read(value,performance.now())
  if(this.blocked&&this.source==='tilt'){
   this.meter.style.setProperty('--lean',Math.max(-47,Math.min(47,value.lean*1.45))+'%')
   if(!this.sensorReady){
    this.sensorReady=true
    clearTimeout(this.timer)
    this.meter.hidden=false
    this.message.textContent='Hold your phone in a comfortable driving position. This will be straight ahead.'
    this.start.disabled=false
   }
  }
 }
 private listen(){
  this.stop()
  this.source='tilt'
  this.angle=rotation()
  this.watching=true
  this.sensorReady=false
  this.sync()
  window.addEventListener('deviceorientation',this.observe)
  this.timer=window.setTimeout(()=>this.touch('No motion signal. Use Touch or try Tilt again.'),2300)
 }
 private async tilt(){
  const api=window.DeviceOrientationEvent as MotionAPI|undefined
  if(!window.isSecureContext||!api){this.touch('Tilt is unavailable here. Touch steering is ready.');return}
  if(this.watching){this.listen();return}
  const request=++this.request
  this.source='tilt'
  this.sensorReady=false
  this.sync()
  try{
   // Ask only inside the driver's tap. Raw attitudes stay in this tab.
   const grant=api.requestPermission?await api.requestPermission():'granted'
   if(request!==this.request||!this.blocked)return
   if(grant!=='granted'){this.touch('Motion access was declined. Touch steering is ready.');return}
   this.listen()
  }catch{if(request===this.request)this.touch('Could not enable motion. Touch steering is ready.')}
 }
 private touch(note=''){
  this.stop()
  this.source='touch'
  this.sync()
  if(note)this.message.textContent=note
 }
 private sync(){
  const tilt=this.source==='tilt'
  this.meter.hidden=!tilt||!this.sensorReady
  this.start.disabled=tilt&&!this.sensorReady
  this.start.textContent=(tilt?'Center & ':'')+(this.active?'Drive':'Save')
  this.message.textContent=tilt?'Waiting for motion…':'Drag on the left to steer. In the air, drag to roll and pitch. Slide Gas sideways to yaw.'
  for(const b of this.sheet.querySelectorAll<HTMLElement>('[data-steering]'))b.setAttribute('aria-pressed',String(this.source===b.dataset.steering))
 }
 open(rotated=false){
  if(this.blocked)return
  this.clear()
  this.source=this.drive.mode
  this.sheet.showModal()
  this.refresh()
  if(this.drive.mode==='tilt'&&this.watching)this.listen()
  else{
   this.touch()
   if(!this.configured){
    this.source='ask'
    this.sheet.querySelector('[data-steering=touch]')!.setAttribute('aria-pressed','false')
    this.start.textContent='Enable tilt'
    this.message.textContent='Tilt to steer, or choose Touch to drive with your left thumb. Landscape gives the widest view.'
   }
  }
  if(rotated)this.message.textContent='Screen rotated. Hold steady and set a new center.'
 }
 private close(){
  this.clear()
  this.sheet.close()
  if(this.drive.mode==='touch'){this.stop();this.drive.forget()}
  else if(!this.watching){
   // A cancelled edit must not leave the previously selected tilt driver disconnected.
   this.angle=rotation()
   this.watching=true
   window.addEventListener('deviceorientation',this.observe)
  }
  this.refresh()
 }
 private refresh(){
  this.app.dataset.steering=this.drive.mode
  this.root.hidden=!this.active||this.blocked||this.paused
  this.surface.hidden=!this.driving
  this.app.classList.toggle('phone-driving',this.driving)
  this.app.classList.toggle('phone-config',this.blocked)
 }
 clear(){
  this.drive.clear()
  this.command=neutral()
  for(const b of this.surface.querySelectorAll('.pressed'))b.classList.remove('pressed')
  this.pedal.classList.remove('braking')
 }
 screen(active:Screen,playback:boolean){
  this.clear()
  this.active=active==='driving'
  this.replay=playback
  if(!this.active&&this.blocked)this.close()
  this.refresh()
  if(this.driving&&!this.configured)this.open()
 }
 panel(open:boolean){
  this.clear();this.paused=open;this.refresh()
  if(this.driving&&!this.configured)this.open(true)
 }
 poll(dt:number,f:Snapshot|null,a:Actions,pad:boolean){
  if(!f||!this.driving)return this.blocked?neutral():a
  const c=f.car,tip=c.roof||!c.airborne&&(1-2*(c.q.x*c.q.x+c.q.z*c.q.z)<.44||
   !!c.recovery||!!c.blocked&&c.speed<2.8&&(f.hud.endless||f.mode==='descent')===true)
  const cmd=this.drive.sample(dt,performance.now(),c.airborne,tip)
  const take=this.drive.count||cmd.kick||!pad&&!Object.values(a).some(Boolean)
  if(!take)return a
  this.command=cmd
  return cmd
 }
 draw(f:Snapshot){
  if(!this.driving)return
  const c=f.car
  const ready=c.tools.kick,charge=c.boostCharge??Number(ready)
  this.booster.style.setProperty('--charge',charge*360+'deg')
  this.booster.dataset.ready=String(ready)
  this.label(this.booster,ready?'Boost':c.boostCharge!=null?Math.floor(100*charge)+'%':'Spent')
  const braking=this.drive.pedal<0
  this.pedal.classList.toggle('braking',braking)
  this.label(this.pedal,braking?c.reverse?'Reverse':'Brake':'Gas')
  this.label(this.lock,c.roof?'Right car':c.speed<2.8&&c.blocked&&(f.hud.endless||f.mode==='descent')?'Push off':c.recovery?'Right car':'Handbrake')
  this.surface.style.setProperty('--turn',String(this.drive.x))
  this.surface.style.setProperty('--pitch',String(this.drive.y))
  this.surface.dataset.air=String(c.airborne)
  const status=this.surface.querySelector('.ph-trim span')!
  const hint=c.airborne?'Air · Gas ↔ yaw':this.name==='Tilt'?(this.drive.valid(performance.now())?'Tilt':'No tilt · Pause'):'Drag to steer'
  if(status.textContent!==hint)status.textContent=hint
 }
 private label(button:HTMLElement,text:string){
  const target=button.querySelector('b')!
  if(target.textContent!==text)target.textContent=text
 }
 info(){return {mode:this.drive.mode,setup:this.blocked,fingers:this.drive.count,valid:this.drive.valid(performance.now()),action:{...this.command}}}
}
