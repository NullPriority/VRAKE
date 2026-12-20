import {neutral,type Actions,type Snapshot} from '../contracts'
export type Nav='back'|'menu'|'up'|'down'|'left'|'right'|'ok'|'graphics'|'restart'|'horn'
const keys:Record<string,Nav>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok'}
const bindings=['KeyA','KeyD','KeyW','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyI','KeyK','KeyQ','KeyE','Digit1','Digit2','Digit3','KeyT','KeyH','Space']
export function stick(x:number,y:number,dead=.12){
 const mag=Math.hypot(x,y)
 if(!Number.isFinite(mag)||mag<=dead)return [0,0]
 const s=(Math.min(1,mag)-dead)/(1-dead)/mag
 return [x*s,y*s]
}
export const trigger=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,(v-.02)/.98)):0
const bit=(n:number,i:number)=>!!(n&(1<<i))
const label=(id:string)=>/sony|dualshock|dualsense|playstation|054c/i.test(id)?'PlayStation':/xbox|xinput/i.test(id)?'Xbox':'Standard'
export class Adapter{
 private held=new Set<string>()
 private inhibit=new Set<string>()
 private edges=new Set<string>()
 private air=false
 private active=-1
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
 get family(){return this.glyphs==='Auto'?this.layout:this.glyphs}
 get buttons(){return !this.pad?['1','2','3','T','Esc']:this.family==='PlayStation'?['×','○','△','↓','Options']:this.family==='Xbox'?['A','B','Y','↓','Menu']:['↓','→','↑','D↓','Menu']}
 constructor(private driving:()=>boolean,private nav:(n:Nav)=>void){}
 connect(){
  window.addEventListener('gamepadconnected',()=>this.refresh())
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===this.active)this.release()})
  window.addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey)return
   const k=e.code,t=e.target as HTMLElement
   if(e.key==='Escape'){e.preventDefault();if(!e.repeat)this.nav('back');return}
   if(t instanceof HTMLInputElement&&['file','text'].includes(t.type)||t.isContentEditable)return
   if(k==='F2'){e.preventDefault();if(!e.repeat)this.nav('graphics');return}
   if(k==='KeyR'&&!(t instanceof HTMLInputElement)){if(!e.repeat)this.nav('restart');return}
   if(!this.driving()){
    if((t instanceof HTMLSelectElement||t instanceof HTMLInputElement)&&!this.pad)return
    if(keys[k]){e.preventDefault();if(!e.repeat||keys[k]!=='ok')this.nav(keys[k])}
    return
   }
   if(!bindings.includes(k))return
   e.preventDefault()
   if(!e.repeat)this.press(k)
  })
  window.addEventListener('keyup',e=>this.up(e.code))
  window.addEventListener('blur',()=>{this.focused=false;this.clear()})
  window.addEventListener('focus',()=>{this.focused=true;this.clear()})
  document.addEventListener('visibilitychange',()=>this.clear())
 }
 press(key:string){
  if(this.pad){this.clear();this.source='keyboard'}
  this.held.add(key);this.edges.add(key)
  if(key==='KeyH')this.nav('horn')
 }
 up(key:string){this.held.delete(key);this.inhibit.delete(key)}
 clear(){
  this.held.clear();this.inhibit.clear();this.edges.clear()
  this.air=false;this.last=0;this.armed=false;this.dir='';this.repeat=0
 }
 private release(){
  if(this.pad)this.clear()
  this.source='keyboard';this.active=-1;this.signature='';this.status='Controller disconnected · Keyboard ready'
 }
 refresh():Gamepad|null{
  try{return this.choose(navigator.getGamepads())}
  catch{this.release();this.status='Controller access unavailable';return null}
 }
 choose(slots:ReadonlyArray<Gamepad|null>):Gamepad|null{
  let good:Gamepad|undefined,foreign=false
  for(const g of slots){
   if(!g?.connected)continue
   if(g.mapping!=='standard'||g.buttons.length<16||g.axes.length<2||!g.axes.slice(0,2).every(x=>Number.isFinite(x)&&Math.abs(x)<=1)||!g.buttons.slice(0,16).every(b=>b&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1)){foreign=true;continue}
   if(!good||g.index===this.active)good=g
  }
  if(!good){
   if(this.active!==-1)this.release()
   if(foreign)this.status='Mapping needed · Use keyboard or a standard controller'
   return null
  }
  const sign=[good.index,good.id,good.buttons.length,good.axes.length].join('|')
  if(sign!==this.signature){
   this.release();this.active=good.index;this.signature=sign;this.layout=label(good.id)
   this.status=this.layout+' controller ready'
  }
  return good
 }
 sample(dt:number,air:boolean,g:Gamepad|null=this.refresh()):Actions{
  const a=neutral()
  if(!this.focused)return a
  let mask=0
  if(g){
   for(let i=0;i<16;i++)if(g.buttons[i].pressed||g.buttons[i].value>.52)mask|=1<<i
   const [x,y]=stick(g.axes[0],g.axes[1],this.deadzone)
   const brake=trigger(g.buttons[6].value),throttle=trigger(g.buttons[7].value)
   const rise=mask&~this.last;this.last=mask
   if(!this.armed){this.armed=!mask&&!x&&!y&&!brake&&!throttle}
   else if(!this.pad&&rise){
    this.clear();this.source='pad';return a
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
    if(bit(rise,10))this.nav('horn')
    return {steer:x,pitch:air?y*(this.inverse?-1:1):0,throttle,brake,roll:+bit(mask,5)- +bit(mask,4),handbrake:bit(mask,2),
     kick:bit(rise,0),clamp:bit(rise,1),trim:bit(rise,3),recover:bit(mask,13)}
   }
  }
  if(this.pad||!this.driving())return a
  if(air!==this.air){this.air=air;this.inhibit=air?new Set(this.held):new Set()}
  const held=(...keys:string[])=>+keys.some(k=>this.held.has(k))
  const fresh=(...keys:string[])=>+keys.some(k=>this.held.has(k)&&!this.inhibit.has(k))
  a.steer=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
  a.throttle=held('KeyW','ArrowUp')
  a.brake=held('KeyS','ArrowDown')
  a.pitch=air?(this.inverse?-1:1)*(this.dedicated?held('KeyK')-held('KeyI'):fresh('KeyS','ArrowDown')-fresh('KeyW','ArrowUp')):0
  a.roll=held('KeyE')-held('KeyQ')
  a.handbrake=!!held('Space');a.recover=!!held('KeyT')
  a.kick=this.edges.has('Digit1');a.clamp=this.edges.has('Digit2');a.trim=this.edges.has('Digit3')
  this.edges.clear()
  return a
 }
 poll(dt:number,f:Snapshot|null){return this.sample(dt,!!f?.car.airborne)}
}
