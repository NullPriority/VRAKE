import type {Screen,Callbacks} from '../presentation'
import {HZ,type Mode,type Snapshot,type DistrictTheme} from '../contracts'
import type {Adapter,Nav} from '../input'
import './menu.css'
import {racingEnabled,setRacingEnabled} from '../plateau/racing'
import {DRIVERS} from '../drivers/roster'
import type {Haptics} from '../input/haptics'
import {padConsole,calibrator,showPad,bindingPanel} from './inputs'
import {bodyReport} from './hud'

const logo=`<svg viewBox="0 0 490 95" role="img" aria-label="VRAKE" class="vr-logo">
<g transform="translate(22,4) skewX(-14)" fill="currentColor" fill-rule="evenodd">
<path fill="#ff702b" d="M0 0H29L44 55 61 0H92L58 86H27Z"/>
<path d="M95 0H166L179 13V45L165 57H157L182 86H147L127 59H122V86H95ZM122 20V39H148L152 35V24L148 20Z"/>
<path d="M180 86L214 0H252L283 86H253L248 70H216L211 86ZM222 50H242L233 21Z"/>
<path d="M288 0H315V32H322L347 0H381L345 41 382 86H346L322 54H315V86H288Z"/>
<path d="M385 0H465V21H412V32H459V52H412V65H465V86H385Z"/>
</g></svg>`
const shapes={
 descent:'<path d="M4 21V3M4 5C10 1 13 9 20 4V14C13 19 10 11 4 15"/><path d="M5 10Q9 7 13 10T20 9M12 5V15"/>',
 fare:'<path d="M3 13L6 7H18L21 13V18H3ZM3 13H21M6 16H8M16 16H18M10 4H14M5 18V21M19 18V21"/>',
 yard:'<path d="M3 19H21M6 19L10 4H14L18 19M8 11H16M7 15H17"/>',
 pad:'<path d="M8 6H16Q20 6 21 15T15 16H9Q1 23 3 15T8 6ZM6 11H10M8 9V13M17 10H18M15 12H16"/>',
 display:'<path d="M2 4H22V17H2ZM8 21H16M12 17V21M6 13L10 9 14 12 18 8"/>',
 tune:'<path d="M2 7H7M12 7H22M2 17H13M18 17H22"/><circle cx="9" cy="7" r="2.6"/><circle cx="15" cy="17" r="2.6"/>',
 volume:'<path d="M4 9H8L13 5V19L8 15H4ZM16 8Q20 12 16 16M19 5Q25 12 19 19"/>',
 quiet:'<path d="M4 9H8L13 5V19L8 15H4ZM16 9L22 15M16 15L22 9"/>',
 arrow:'<path d="M4 12H20M13 5L20 12 13 19"/>',
}
const icon=(key:keyof typeof shapes)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+shapes[key]+'</svg>'
const modeNames={descent:'Daily Descent',fare:'Fare Frenzy',yard:'Driving Yard'}
const maps:DistrictTheme[]=['city','dirt','snow']
const names={city:'Harbor Heights',dirt:'Copper Gulch',snow:'Frostline'}
const terrain={city:'Tarmac',dirt:'Dirt',snow:'Snow'}
const tile=(mode:Mode,hint:string)=>`<button data-play="${mode}" class="vr-mode">${icon(mode)}<span>${modeNames[mode]}<small>${hint}</small></span>${icon('arrow')}</button>`
const simple=(id:string,label:string)=>`<button data-go="${id}" class="vr-choice">${label}${icon('arrow')}</button>`
type Drive='awd'|'rwd'
const driveCard=(drive:Drive,caption:string)=>`<button data-drive="${drive}" aria-pressed="false">
 <svg viewBox="0 0 32 46" aria-hidden="true">
  <path d="M6 9H26M16 9V37M6 37H26" stroke="#91aeba"/>
  <path d="M6 3V15M26 3V15" stroke-width="8" stroke="${drive==='awd'?'currentColor':'#648294'}"/>
  <path d="M6 31V43M26 31V43" stroke-width="8"/>
 </svg><span><b>${drive.toUpperCase()}</b>${caption}</span>
</button>`
const garage=`<div class="vr-sheet vr-garage"><section aria-labelledby="vr-setup">
 <div class="vr-eyebrow"><i></i>04 <b>/</b> Strake S4</div>
 <h2 id="vr-setup">Streets &amp; car</h2>
 <h3>Fare map</h3>
 <div class="vr-locations">${maps.map(id=>`<button data-map="${id}" aria-pressed="false"><b>${names[id]}</b><small>${terrain[id]}</small></button>`).join('')}</div>
 <div class="vr-shift"><button data-layout="plateau" aria-pressed="false"><b>Plateau</b>Three paths · one stop</button><button data-layout="classic" aria-pressed="false"><b>Classic</b>Separate destinations</button></div>
 <div class="vr-shift"><button data-shift="timed" aria-pressed="false"><b>Timed shift</b>90s · +40s → +20s</button><button data-shift="free" aria-pressed="false"><b>Sandbox</b>Unlimited time</button></div>
 <h3>Drive class</h3>
 <div class="vr-drives">${driveCard('awd','All wheels · Grip')}${driveCard('rwd','Rear wheels · Drift')}</div>
 <h3><label for="vr-seed">City &amp; traffic seed</label></h3>
 <div class="vr-seeds">
  <button data-go="less" aria-label="Decrease seed">−</button>
  <input id="vr-seed" inputmode="numeric" type="text" pattern="[0-9]{1,6}" required maxlength="6" aria-describedby="vr-seed-help">
  <button data-go="more" aria-label="Increase seed">+</button>
  <button data-go="shuffle">Shuffle</button>
 </div>
 <p id="vr-seed-help">Choose 0–999999. Shuffle for new streets. Reuse a seed to race again.</p>
 <div class="vr-confirm">${simple('apply','Apply')}<button data-go="back">Cancel</button></div>
</section></div>`
const instructions=`<div class="vr-instructions"><h2>Controls</h2><span data-controller></span>
<h3>Default layout</h3><table><thead><tr><th>Action<th>Keyboard<th>Xbox<th>PlayStation</tr></thead><tbody>`+
[['Steer / air roll¹','A D','LS','LS'],['Drive','W','RT','R2'],['Brake / reverse','S','LT','L2'],['Handbrake','Space / X','X','Square'],['Air pitch','W S¹','LS','LS'],['Air yaw','Q E','LB RB','L1 R1'],['Boost','1','A','Cross'],['Recovery','Hold T','D-pad ↓','D-pad ↓'],['Horn','H','L3','L3'],['Hold / reset view','C','RS click','R3'],['Menu','Esc','Menu','Options']].map(row=>'<tr>'+row.map(k=>'<td>'+k+'</td>').join('')+'</tr>').join('')+
`</tbody></table><p>¹ Center the stick or release the keys at takeoff. Steer to roll, press W or S again to pitch, and yaw with Q / E or the bumpers. Match the road angle for a clean landing.</p>
<p>RWD · Turn in and squeeze the throttle to break rear grip. Ease off and countersteer to catch the slide. Tap the handbrake to scrub speed on tighter entries, then release and feed power back in. Use Shift + W for partial throttle.</p>
<p>In Descent and endless Fare, clean landings, controlled drift exits and clean driving at speed charge Boost. Hold T or D-pad down after a tumble to right the car or push away from a wall at low speed.</p>
<p>Open Garage on the title screen to change bodywork, paint and handling. Custom suspension or tires use a separate device-only board. A rider boards at the start. Plateau sends all three roads to a shared stop. Red usually favors traffic and direct lines, Yellow technical corners, and Blue jumps or alternate lines. Check the distance and dotted cuts each leg. A shorter path may be slower. Dotted mint lines mark shortcuts and cross streets. Choose Classic for Sunset Parking and Skyline Flyover. Your fare reflects the risk of the streets you actually drive.</p>
<p>Take the side road to skip a jump. Ease off the throttle in a stop zone below 14 mph and the brakes help you settle. Stop straight near the center for a tip. Your shift starts at 90 seconds. The first five deliveries add 40 seconds each. After that, each fare adds two seconds less until the bonus reaches 20 seconds. Match the landing slope within 3° or power out of a drift to regain boost. Door animations pause the clock. The speed tip shrinks separately. Even a late fare can still pay. Sandbox removes the shift limit.</p>
<p>On Plateau, follow the racing line. Brake on red while the car is still straight. Ease off as you turn and feed in power as the line opens.</p>
<p>360 stop · Above 40 mph, lift off the gas, steer hard and hold the handbrake through the turn. Release the handbrake on the prompt, center the steering and brake. Finish facing forward for +360 once per fare. A centered delivery also earns the precision tip.</p>
<p>Drifts, aerial tricks and close passes earn tips. The first clean landing adds up to 1.25 seconds to the speed tip. Break market stalls and street furniture for extra tips. Cash out from Pause after a delivery. F2 opens Options for graphics and individual sound levels. Stop at your drop-off, then follow the orange pickup marker. Every third delivery repairs up to two sections. Pause to inspect all 19.</p>
<p>Drag with the left mouse button or move the right stick to look around. Release to recenter. Click the right stick or press C to hold the current angle. Press again to reset. Tap D-pad up or down or press + / − to zoom. R restarts. G changes the ghost. Use Leaderboard to race a recorded drive or follow the group in Air Cam. Sharing your best is optional on seed 42 for runs up to 10 minutes.</p>
<p>Press P in a menu to save a replay or L to open one.</p>
<div data-options></div><button data-go="back" class="vr-choice">Back</button></div>`
const time=(ticks:number)=>Math.floor(ticks/HZ/60)+':'+(ticks/HZ%60).toFixed(2).padStart(5,'0')

