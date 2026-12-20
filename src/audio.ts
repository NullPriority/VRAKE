import type {Actions,Snapshot} from './contracts'

const loops=['idle','pull','redline','wind','scrub','grit'] as const
const shots=['shift','boost','hit','bump','tear','horn','bell'] as const
type Loop=typeof loops[number]
type Shot=typeof shots[number]
type Voice={source:AudioBufferSourceNode;volume:GainNode}
const sat=(n:number)=>Math.max(0,Math.min(1,n))
/** The thirteen recordings are ElevenLabs Sound Effects v3 takes. Graph nodes
 * only play, filter and mix samples. Audio never determines grip or score. */
export class Motor{
 private ctx?:AudioContext
 private master?:GainNode
 private engine?:BiquadFilterNode
 private muted=false
 private buffers=new Map<Loop|Shot,AudioBuffer>()
 private voices=new Map<Loop,Voice>()
 private gear=0
 private rpm=1100
 private lastShift=-100
 private lastBump=-100
 private lastHit=-100
 private lastBoost=-100
 private failures:string[]=[]
 private loading=new Map([...loops,...shots].map(k=>[k,this.fetch(k)] as const))
 private async fetch(key:Loop|Shot){
  try{
   const r=await fetch(import.meta.env.BASE_URL+'sfx/'+key+'.mp3')
   if(!r.ok)throw Error(key)
   return await r.arrayBuffer()
  }catch{this.failures.push(key);return null}
 }
 get info(){return {decoded:this.buffers.size,errors:this.failures.slice(),state:this.ctx?.state||'locked',gear:this.gear+1,rpm:Math.round(this.rpm)}}
 unlock(){
  if(!window.AudioContext)return
  if(!this.ctx){
   const c=this.ctx=new AudioContext({latencyHint:'interactive'})
   const limiter=c.createDynamicsCompressor()
   limiter.threshold.value=-12;limiter.ratio.value=5;limiter.knee.value=8
   limiter.attack.value=.004;limiter.release.value=.15
   const master=this.master=c.createGain()
   master.gain.value=this.muted?0:.84
   master.connect(limiter);limiter.connect(c.destination)
   this.engine=c.createBiquadFilter()
   this.engine.type='lowpass';this.engine.frequency.value=3200
   this.engine.Q.value=.3;this.engine.connect(master)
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
      volume.connect(['pull','idle','redline'].includes(key)?this.engine!:master)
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
 private play(k:Shot,gain:number,rate=1){
  const c=this.ctx,buffer=this.buffers.get(k)
  if(!c||!this.master||!buffer)return
  const source=c.createBufferSource(),g=c.createGain()
  source.buffer=buffer
  source.playbackRate.value=rate
  g.gain.value=gain;source.connect(g);g.connect(this.master)
  source.start()
 }
 mute(value:boolean){
  this.muted=value
  if(this.ctx&&this.master)this.master.gain.setTargetAtTime(value?0:.84,this.ctx.currentTime,.025)
 }
 horn(){this.play('horn',.55)}
 stop(){for(const k of loops)this.mix(k,0,1,.025)}
 reset(){this.stop();this.gear=0;this.rpm=1100;this.lastShift=this.lastBump=this.lastHit=this.lastBoost=-100}
 update(f:Snapshot,old:Snapshot|null,a:Actions){
  const c=this.ctx
  if(!c||!this.master)return
  const car=f.car,tick=f.hud.tick,speed=car.speed,load=a.throttle
  const moving=car.wheels.filter(w=>w.contact&&!w.failed)
  const scrub=Math.max(0,...moving.map(w=>w.slipSpeed??0))
  const loose=moving.filter(w=>w.surface==='dirt'||w.surface==='gravel').length/Math.max(1,moving.length)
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
  const pitch=sat((this.rpm-1050)/6270),coast=1-.56*sat(1-load)
  const shift=tick-this.lastShift<10?.36:1
  const onCam=sat((pitch-.55)*2.7)
  this.engine!.frequency.setTargetAtTime(1380+8400*load+pitch*1400,c.currentTime,.052)
  this.mix('idle',.47*sat(1.25-pitch*3.3),.87+1.5*pitch)
  this.mix('pull',sat(pitch*4.5)*(.52-.32*onCam)*coast*shift,.56+pitch*1.05,.037)
  this.mix('redline',onCam*.72*coast*shift,.49+pitch*.79,.042)
  this.mix('wind',.41*sat(speed/43)**1.3,.76+.63*sat(speed/38))
  this.mix('scrub',(.6-.38*loose)*sat((scrub-1.15)/5.5),.88+sat(scrub/14)*.34,.032)
  this.mix('grit',sat(speed/21)*(.47*loose+.095*edge+(car.hull?.34:0)),.73+sat(speed/34)*.72,.035)
  if(!old)return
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
  if((old.car.tools.kick&&!car.tools.kick||!old.car.drift?.boost&&car.drift?.boost)&&tick-this.lastBoost>20){
   this.play('boost',.96);this.lastBoost=tick
  }
  if(f.hud.score>old.hud.score||!old.hud.passenger&&f.hud.passenger||f.hud.status==='finished')this.play('bell',1.6,f.hud.passenger?1.1:1)
 }
}
