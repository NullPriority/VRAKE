import {Bindings} from './bindings'
import {neutral,type Actions,type Snapshot} from '../contracts'
import {load,save,normalize,Mapper,centered,identity,standard,type Profile} from './profile'
export type Nav='back'|'menu'|'up'|'down'|'left'|'right'|'ok'|'graphics'|'restart'|'horn'
const keys:Record<string,Nav>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok'}

export function stick(x:number,y:number,dead=.12){
 const mag=Math.hypot(x,y)
 if(!Number.isFinite(mag)||mag<=dead)return [0,0]
 const s=(Math.min(1,mag)-dead)/(1-dead)/mag
 return [x*s,y*s]
}
export const trigger=(v:number,zone=.02)=>Number.isFinite(v)?Math.max(0,Math.min(1,(v-zone)/(1-zone))):0
const bit=(n:number,i:number)=>!!(n&(1<<i))
const label=(id:string)=>/sony|dualshock|dualsense|playstation|054c/i.test(id)?'PlayStation':/xbox|xinput/i.test(id)?'Xbox':'Standard'
export class Adapter{
 readonly bindings=new Bindings()
 private held=new Set<string>()
 private inhibit=new Set<string>()
 private edges=new Set<string>()
 private air=false
 private roadX=0
 private inhibitRoll=0
 private previousRoadKeys=new Set<string>()
 private active=-1
 private fixed=false
 slots:Gamepad[]=[]
 raw:Gamepad|null=null
 mapped:Gamepad|null=null
 profile:Profile|null=null
 mode:'Auto'|'Keyboard'|'Controller'='Auto'
 testing=false
 mapper:Mapper|null=null
 message=''
 private wake=true
 private signature=''
 private last=0
 private armed=false
 private dir=''
 private repeat=0
 private source:'keyboard'|'pad'='keyboard'
 private focused=true
 status='Press a controller button to connect'
 layout='Standard'
 inverse=false
 dedicated=false
 deadzone=.12
 glyphs='Auto'
 get pad(){return this.source==='pad'}
 /** Independent view input, excluded from the normalized recording. */
 get look(){
  const g=this.raw
  if(!this.focused||!this.driving()||!this.armed||this.mode==='Keyboard'||this.testing||this.mapper||!g||g.mapping!=='standard'||g.axes.length<4)return {x:0,y:0}
  const [x,y]=stick(g.axes[2],g.axes[3],Math.max(.15,this.deadzone))
  return {x,y}
 }
 get device(){return this.active}
 get ready(){return this.armed}
 get feedback(){
  if(!this.mapped)return this.status
  if(this.mode==='Keyboard')return 'Keyboard selected · Controller idle'
  if(this.testing)return 'Input test · Press Menu or Esc to exit'
  if(!this.armed)return this.layout+' · Center the stick and release all controls'
  return this.pad?this.status:this.layout+' ready · Press a button or squeeze RT / R2'
 }
 get family(){return this.glyphs==='Auto'?this.layout:this.glyphs}
 get buttons(){return !this.pad?['1','2','3','T','Esc']:this.family==='PlayStation'?['×','○','△','↓','Options']:this.family==='Xbox'?['A','B','Y','↓','Menu']:['↓','→','↑','D↓','Menu']}
 private mapHold=0
 constructor(private driving:()=>boolean,private nav:(n:Nav)=>void,private zoom:(dir:1|-1)=>void=()=>{},private view:()=>void=()=>{}){}
 connect(){
  window.addEventListener('gamepadconnected',()=>this.refresh())
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===this.active)this.release()})
  window.addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey)return
   const k=e.code,t=e.target as HTMLElement
   if(this.bindings.pending){
    e.preventDefault();e.stopImmediatePropagation()
    if(!e.repeat)this.bindings.key(k)
    return
   }
   if(e.key==='Escape'){e.preventDefault();if(!e.repeat)this.nav('back');return}
   if(t instanceof HTMLInputElement&&['file','text'].includes(t.type)||t.isContentEditable)return
   if(k==='F2'){e.preventDefault();if(!e.repeat)this.nav('graphics');return}
   if(this.driving()&&['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(k)){
    e.preventDefault()
    if(!e.repeat)this.zoom(k==='Equal'||k==='NumpadAdd'?1:-1)
    return
   }
   if(k==='KeyR'&&!(t instanceof HTMLInputElement)){if(!e.repeat)this.nav('restart');return}
   if(!this.driving()){
    if((t instanceof HTMLSelectElement||t instanceof HTMLInputElement)&&!this.pad)return
    if(keys[k]){e.preventDefault();if(!e.repeat||keys[k]!=='ok')this.nav(keys[k])}
    return
   }
   if(!this.bindings.code(k))return
   e.preventDefault()
   if(!e.repeat)this.press(k)
  })
  window.addEventListener('keyup',e=>this.up(e.code))
  window.addEventListener('blur',()=>{this.focused=false;this.bindings.cancel();this.clear()})
  window.addEventListener('focus',()=>{this.focused=true;this.clear()})
  document.addEventListener('visibilitychange',()=>this.clear())
 }
 press(physical:string){
  const key=this.bindings.code(physical)
  if(!key)return
  if(this.mode==='Controller'&&this.mapped)return
  if(this.pad){this.clear();this.source='keyboard'}
  this.held.add(key);this.edges.add(key)
  if(key==='KeyC'&&this.driving())this.view()
  if(key==='KeyH')this.nav('horn')
 }
 up(physical:string){const key=this.bindings.code(physical)??physical;this.held.delete(key);this.inhibit.delete(key);this.previousRoadKeys.delete(key)}
 clear(){
  this.mapHold=0
  this.held.clear();this.inhibit.clear();this.edges.clear()
  this.previousRoadKeys.clear();this.roadX=this.inhibitRoll=0
  this.air=false;this.last=0;this.armed=false;this.dir='';this.repeat=0
 }
 private release(){
  if(this.pad||this.active!==-1)this.clear()
  this.raw=this.mapped=this.profile=this.mapper=null
  this.testing=false;this.fixed=false;this.wake=true
  this.source='keyboard';this.active=-1;this.signature='';this.status='Controller disconnected · Keyboard ready'
 }
 refresh():Gamepad|null{
  try{return this.choose(navigator.getGamepads())}
  catch{this.slots=[];this.release();this.status='Controller access unavailable · Open in a secure tab';return null}
 }
 choose(slots:ReadonlyArray<Gamepad|null>):Gamepad|null{
  this.slots=slots.filter((g):g is Gamepad=>!!g?.connected&&!!g.axes&&!!g.buttons)
  let good=this.slots.find(g=>g.index===this.active)
  if(!this.fixed&&!this.pad&&!this.testing&&!this.mapper){
   const awake=this.slots.find(g=>g.mapping==='standard'&&g.buttons.some(b=>b.pressed||b.value>.4))
   good=awake??(good?.mapping==='standard'?good:this.slots.find(g=>g.mapping==='standard')??good)
  }
  good??=this.slots[0]
  if(!good){
   if(this.active!==-1)this.release()
   return null
  }
  const sign=good.index+'/'+identity(good)
  if(sign!==this.signature){
   this.release();this.active=good.index;this.signature=sign;this.layout=label(good.id)
   this.profile=load(good);this.deadzone=this.profile?.deadzone??.12
  }
  this.raw=good
  const prev=this.mapped
  this.mapped=this.profile?normalize(good,this.profile):null
  if(!this.mapped){
   if(prev){this.source='keyboard';this.clear()}
   this.status=this.profile?'Incomplete gamepad input · Check Controls':'Mapping needed · Open Controls'
  }else this.status=this.layout+(this.profile?.custom?' custom':'')+' controller ready'
  return this.mapped
 }
 cycleDevice(){
  if(!this.slots.length)return
  const index=this.slots.findIndex(g=>g.index===this.active)
  this.release()
  this.active=this.slots[(index+1)%this.slots.length].index
  this.fixed=true;this.choose(this.slots);this.fixed=true
  if(this.mapped)this.setMode('Controller')
 }
 setMode(mode:Adapter['mode']){
  this.clear();this.mode=mode
  this.source=mode!=='Keyboard'&&!!this.mapped?'pad':'keyboard'
 }
 private apply(p:Profile|null,description:string){
  if(!this.raw)return
  this.profile=p;this.deadzone=p?.deadzone??.12
  this.mapped=p?normalize(this.raw,p):null
  this.message=description+(save(this.raw,p)?' · Saved locally':' · Session only')
  this.setMode(this.mode)
 }
 calibrate(){
  if(!this.raw||!this.profile){this.message='Map a controller first';return}
  const p=centered(this.raw,this.profile)
  if(!p){this.message='Release both triggers, buttons and sticks before calibration';return}
  this.apply(p,'Center measured')
 }
 tune(key:'deadzone'|'triggerZone',d:number){
  if(!this.profile)return
  const lo=key==='deadzone'?.04:0, hi=key==='deadzone'?.4:.2
  const n=Math.round((this.profile[key]+d*.02)*100)/100
  this.apply({...this.profile,[key]:n<lo?hi:n>hi?lo:n},'Deadzone changed')
 }
 reset(){
  this.bindings.reset()
  this.stopTest()
  this.glyphs='Auto';this.dedicated=this.inverse=false;this.mode='Auto'
  if(this.raw)this.apply(this.raw.mapping==='standard'?standard():null,'Controller reset')
 }
 startMapping(){
  if(!this.raw){this.message='Press a controller button first';return}
  this.testing=false;this.clear();this.mapper=new Mapper(this.raw)
 }
 finishMapping(){
  if(this.mapper){this.apply(this.mapper.profile,'Custom layout ready');this.mapper=null}
 }
 stopTest(){this.bindings.cancel();this.testing=false;this.mapper=null;this.clear();this.message=''}
 diagnostics(){
  return {mode:this.mode,source:this.source,armed:this.armed,profiles:this.slots.length,device:this.active,
   calibrated:!!this.profile?.custom,axes:this.mapped?.axes.slice(0,2),pedals:this.mapped?.buttons.slice(6,8).map(b=>b.value),
   airborne:this.air,rollHeldAtLaunch:this.inhibitRoll!==0||[...this.inhibit].some(k=>['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(k))}
 }
 /** Keep the wire axes physical. An on-road steer must not become a roll command at takeoff. */
 private padAxes(a:Actions,air:boolean,x:number,y:number,mask:number){
  if(!air){
   this.inhibitRoll=0;this.roadX=x
   a.steer=x
  }else{
   if(!this.air&&Math.abs(this.roadX)>.055)this.inhibitRoll=Math.sign(this.roadX)
   if(Math.abs(x)<.055||Math.sign(x)!==this.inhibitRoll)this.inhibitRoll=0
   a.roll=this.inhibitRoll?0:x
   a.steer=+bit(mask,5)- +bit(mask,4)
   a.pitch=y*(this.inverse?-1:1)
  }
  this.air=air
  return a
 }
 sample(dt:number,air:boolean,g:Gamepad|null=this.refresh()):Actions{
  const a=neutral()
  if(!this.focused)return a
  if(this.mapper&&this.raw){if(this.mapper.read(this.raw))this.finishMapping();return a}
  if(this.testing){
   if(g?.buttons[9].pressed)this.stopTest()
   return a
  }
  let mask=0
  if(g){
   for(let i=0;i<16;i++)if(g.buttons[i].pressed||g.buttons[i].value>.52)mask|=1<<i
   if(!this.profile?.custom&&this.raw?.mapping==='standard'&&this.raw.buttons[11]?.pressed)mask|=1<<11
   const [x,y]=stick(g.axes[0],g.axes[1],this.deadzone)
   const zone=this.profile?.triggerZone??.02
   if(this.bindings.pending){
    this.bindings.pad(mask);this.armed=false;this.last=mask
    return a
   }
   const road=this.driving()
   if(road)mask=this.bindings.mask(mask)
   const brake=trigger(g.buttons[road?this.bindings.physical(6):6].value,zone)
   const throttle=trigger(g.buttons[road?this.bindings.physical(7):7].value,zone)
   const rise=mask&~this.last;this.last=mask
   if(this.armed&&bit(rise,11)&&this.driving()&&this.mode!=='Keyboard')this.view()
   if(this.wake){
    this.wake=false
    if(this.mode==='Controller'||this.mode==='Auto'&&(mask||throttle>.08||brake>.08)){
     this.clear();this.source='pad'
    }
   }
   if(!this.armed){this.armed=!mask&&!x&&!y&&!brake&&!throttle}
   else if(!this.pad&&this.mode!=='Keyboard'&&(rise||throttle>.08||brake>.08)){
    this.clear();this.source='pad'
    // A fresh trigger squeeze can drive immediately, but never consumes a tool.
    if(!(mask&~192)&&(throttle>.08||brake>.08)&&this.driving()){
     this.armed=true;this.last=mask
     return this.padAxes({...a,throttle,brake},air,x,y,mask)
    }
    return a
   }else if(this.pad){
    if(bit(rise,9)){this.nav('menu');return a}
    if(!this.driving()){
     const dir=bit(mask,12)||y<-.5?'up':bit(mask,13)||y>.5?'down':bit(mask,14)||x<-.5?'left':bit(mask,15)||x>.5?'right':''
     this.repeat-=dt
     if(bit(rise,1))this.nav('back')
     else if(bit(rise,0))this.nav('ok')
     else if(dir&&(dir!==this.dir||this.repeat<=0)){
      this.repeat=dir===this.dir?.09:.38
      this.nav(dir)
     }
     this.dir=dir
     return a
    }
    if(bit(rise,12))this.zoom(1)
    if(bit(mask,13))this.mapHold+=dt
    else if(this.mapHold>0){
     if(this.mapHold<.4)this.zoom(-1)
     this.mapHold=0
    }
    if(bit(rise,10))this.nav('horn')
    return this.padAxes({...a,throttle,brake,handbrake:bit(mask,2),
     kick:bit(rise,0),clamp:bit(rise,1),trim:bit(rise,3),recover:bit(mask,13)},air,x,y,mask)
   }
  }
  if(this.pad||!this.driving())return a
  if(air!==this.air){
   this.air=air
   this.inhibit.clear()
   if(air)for(const key of this.previousRoadKeys)this.inhibit.add(key)
  }
  if(!air){
   this.previousRoadKeys.clear()
   for(const k of this.held)this.previousRoadKeys.add(k)
  }
  const held=(...keys:string[])=>+keys.some(k=>this.held.has(k))
  const fresh=(...keys:string[])=>+keys.some(k=>this.held.has(k)&&!this.inhibit.has(k))
  a.steer=air?held('KeyE')-held('KeyQ'):held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
  a.throttle=held('KeyW','ArrowUp')*(!air&&held('ShiftLeft','ShiftRight')?.45:1)
  a.brake=held('KeyS','ArrowDown')
  a.pitch=air?(this.inverse?-1:1)*(this.dedicated?held('KeyK')-held('KeyI'):fresh('KeyS','ArrowDown')-fresh('KeyW','ArrowUp')):0
  a.roll=air?fresh('ArrowRight','KeyD')-fresh('ArrowLeft','KeyA'):0
  a.handbrake=!!held('Space','KeyX');a.recover=!!held('KeyT')
  a.kick=this.edges.has('Digit1');a.clamp=this.edges.has('Digit2');a.trim=this.edges.has('Digit3')
  this.edges.clear()
  return a
 }
 poll(dt:number,f:Snapshot|null){
  const a=this.sample(dt,!!f?.car.airborne)
  // Legacy lab/practice recordings retain their original three buttons.
  if(f?.hud.endless||f?.mode==='descent')a.clamp=a.trim=false
  return a
 }
}