export class GameMenu{
 haptics?:Haptics
 phoneSetup?:()=>void
 readonly root=document.createElement('section')
 state:Screen='home'
 private panel:'controls'|'setup'|null=null
 get help(){return this.panel!==null}
 private drive:Drive='rwd'
 private seed=42
 private theme:DistrictTheme='city'
 private free=false
 private plateau=true
 mute=false
 chatter=true
 mode:Mode='descent'
 private cursor:HTMLElement|null=null
 private latest:Snapshot|null=null
 private reportTick=-1
 private best:number|null=null
 constructor(app:HTMLElement,private calls:Callbacks,private input:Adapter,private graphics:()=>void){
  if(calls.setup){this.drive=calls.setup.drivetrain;this.seed=calls.setup.seed;this.theme=calls.setup.theme??'city';this.free=!!calls.setup.sandbox;this.plateau=calls.setup.plateau!==false}
  this.root.className='vr-menu'
  app.append(this.root)
  this.root.addEventListener('pointermove',e=>{
   const b=(e.target as Element).closest('button')
   if(b)this.select(b)
  })
  this.root.addEventListener('focusin',e=>{if(e.target instanceof HTMLButtonElement||e.target instanceof HTMLInputElement)this.select(e.target)})
  this.root.addEventListener('keydown',e=>{
   if(!(e.target instanceof HTMLInputElement)||e.target.id!=='vr-seed')return
   if(e.key==='Enter'){e.preventDefault();if(!e.repeat)this.applySetup()}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.changeSeed(e.key==='ArrowLeft'?-1:1)}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();this.move(e.key==='ArrowDown'?'down':'up')}
  })
  this.root.addEventListener('click',e=>{
   const b=(e.target as Element).closest('button')
   if(!b)return
   if(b.dataset.map){this.pick('map',b.dataset.map);return}
   if(b.dataset.layout){this.pick('layout',b.dataset.layout);return}
   if(b.dataset.shift){this.pick('shift',b.dataset.shift);return}
   if(b.dataset.drive){this.chooseDrive(b.dataset.drive as Drive);return}
   if(b.dataset.bind!==undefined){
    const pad=b.dataset.device==='pad'
    this.input.stopTest()

    if(pad&&!this.input.mapped)this.input.bindings.note='Connect a controller and press a button first'
    else this.input.bindings.start(Number(b.dataset.bind),pad)
    showPad(this.root,this.input);return
   }
   if(b.dataset.go==='reset-layout'){this.input.stopTest();this.input.bindings.reset();showPad(this.root,this.input);return}
   if(b.dataset.go==='cancel-layout'){this.input.bindings.cancel();showPad(this.root,this.input);return}
   this.input.bindings.cancel()
   if(b.dataset.pad){calibrator(this.input,b.dataset.pad);return}
   const mode=b.dataset.play as Mode|undefined
   if(mode){this.calls.start(mode);return}
   switch(b.dataset.go){
    case 'watch': this.calls.watch();break
    case 'watch-fare': this.calls.watch('fare');break
    case 'garage': this.calls.garage?.();break
    case 'drivers': this.calls.drivers?.();break
    case 'board': this.calls.board?.();break
    case 'bank': this.calls.bank?.();break
    case 'line': setRacingEnabled(!racingEnabled());this.options();break
    case 'guidance': this.calls.guidance?.();this.options();break
    case 'haptics':
     if(this.haptics){
      this.haptics.enabled=!this.haptics.enabled
      try{localStorage.setItem('vrake.haptics',this.haptics.enabled?'1':'0')}catch{}
      this.options()
     }
     break
    case 'crash': this.calls.crash();break
    case 'ramp': this.calls.crash(true);break
    case 'practice': this.calls.practice();break
    case 'voices': this.chatter=this.calls.voices();b.textContent='Riders · '+(this.chatter?'Voice + text':'Text only');break
    case 'kit': location.assign('?kit');break
    case 'resume': this.calls.resume();break
    case 'again': this.calls.start(this.mode);break
    case 'home': this.calls.home();break
    case 'graphics': this.graphics();break
    case 'phone': this.phoneSetup?.();break
    case 'sound': this.mute=!this.mute;this.calls.mute(this.mute);b.innerHTML=this.sound();break
    case 'controls': case 'setup': this.input.clear();this.panel=b.dataset.go;this.paint();break
    case 'more': case 'less': this.changeSeed(b.dataset.go==='more'?1:-1);break
    case 'shuffle': this.changeSeed(1+Math.floor(Math.random()*999999));break
    case 'apply': this.applySetup();break
    case 'back': this.screen(this.state,this.mode,this.best);break
    case 'inverse': this.input.inverse=!this.input.inverse;this.options();break
    case 'dedicated': this.input.dedicated=!this.input.dedicated;this.options();break
    case 'glyphs': {
     const choices=['Auto','Xbox','PlayStation','Standard']
     this.input.glyphs=choices[(choices.indexOf(this.input.glyphs)+1)%choices.length];this.options();break
    }
   }
  })
 }
 screen(state:Screen,mode:Mode,best:number|null){
  const from=this.panel
  if(from==='controls')this.input.stopTest()
  this.state=state;this.mode=mode;this.panel=null;this.best=best
  this.paint()
  if(from)this.root.querySelector<HTMLButtonElement>('[data-go="'+from+'"]')?.focus()
 }
 private chooseDrive(drive:Drive){
  for(const b of this.root.querySelectorAll<HTMLElement>('[data-drive]'))
   b.setAttribute('aria-pressed',String(b.dataset.drive===drive))
 }
 private pick(group:'map'|'layout'|'shift',value:string){
  for(const option of this.root.querySelectorAll<HTMLElement>('[data-'+group+']'))
   option.setAttribute('aria-pressed',String(option.dataset[group]===value))
 }
 private get seedInput(){return this.root.querySelector<HTMLInputElement>('#vr-seed')!}
 private changeSeed(delta:number){
  const field=this.seedInput
  field.value=String(((field.validity.valid?Number(field.value):this.seed)+delta+1000000)%1000000)
 }
 private applySetup(){
  const field=this.seedInput
  if(!field.reportValidity())return
  this.seed=Number(field.value)
  this.drive=this.root.querySelector<HTMLElement>('[data-drive][aria-pressed=true]')!.dataset.drive as Drive
  this.theme=this.root.querySelector<HTMLElement>('[data-map][aria-pressed=true]')!.dataset.map as DistrictTheme
  this.free=this.root.querySelector<HTMLElement>('[data-shift][aria-pressed=true]')!.dataset.shift==='free'
  this.plateau=this.root.querySelector<HTMLElement>('[data-layout][aria-pressed=true]')!.dataset.layout==='plateau'
  this.calls.configure(this.drive,this.seed,this.theme,this.free,this.plateau)
  this.screen(this.state,this.mode,this.best)
 }
 private sound(){return icon(this.mute?'quiet':'volume')+' Audio '+(this.mute?'off':'on')}
 private options(){
  const parent=this.root.querySelector('[data-options]')!
  const old=this.cursor?.dataset.go
  parent.innerHTML=`<button data-go="voices">Riders · ${this.chatter?'Voice + text':'Text only'}</button>
   <button data-go="inverse">Invert pitch · ${this.input.inverse?'Yes':'No'}</button>
   <button data-go="dedicated">Pitch · ${this.input.dedicated?'I / K':'W / S'}</button>
   <button data-go="haptics">Vibration · ${this.haptics?.enabled?'On':'Off'}</button>
   <button data-go="line">Racing line · ${racingEnabled()?'On':'Off'}</button>
   <button data-go="guidance">Next drive · ${this.calls.setup?.guidance==='full'?'Full arrows':'Street signs'}</button>
   <button data-go="glyphs">Glyphs · ${this.input.glyphs}</button>`
  if(old)this.select(parent.querySelector('[data-go="'+old+'"]'))
 }
 private select(b:HTMLElement|null){
  if(!b||this.cursor===b)return
  this.cursor?.classList.remove('vr-hot')
  b.classList.add('vr-hot')
  this.cursor=b
 }
 move(n:Nav){
  if(n==='ok'){
   if(this.cursor instanceof HTMLInputElement)this.applySetup()
   else this.cursor?.click()
   return
  }
  if(this.panel==='setup'&&(n==='left'||n==='right')){
   for(const group of ['map','layout','shift'] as const){
    if(!this.cursor?.dataset[group])continue
    const options=Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-'+group+']'))
    const next=options[(options.indexOf(this.cursor as HTMLButtonElement)+(n==='right'?1:options.length-1))%options.length]
    this.pick(group,next.dataset[group]!)
    next.focus()
    return
   }
   if(this.cursor?.dataset.drive){
    const drive=n==='left'?'awd':'rwd'
    this.chooseDrive(drive)
    this.root.querySelector<HTMLButtonElement>('[data-drive="'+drive+'"]')!.focus()
    return
   }
   if(this.cursor?.closest('.vr-seeds')&&this.cursor.dataset.go!=='shuffle'){
    this.changeSeed(n==='left'?-1:1);return
   }
  }
  const option=this.cursor?.dataset.pad
  if((n==='left'||n==='right')&&option&&['mode','deadzone','triggerZone'].includes(option)){
   calibrator(this.input,option,n==='left'?-1:1);return
  }
  const list=Array.from(this.root.querySelectorAll<HTMLElement>('button,input'))
  if(!list.length)return
  const i=this.cursor?list.indexOf(this.cursor):-1,dir=n==='up'||n==='left'?-1:1
  const next=list[(i+dir+list.length)%list.length]
  this.select(next)
  next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'})
 }
 private paint(){
  const state=this.state
  this.root.dataset.screen=state
  this.root.hidden=state==='driving'
  this.cursor=null
  if(this.root.hidden){this.root.replaceChildren();return}
  if(this.panel==='setup'){
   this.root.innerHTML=garage
   this.pick('map',this.theme)
   this.pick('layout',this.plateau?'plateau':'classic')
   this.pick('shift',this.free?'free':'timed')
   this.chooseDrive(this.drive)
   this.seedInput.value=String(this.seed)
   this.root.querySelector<HTMLButtonElement>('[data-drive][aria-pressed=true]')!.focus()
   return
  }else if(this.panel==='controls'){
   this.root.innerHTML='<div class="vr-sheet"><div class="vr-options-wrap">'+instructions+padConsole+'</div></div>';this.options()
   this.root.querySelector('.vr-instructions h2')!.insertAdjacentHTML('afterend',bindingPanel)
   if(this.phoneSetup){
    const title=this.root.querySelector('.vr-instructions h2')!
    title.insertAdjacentHTML('afterend','<div class="ph-guide"><p>Hold Gas to accelerate. Slide down on Gas to brake, then hold for reverse. Ease Gas down slightly to feather a drift. Tap Handbrake to slow the rear, or hold it to right a tipped car. Tap Boost on the ground.</p><p>Tilt or drag on the left to steer. Center on takeoff, then tilt or drag left or right to roll. Tip the top of the phone toward you or drag down to lift the nose. Slide Gas sideways in the air to yaw.</p><p>Tap the map to zoom. Use Pause → Steering to center your grip or change sensitivity.</p><button class="vr-choice" data-go="phone">Steering</button></div>')
   }
   if(this.state!=='home'&&(this.mode==='yard'||this.mode==='fare'&&!this.latest?.hud.endless)){
    const body=this.root.querySelector('tbody')!
    body.rows[6].cells[0].textContent='Kick'
    body.rows[6].insertAdjacentHTML('afterend','<tr><td>Clamp<td>2<td>B<td>Circle</tr><tr><td>Trim<td>3<td>Y<td>Triangle</tr>')
   }
  }else{
   const nav=`<nav>${this.phoneSetup?'<button data-go="phone">'+icon('tune')+' Steering</button>':''}<button data-go="controls">${icon('pad')} Controls</button><button data-go="graphics">${icon('display')} Options <kbd>F2</kbd></button><button data-go="sound">${this.sound()}</button></nav>`
   const front=state==='home',driver=DRIVERS[this.calls.setup?.driver??0]
   this.root.innerHTML=`<div class="vr-stack">
   <div class="vr-eyebrow"><i></i>Null Priority <b>/</b> Tidebreak City</div>
   ${front?logo:'<h2 data-title></h2><p data-detail></p><p data-skills></p>'}
   <div class="vr-selector">${front?tile('descent','Time trial · Race a ghost')+tile('fare',names[this.theme]+' · '+(this.free?'Sandbox':this.plateau?'Plateau · 90s':'Classic · 90s'))+tile('yard','Free drive · Stunt ramp'):
    (state==='pause'?simple('resume','Resume')+(this.calls.canBank?.()?simple('bank','Cash out'):''):this.mode!=='yard'?simple('board','Leaderboard'):'')+simple('again','Restart')+simple('home','Main menu')}</div>
   ${front?`<button class="vr-setup" data-go="setup">${icon('tune')} Streets &amp; car <b>${this.drive.toUpperCase()}</b><span>${terrain[this.theme]}</span>${icon('arrow')}</button>`:''}
   ${front?`<div class="vr-team"><button data-go="garage">Garage</button><button data-go="drivers"><img src="${import.meta.env.BASE_URL}drivers/${driver.id}.webp" alt="">${driver.name}</button><button data-go="board">Leaderboard ${icon('arrow')}</button></div>`:''}
   ${front?`<div class="vr-shortcuts"><button data-go="ramp">Drive ramp ${icon('arrow')}</button><button data-go="practice">Lowerworks · 90s taxi practice ${icon('arrow')}</button></div>`:''}${nav}</div>
   <div class="vr-footer"><span data-controller></span>${front?'<div class="vr-shows"><button data-go="watch"><i></i> Watch descent</button><button data-go="watch-fare"><i></i> Watch fares</button><button data-go="crash"><i></i> Watch crash</button><button data-go="kit">Street kit ↗</button></div>':''}<span>Unranked practice</span></div>
   ${front?'<div class="vr-badge"><b>04</b><div>Strake S4<small>Sport sedan</small></div></div>':'<aside class="vr-report"></aside>'}`
  }
  this.reportTick=-1
  this.select(this.root.querySelector('button'))
  this.update(this.latest)
 }
 update(frame:Snapshot|null){
  this.latest=frame
  if(this.root.hidden)return
  const set=(k:string,text:string)=>{
   const el=this.root.querySelector('[data-'+k+']')
   if(el&&el.textContent!==text)el.textContent=text
  }
  set('controller',this.input.feedback)
  if(this.panel==='controls')showPad(this.root,this.input)
  if(this.help||this.state==='home'||!frame)return
  const {hud}=frame, loss=hud.status==='wrecked'||hud.status==='timeout'
  if(this.reportTick!==hud.tick){
   this.reportTick=hud.tick
   this.root.querySelector('.vr-report')!.innerHTML=bodyReport(frame.car.sections,frame.car.dents)
  }
  set('title',this.state==='pause'?'Paused':loss?(hud.status==='wrecked'?'Wrecked':'Time up'):this.mode==='fare'?'Shift over':'Finish')
  const config=frame.car.drivetrain?' · '+frame.car.drivetrain.toUpperCase()+(this.mode==='yard'||frame.car.seed===undefined?'':' · Seed '+frame.car.seed):''
  const label=frame.car.showcase?'Launch ramp':modeNames[this.mode]
  const bonus=hud.bonus?' · includes '+hud.bonus.toLocaleString()+' for speed':''
  set('skills',this.mode==='descent'?hud.score.toLocaleString()+' skill points'+bonus:'')
  set('detail',label+config+'  /  '+(this.mode==='fare'?hud.score.toLocaleString()+' banked · '+(hud.deliveries??0)+' delivered'+(loss?' · '+hud.message:''):(loss?'DNF · ':'')+time(hud.tick)+(this.mode==='descent'&&this.best!==null?' · Local best '+time(this.best):'')))
 }
}
