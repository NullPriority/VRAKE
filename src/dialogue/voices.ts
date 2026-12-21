import {PassengerDirector,roster,type Quote,type Rider} from './dispatch'
import {maraBank,maraReply,type MaraReply} from './mara'
import {riders,type DriverName} from './roster'
import {driver26} from './driver26'
import cuts from './cuts26.json'
type Reply=MaraReply&{bank?:DriverName}
type Said=Quote|(Reply&{who:DriverName;tick:number})
import {HZ} from '../contracts'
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
 driver:DriverName='Mara'
 private speakingBuffer?:AudioBuffer
 private extra=new Map<string,AudioBuffer>()
 private fetching=new Set<string>()
 private cursors=new Map<string,number>()
 private bankStage=-1
 private bankDriver=''
 private warm(name:string){
  const ctx=this.ctx
  if(!ctx||this.extra.has(name)||this.fetching.has(name))return
  this.fetching.add(name)
  fetch(import.meta.env.BASE_URL+'speech26/'+name+'.mp3').then(async r=>{
   if(!r.ok)throw Error('Missing voice '+name)
   const buffer=await ctx.decodeAudioData(await r.arrayBuffer())
   if(name===this.driver||this.bankStage<0||riders[this.bankStage]===name||riders[(this.bankStage+1)%riders.length]===name)this.extra.set(name,buffer)
  }).catch(()=>{ /* fall back to captions until the next dispatch */ }).finally(()=>this.fetching.delete(name))
 }
 private answer(q:Quote):Reply|undefined{
  if(this.driver==='Mara'){
   const exact=maraReply(q)
   if(exact)return exact
  }
  const bank=this.driver,variants=driver26[bank][q.cue]
  if(!variants.length)return
  const tag=bank+'/'+q.cue
  const i=(this.cursors.get(tag)??0)%variants.length
  this.cursors.set(tag,i+1)
  const key=q.cue+i
  const [start,seconds]=(cuts[bank] as Record<string,number[]>)[key]
  return {bank,id:key,start,seconds,text:variants[i]}
 }
 private maraBuffer?:AudioBuffer
 private pending?:{reply:Reply;at:number;who:Rider}
 private driverStart=-1
 private driverEnd=-1
 private driverOffset=0
 private nextReply=0
 private recentReplies:string[]=[]
 private last?:Said
 get speaking(){
  const time=this.ctx?.currentTime??0
  if(time<this.driverStart||time>=this.driverEnd||!this.enabled||this.mute)return 0
  const buffer=this.speakingBuffer
  if(!buffer)return 0
  const samples=buffer.getChannelData(0),at=Math.floor((this.driverOffset+time-this.driverStart)*buffer.sampleRate)
  let sum=0
  for(let i=-640;i<640;i+=8)sum+=(samples[at+i]??0)**2
  return Math.min(1,Math.sqrt(sum/160)*6,(time-this.driverStart)*12,(this.driverEnd-time)*10)
 }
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
  this.warm(this.driver);this.bankStage=-1
  const driver=fetch(import.meta.env.BASE_URL+maraBank).then(async r=>{
   if(!r.ok)throw Error('Driver bank unavailable')
   this.maraBuffer=await this.ctx!.decodeAudioData(await r.arrayBuffer())
  }).catch(()=>{})
  return this.samples=Promise.all([driver,...roster.map(async who=>{
   const r=await fetch(import.meta.env.BASE_URL+'riders/'+who+'.mp3')
   if(!r.ok)throw Error('Missing passenger audio')
   this.banks.set(who,await this.ctx!.decodeAudioData(await r.arrayBuffer()))
  })]).then(()=>{}).catch(()=>{this.samples=undefined})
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
 private speak(quote:Said){
  const driver=quote.who===this.driver
  const b=quote.bank?this.extra.get(quote.bank):driver?this.maraBuffer:this.banks.get(quote.who as Rider),c=this.ctx
  this.subtitle.style.borderLeft=driver?'4px solid #ff782f':''
  this.last=quote
  this.subtitle.textContent=quote.who+'   —   '+quote.text
  this.subtitle.hidden=false
  if(!this.enabled||!b||!c||c.state!=='running'||!this.gain||this.active)return
  const src=c.createBufferSource()
  this.active=src;src.buffer=b;src.connect(this.gain)
  if(driver){
   this.speakingBuffer=b
   this.driverOffset=quote.start
   this.driverStart=c.currentTime
   this.driverEnd=this.driverStart+quote.seconds
  }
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
  this.pending=undefined;this.driverStart=this.driverEnd=-1
  this.active?.stop();this.active=undefined
  this.subtitle.hidden=true;this.last=undefined
  if(this.bus&&this.ctx&&!this.mute)this.bus.gain.setTargetAtTime(.84,this.ctx.currentTime,.1)
 }
 reset(){this.silence();this.director.reset();this.deliveryCount=0;this.recent=[];this.nextReply=0;this.recentReplies=[]}
 update(frame:Snapshot){
  const h=frame.hud,t=h.tick
  const rider=h.passenger??h.service?.name
  const index=h.service?.rider??h.rider??h.riders?.[0]?.rider??0
  if(this.ctx&&frame.mode==='fare'&&(index!==this.bankStage||this.driver!==this.bankDriver)){
   this.bankStage=index;this.bankDriver=this.driver
   const keep=new Set<string>([this.driver,riders[index],riders[(index+1)%riders.length]])
   for(const k of this.extra.keys())if(!keep.has(k))this.extra.delete(k)
   for(const k of keep)this.warm(k)
  }
  if(!this.enabled||h.status!=='driving'||(rider&&this.pending?.who!==rider))this.pending=undefined
  const pending=this.pending
  if(pending&&t>=pending.at&&!this.active){
   this.pending=undefined
   if(t-pending.at<HZ*2){
    this.speak({...pending.reply,who:this.driver,tick:t})
    this.nextReply=t+HZ*10
    this.recentReplies.push(pending.reply.id)
    if(this.recentReplies.length>8)this.recentReplies.shift()
   }
  }
  // Defer the first exchange during cold audio decoding rather than
  // consuming a one-shot line while the actor is still loading.
  const loading=this.fetching.has(riders[index])||this.fetching.has(this.driver)
  const q=this.director.step(frame,loading||!!this.active||!!this.pending||!!this.last&&this.last.who===this.driver&&t-this.last.tick<(this.last.seconds+.35)*HZ)
  if(q&&this.enabled){
   this.speak(q)
   const reply=t>=this.nextReply||q.who==='Nori'&&q.id==='air1'?this.answer(q):undefined
   if(reply&&(reply.id==='Nori/air1'||t>=this.nextReply&&!this.recentReplies.includes(reply.id))){
    this.pending={reply,who:q.who,at:t+Math.ceil((q.seconds+.18)*HZ)}
   }
  }
  if(this.last&&frame.hud.tick-this.last.tick>Math.max(1.9,this.last.seconds+.3)*120)this.subtitle.hidden=true
 }
 get info(){return {driverBank:!!this.maraBuffer,activeBanks:[...this.extra.keys()],replyCount:this.recentReplies.length,riderBanks:this.banks.size,voicesEnabled:this.enabled,spoken:this.deliveryCount,cues:this.recent.slice()}}
}
