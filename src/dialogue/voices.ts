import {PassengerDirector,roster,type Quote,type Rider} from './dispatch'
import type {Snapshot} from '../contracts'
export class Voices {
 readonly director=new PassengerDirector()
 private banks=new Map<Rider,AudioBuffer>()
 private samples?:Promise<void>
 private gain?:GainNode
 private ctx?:AudioContext
 private bus?:GainNode
 private active?:AudioBufferSourceNode
 private subtitle=document.createElement('output')
 private enabled=true
 private mute=false
 private last?:Quote
 private recent:string[]=[]
 private deliveryCount=0
 constructor(){
  const tag=this.subtitle
  tag.className='vr-quote'
  tag.hidden=true;tag.setAttribute('aria-live','polite')
  tag.style.cssText='position:fixed;z-index:4;left:50%;top:9%;transform:translateX(-50%);max-width:42vw;box-sizing:border-box;padding:.55em 1.05em;font:700 clamp(13px,1.27vw,22px)/1.2 Barlow,system-ui,sans-serif;text-align:center;color:#fff8e9;border-radius:5px;background:#061b29db;box-shadow:0 3px 12px #0003;pointer-events:none'
  document.body.append(tag)
 }
 attach(ctx:AudioContext,limiter:AudioNode,engine:GainNode){
  this.ctx=ctx;this.bus=engine
  this.gain=ctx.createGain();this.gain.gain.value=this.mute?0:1
  this.gain.connect(limiter)
 }
 load(){
  if(!this.ctx||this.samples)return this.samples
  return this.samples=Promise.all(roster.map(async who=>{
   const r=await fetch(import.meta.env.BASE_URL+'riders/'+who+'.mp3')
   if(!r.ok)throw Error('Missing passenger audio')
   this.banks.set(who,await this.ctx!.decodeAudioData(await r.arrayBuffer()))
  })).then(()=>{}).catch(()=>{this.samples=undefined})
 }
 previewClip(){
  const q=new PassengerDirector().select('Nori','pickup',0)
  return {buffer:this.banks.get(q.who),offset:q.start,length:q.seconds}
 }
 setMute(muted:boolean){
  if(this.mute===muted)return
  if(this.bus&&this.ctx)this.bus.gain.setTargetAtTime(!muted&&this.active?.34:.84,this.ctx.currentTime,.05)
  this.mute=muted
  if(this.ctx&&this.gain)this.gain.gain.setTargetAtTime(muted?0:1,this.ctx.currentTime,.02)
 }
 toggle(){
  this.enabled=!this.enabled
  if(!this.enabled)this.silence()
  return this.enabled
 }
 private speak(quote:Quote){
  const b=this.banks.get(quote.who),c=this.ctx
  this.last=quote
  this.subtitle.textContent=quote.who+'   —   '+quote.text
  this.subtitle.hidden=false
  if(!this.enabled||!b||!c||c.state!=='running'||!this.gain||this.active)return
  const src=c.createBufferSource()
  this.active=src;src.buffer=b;src.connect(this.gain)
  this.deliveryCount++;this.recent.push(quote.who+'/'+quote.id)
  if(this.recent.length>16)this.recent.shift()
  if(this.bus&&!this.mute)this.bus.gain.setTargetAtTime(.34,c.currentTime,.035)
  src.onended=()=>{
   src.disconnect()
   if(this.active!==src)return
   this.active=undefined
   if(!this.mute)this.bus?.gain.setTargetAtTime(.84,c.currentTime,.16)
  }
  src.start(c.currentTime,quote.start,quote.seconds)
 }
 silence(){
  this.active?.stop();this.active=undefined
  this.subtitle.hidden=true;this.last=undefined
  if(this.bus&&this.ctx&&!this.mute)this.bus.gain.setTargetAtTime(.84,this.ctx.currentTime,.1)
 }
 reset(){this.silence();this.director.reset();this.deliveryCount=0;this.recent=[]}
 update(frame:Snapshot){
  const q=this.director.step(frame)
  if(q)this.speak(q)
  if(this.last&&frame.hud.tick-this.last.tick>Math.max(1.9,this.last.seconds+.3)*120)this.subtitle.hidden=true
 }
 get info(){return {riderBanks:this.banks.size,voicesEnabled:this.enabled,spoken:this.deliveryCount,cues:this.recent.slice()}}
}
