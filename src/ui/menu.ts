import type {Screen,Callbacks} from '../presentation'
import {HZ,type Mode,type Snapshot} from '../contracts'
import type {Adapter,Nav} from '../input'
import './menu.css'
import {padConsole,calibrator,showPad} from './inputs'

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
 volume:'<path d="M4 9H8L13 5V19L8 15H4ZM16 8Q20 12 16 16M19 5Q25 12 19 19"/>',
 quiet:'<path d="M4 9H8L13 5V19L8 15H4ZM16 9L22 15M16 15L22 9"/>',
 arrow:'<path d="M4 12H20M13 5L20 12 13 19"/>',
}
const icon=(key:keyof typeof shapes)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+shapes[key]+'</svg>'
const modeNames={descent:'Daily Descent',fare:'Fare Frenzy',yard:'Driving Yard'}
const tile=(mode:Mode,hint:string)=>`<button data-play="${mode}" class="vr-mode">${icon(mode)}<span>${modeNames[mode]}<small>${hint}</small></span>${icon('arrow')}</button>`
const simple=(id:string,label:string)=>`<button data-go="${id}" class="vr-choice">${label}${icon('arrow')}</button>`
const instructions=`<div class="vr-instructions"><h2>Controls</h2><span data-controller></span>
<table><thead><tr><th>Action<th>Keyboard<th>Xbox<th>PlayStation</tr></thead><tbody>`+
[['Steer / air roll¹','A D','LS','LS'],['Drive','W','RT','R2'],['Brake / reverse','S','LT','L2'],['Handbrake','Space','X','Square'],['Air pitch','W S¹','LS','LS'],['Air yaw','Q E','LB RB','L1 R1'],['Kick','1','A','Cross'],['Clamp','2','B','Circle'],['Trim','3','Y','Triangle'],['Recovery','Hold T','D-pad ↓','D-pad ↓'],['Horn','H','L3','L3'],['Menu','Esc','Menu','Options']].map(row=>'<tr>'+row.map(k=>'<td>'+k+'</td>').join('')+'</tr>').join('')+
`</tbody></table><p>¹ Center or release at takeoff, then steer to roll. Give fresh pitch input in flight. Arrow keys also work for driving. R restarts. G changes the local ghost.</p>
<p>Kick adds thrust. Clamp holds a grounded car to the road. Trim adds air control. A delivery refills all three.</p>
<p>Stop in the pickup box and release the pedals. Pick a line downhill and stop at the violet gate. Each leg allows two serious mistakes. A third ends your shift. Hold recovery only in 90-second practice.</p>
<p>Map zoom · Press + or − or tap D-pad up or down. Center the wheel on takeoff, then steer in the air to roll.</p>
<p>Press P in a menu to save a replay. Press L to open a saved run.</p>
<div data-options></div><button data-go="back" class="vr-choice">Back</button></div>`
const time=(ticks:number)=>Math.floor(ticks/HZ/60)+':'+(ticks/HZ%60).toFixed(2).padStart(5,'0')

