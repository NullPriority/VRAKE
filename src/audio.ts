import type {Actions,Snapshot} from './contracts'
import {channels,mixer,type Channel,type Levels} from './dev/graphics/mix'
import {Voices} from './dialogue/voices'

const loops=['idle','pull','redline','wind','scrub','grit','spool'] as const
const shots=['shift','boost','hit','bump','tear','horn','bell','spinup','release','spindown'] as const
type Loop=typeof loops[number]
type Shot=typeof shots[number]
type Voice={source:AudioBufferSourceNode;volume:GainNode}
const route:Record<Loop|Shot,Channel>={
 idle:'engine',pull:'engine',redline:'engine',shift:'engine',
 spool:'turbo',spinup:'turbo',release:'turbo',spindown:'turbo',
 wind:'wind',grit:'road',scrub:'road',hit:'impact',bump:'impact',tear:'impact',
 boost:'cues',horn:'cues',bell:'cues'
}
const previews:Record<Exclude<Channel,'voices'>,Loop|Shot>={
 master:'bell',engine:'pull',turbo:'release',road:'scrub',wind:'wind',impact:'hit',cues:'bell'
}
const sat=(n:number)=>Math.max(0,Math.min(1,n))
/** The seventeen recordings are ElevenLabs Sound Effects v3 takes. Graph nodes
 * only play, filter and mix samples. Audio never determines grip or score. */