export class GameMenu{
 readonly root=document.createElement('section')
 state:Screen='home'
 help=false
 mute=false
 chatter=true
 mode:Mode='descent'
 private cursor:HTMLElement|null=null
 private latest:Snapshot|null=null
 private best:number|null=null
 constructor(app:HTMLElement,private calls:Callbacks,private input:Adapter,private graphics:()=>void){
  this.root.className='vr-menu'
  app.append(this.root)
  this.root.addEventListener('mouseover',e=>{
   const b=(e.target as Element).closest('button')
   if(b)this.select(b)
  })
  this.root.addEventListener('focusin',e=>{if(e.target instanceof HTMLButtonElement)this.select(e.target)})
  this.root.addEventListener('click',e=>{
   const b=(e.target as Element).closest('button')
   if(!b)return
   if(b.dataset.pad){calibrator(this.input,b.dataset.pad);return}
   const mode=b.dataset.play as Mode|undefined
   if(mode){this.calls.start(mode);return}
   switch(b.dataset.go){
    case 'watch': this.calls.watch();break
    case 'watch-fare': this.calls.watch('fare');break
    case 'practice': this.calls.practice();break
    case 'voices': this.chatter=this.calls.voices();b.textContent='Riders · '+(this.chatter?'Voice + text':'Text only');break
    case 'kit': location.assign('?kit');break
    case 'resume': this.calls.resume();break
    case 'again': this.calls.start(this.mode);break
    case 'home': this.calls.home();break
    case 'graphics': this.graphics();break
    case 'sound': this.mute=!this.mute;this.calls.mute(this.mute);b.innerHTML=this.sound();break
    case 'controls': this.input.clear();this.help=true;this.paint();break
    case 'back': this.input.stopTest();this.help=false;this.paint();break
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
  if(this.help)this.input.stopTest()
  this.state=state;this.mode=mode;this.help=false;this.best=best
  this.paint()
 }
 private sound(){return icon(this.mute?'quiet':'volume')+' Audio '+(this.mute?'off':'on')}
 private options(){
  const parent=this.root.querySelector('[data-options]')!
  const old=this.cursor?.dataset.go
  parent.innerHTML=`<button data-go="voices">Riders · ${this.chatter?'Voice + text':'Text only'}</button>
   <button data-go="inverse">Invert pitch · ${this.input.inverse?'Yes':'No'}</button>
   <button data-go="dedicated">Pitch · ${this.input.dedicated?'I / K':'W / S'}</button>
   <button data-go="glyphs">Glyphs · ${this.input.glyphs}</button>`
  if(old)this.select(parent.querySelector('[data-go="'+old+'"]'))
 }
 private select(b:HTMLElement|null){
  if(!b)return
  this.cursor?.classList.remove('vr-hot')
  b.classList.add('vr-hot')
  this.cursor=b
 }
 move(n:Nav){
  if(n==='ok'){this.cursor?.click();return}
  const option=this.cursor?.dataset.pad
  if((n==='left'||n==='right')&&option&&['mode','deadzone','triggerZone'].includes(option)){
   calibrator(this.input,option,n==='left'?-1:1);return
  }
  const list=Array.from(this.root.querySelectorAll('button'))
  if(!list.length)return
  const i=list.indexOf(this.cursor as HTMLButtonElement),dir=n==='up'||n==='left'?-1:1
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
  if(this.help){
   this.root.innerHTML='<div class="vr-sheet"><div class="vr-options-wrap">'+instructions+padConsole+'</div></div>';this.options()
  }else{
   const nav=`<nav><button data-go="controls">${icon('pad')} Controls</button><button data-go="graphics">${icon('display')} Graphics <kbd>F2</kbd></button><button data-go="sound">${this.sound()}</button></nav>`
   const front=state==='home'
   this.root.innerHTML=`<div class="vr-stack">
   <div class="vr-eyebrow"><i></i>Null Priority <b>/</b> Tidebreak City</div>
   ${front?logo:'<h2 data-title></h2><p data-detail></p>'}
   <div class="vr-selector">${front?tile('descent','Time trial · Local ghost')+tile('fare','Endless downhill · Two mistakes per leg')+tile('yard','Free drive · Stunt ramp'):
    (state==='pause'?simple('resume','Resume'):'')+simple('again','Restart')+simple('home','Main menu')}</div>
   ${nav}${front?'<button class="vr-practice" data-go="practice">Lowerworks · 90-second taxi practice '+icon('arrow')+'</button>':''}</div>
   <div class="vr-footer"><span data-controller></span>${front?'<div class="vr-shows"><button data-go="watch"><i></i> Watch descent</button><button data-go="watch-fare"><i></i> Watch fares</button><button data-go="kit">Street kit ↗</button></div>':''}<span>Unranked practice</span></div>
   ${front?'<div class="vr-badge"><b>04</b><div>Strake S4<small>Sport sedan</small></div></div>':''}`
  }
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
  if(this.help)showPad(this.root,this.input)
  if(this.help||this.state==='home'||!frame)return
  const {hud}=frame, loss=hud.status==='wrecked'||hud.status==='timeout'
  set('title',this.state==='pause'?'Paused':loss?(hud.status==='wrecked'?'Wrecked':'Time up'):this.mode==='fare'?'Shift over':'Finish')
  set('detail',modeNames[this.mode]+'  /  '+(this.mode==='fare'?hud.score.toLocaleString()+' banked · '+(hud.deliveries??0)+' delivered'+(loss?' · '+hud.message:''):(loss?'DNF · ':'')+time(hud.tick)+(this.best!==null?' · Local best '+time(this.best):'')))
 }
}