export class Motor{
 readonly riders=new Voices()
 private ctx?:AudioContext
 private master?:GainNode
 private buses={} as Record<Channel,GainNode>
 private previewing?:AudioBufferSourceNode
 private request=0
 constructor(){
  mixer.apply=m=>this.applyLevels(m)
  mixer.preview=name=>this.preview(name)
 }
 private applyLevels(m:Levels){
  if(this.ctx&&this.master)for(const k of channels){
   const gain=this.buses[k].gain
   gain.setTargetAtTime(k==='master'&&this.muted?0:m[k]/100,this.ctx.currentTime,.015)
  }
  this.riders.setMute(this.muted||m.voices===0)
 }
 private async preview(name?:Channel){
  const id=++this.request
  this.previewing?.stop()
  this.previewing=undefined
  if(!name)return ''
  this.unlock()
  if(this.muted)return 'Audio is off in the menu.'
  if(!mixer.values.master||!mixer.values[name])return 'Volume is at zero.'
  const c=this.ctx
  if(!c)return 'Audio unavailable.'
  try{
   if(c.state!=='running')await c.resume()
   if(id!==this.request)return ''
   if(c.state!=='running')return 'Click a play button to enable sound.'
   if(name==='voices')await this.riders.load()
   if(id!==this.request)return ''
   const clip=name==='voices'?this.riders.previewClip():{buffer:this.buffers.get(previews[name]),offset:0,length:1.2}
   if(!clip?.buffer)return 'Sample loading. Try again in a moment.'
   const source=c.createBufferSource(),level=c.createGain()
   const length=Math.min(clip.length,clip.buffer.duration-clip.offset),now=c.currentTime
   source.buffer=clip.buffer
   const amount=name==='voices'?.8:name==='engine'?.4:.52
   level.gain.setValueAtTime(0,now)
   level.gain.linearRampToValueAtTime(amount,now+.015)
   level.gain.setValueAtTime(amount,now+Math.max(.016,length-.09))
   level.gain.linearRampToValueAtTime(0,now+length)
   source.connect(level);level.connect(this.buses[name])
   source.onended=()=>{source.disconnect();level.disconnect();if(this.previewing===source)this.previewing=undefined}
   this.previewing=source
   source.start(now,clip.offset,length)
   return 'Preview · '+name
  }catch{return 'Sample unavailable.'}
 }
 private engine?:BiquadFilterNode
 private muted=false
 private buffers=new Map<Loop|Shot,AudioBuffer>()
 private voices=new Map<Loop,Voice>()
 private gear=0
 private rpm=1100
 private lastShift=-100
 private lastBump=-100
 private lastStreet=-100
 private lastHit=-100
 private lastBoost=-100
 private pressure=0
 private spoolTick=-160
 private liftTick=-160
 private throttle=0
 private active=new Set<AudioBufferSourceNode>()
 private failures:string[]=[]
 private loading=new Map([...loops,...shots].map(k=>[k,this.fetch(k)] as const))
 private async fetch(key:Loop|Shot){
  try{
   const r=await fetch(import.meta.env.BASE_URL+'sfx/'+key+'.mp3')
   if(!r.ok)throw Error(key)
   return await r.arrayBuffer()
  }catch{this.failures.push(key);return null}
 }
 get info(){return {levels:{...mixer.values},muted:this.muted,gains:Object.fromEntries(channels.map(k=>[k,this.buses[k]?.gain.value])),decoded:this.buffers.size,errors:this.failures.slice(),state:this.ctx?.state||'locked',gear:this.gear+1,rpm:Math.round(this.rpm),pressure:this.pressure,spoolTick:this.spoolTick,liftTick:this.liftTick,...this.riders.info}}
 unlock(){
  if(!window.AudioContext)return
  if(!this.ctx){
   const c=this.ctx=new AudioContext({latencyHint:'interactive'})
   const limiter=c.createDynamicsCompressor()
   limiter.threshold.value=-12;limiter.ratio.value=5;limiter.knee.value=8
   limiter.attack.value=.004;limiter.release.value=.15
   const master=this.master=c.createGain()
   this.buses.master=master
   master.connect(limiter);limiter.connect(c.destination)
   // Passenger ducking belongs on the effects path, never the user master.
   const effects=c.createGain()
   effects.gain.value=.84;effects.connect(master)
   for(const k of channels){
    if(k!=='master'){
     this.buses[k]=c.createGain()
     this.buses[k].connect(k==='voices'?master:effects)
    }
    this.buses[k].gain.value=k==='master'&&this.muted?0:mixer.values[k]/100
   }
   this.riders.setMute(this.muted||!mixer.values.voices)
   this.riders.attach(c,this.buses.voices,effects)
   this.engine=c.createBiquadFilter()
   this.engine.type='lowpass';this.engine.frequency.value=3200
   this.engine.Q.value=.3;this.engine.connect(this.buses.engine)
   for(const [key,data] of this.loading)void data.then(async bytes=>{
    if(!bytes)return
    try{
     const sound=await c.decodeAudioData(bytes)
     this.buffers.set(key,sound)
     if(loops.includes(key as Loop)){
      const source=c.createBufferSource(),volume=c.createGain()
      source.buffer=sound;source.loop=true
      volume.gain.value=0
      source.connect(volume)
      volume.connect(['pull','idle','redline'].includes(key)?this.engine!:this.buses[route[key]])
      source.start()
      this.voices.set(key as Loop,{source,volume})
     }
    }catch{this.failures.push(key)}
   })
  }
  if(this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{})
 }
 private mix(key:Loop,gain:number,rate:number,tau=.065){
  const c=this.ctx,voice=this.voices.get(key)
  if(!voice||!c)return
  voice.volume.gain.setTargetAtTime(gain,c.currentTime,tau)
  voice.source.playbackRate.setTargetAtTime(Math.max(.38,Math.min(2,rate)),c.currentTime,.038)
 }
 private play(k:Shot,gain:number,rate=1,delay=0,offset=0,duration=0,channel:Channel=route[k]){
  const c=this.ctx,buffer=this.buffers.get(k)
  if(!c||!this.master||!buffer)return
  const source=c.createBufferSource(),g=c.createGain()
  source.buffer=buffer
  source.playbackRate.value=rate
  const at=c.currentTime+delay
  g.gain.value=gain
  if(duration>0){
   g.gain.setValueAtTime(0,at)
   g.gain.linearRampToValueAtTime(gain,at+.009)
   g.gain.exponentialRampToValueAtTime(.0001,at+duration)
  }
  source.connect(g);g.connect(this.buses[channel])
  this.active.add(source)
  source.onended=()=>{source.disconnect();g.disconnect();this.active.delete(source)}
  source.start(at,offset)
  if(duration>0)source.stop(at+duration+.01)
 }
 // The turbo has its own inertia. A rapid lift releases the stored pressure
 // through overlapping, successively slower slices of the metal valve take.
 private turbo(load:number,boost:number,tick:number,dt:number,shifted:boolean){
  const target=sat((this.rpm-1700)/3100)*load
  const lift=this.throttle-load>.36
  const before=this.pressure
  if(this.throttle<.26&&load>.52&&tick-this.spoolTick>135&&before<.44){
   this.play('spinup',.73,.72+before*.4)
   this.spoolTick=tick
  }
  if((lift||shifted)&&before>.4&&tick-this.liftTick>43){
   const force=before*(lift?1:.74)
   this.liftTick=tick
   this.play('release',.52*force,1.4)
   for(let i=0;i<(lift?6:4);i++){
    const timing=.036+i*.065+i*i*.0034
    this.play('release',force*3.8*Math.pow(.84,i),1.42-.128*i,timing,.41+i*.019,.103+i*.006)
   }
   this.play('spindown',force*.91,1.35,.066)
   this.pressure*=lift?.18:.57
  }
  this.pressure+=(sat(target+.4*boost)-this.pressure)*(1-Math.exp(-dt*(target>before?3.9:6)))
  this.throttle=load
  this.mix('spool',this.pressure**1.45*.14,.46+this.pressure*.71,.052)
 }
 mute(value:boolean){
  this.muted=value
  this.applyLevels(mixer.values)
 }
 countdown(word:string){
  if(word==='GO')this.play('bell',.84,1.38)
  else this.play('shift',.65,1.26-.15*Number(word),0,.03,.23,'cues')
 }
 horn(){this.play('horn',.55)}
 stop(){for(const k of loops)this.mix(k,0,1,.025);this.riders.silence()}
 reset(){this.stop();this.riders.reset();for(const s of this.active)s.stop();this.active.clear();this.gear=0;this.rpm=1100;this.pressure=this.throttle=0;this.lastStreet=this.lastShift=this.lastBump=this.lastHit=this.lastBoost=this.spoolTick=this.liftTick=-160}
 update(f:Snapshot,old:Snapshot|null,a:Actions){
  const c=this.ctx
  if(f.mode==='fare'){this.riders.load();this.riders.update(f)}
  if(!c||!this.master)return
  const car=f.car,tick=f.hud.tick,speed=car.speed,load=f.hud.service?0:a.throttle
  const moving=car.wheels.filter(w=>w.contact&&!w.failed)
  const scrub=Math.max(0,...moving.map(w=>w.slipSpeed??0))
  const loose=moving.filter(w=>w.surface==='dirt'||w.surface==='gravel'||w.surface==='snow').length/Math.max(1,moving.length)
  const edge=moving.filter(w=>w.surface==='rumble').length
  const ratios=[14.3,21.3,29.7,39.5,50.2,66]
  const before=this.gear
  if(tick-this.lastShift>32&&!car.airborne){
   if(speed>ratios[this.gear]&&this.gear<5)this.gear++
   if(this.gear>0&&speed<ratios[this.gear-1]*.79)this.gear--
   if(this.gear!==before){this.play('shift',.52,this.gear>before?1.14:.94);this.lastShift=tick}
  }
  const dt=(tick-(old?.hud.tick||0))/120
  const ratio=sat((speed+scrub*.13)/ratios[this.gear])
  const target=car.airborne?4200+load*2920:1000+ratio*5900+load*620
  this.rpm+=(target-this.rpm)*(1-Math.exp(-Math.max(0,dt)*16))
  this.turbo(load,car.flowBoost?.strength??car.drift?.boost??0,tick,dt,this.gear>before)
  const pitch=sat((this.rpm-1050)/6270),coast=1-.56*sat(1-load)
  const shift=tick-this.lastShift<10?.36:1
  const onCam=sat((pitch-.55)*2.7)
  this.engine!.frequency.setTargetAtTime(1380+8400*load+pitch*1400,c.currentTime,.052)
  this.mix('idle',.47*sat(1.25-pitch*3.3),.87+1.5*pitch)
  this.mix('pull',sat(pitch*4.5)*(.52-.32*onCam)*coast*shift,.56+pitch*1.05,.037)
  this.mix('redline',onCam*.72*coast*shift,.49+pitch*.79,.042)
  const rush=car.flowBoost?.strength??0
  this.mix('wind',.49*sat(speed/41)**1.26+rush*.092,.71+.73*sat(speed/49)+rush*.114,.07)
  this.mix('scrub',(.6-.38*loose)*sat((scrub-1.15)/5.5),.88+sat(scrub/14)*.34,.032)
  this.mix('grit',sat(speed/21)*(.47*loose+.095*edge+(car.hull?.34:0)),.73+sat(speed/34)*.72,.035)
  if(!old)return
  const broken=f.hud.smashed?.length??0
  if(broken>(old.hud.smashed?.length??0)&&tick-this.lastStreet>11){
   const n=broken%4
   this.play('tear',.59,1.45+n*.12,0,.04,.29)
   this.play('bump',.43,1.08+n*.1,.04,.01,.28)
   this.lastStreet=tick
  }
  const impact=Math.max(0,...car.impacts.filter(i=>!i.id.startsWith('road')).map(i=>i.speed))
  if(impact>3.2&&tick-this.lastHit>25){
   this.play('hit',.31+sat(impact/15)*1.1,.88+.25*sat(impact/12));this.lastHit=tick
  }
  const landing=old.car.airborne&&!car.airborne
  const shock=Math.max(0,...car.wheels.map((w,i)=>w.contact?w.load-(old.car.wheels[i]?.load??0):0))
  if(tick>36&&tick-this.lastBump>21&&(landing||shock>6700||edge&&tick-this.lastBump>30)){
   this.play('bump',landing?1:.22+.37*sat(shock/11000),.9+.36*sat(speed/36));this.lastBump=tick
  }
  if((car.detached?.length||0)>(old.car.detached?.length||0))this.play('tear',1.5)
  if((old.car.tools.kick&&!car.tools.kick||!old.car.drift?.boost&&car.drift?.boost||!old.car.flowBoost&&car.flowBoost)&&tick-this.lastBoost>20){
   this.play('boost',.96);this.lastBoost=tick
  }
  if(f.hud.score>old.hud.score||!old.hud.passenger&&f.hud.passenger||f.hud.status==='finished')this.play('bell',1.6,f.hud.passenger?1.1:1)
 }
}
