import type {Actions,Snapshot} from './contracts'
/** The entire audio bank is synthesized locally, including drivetrain harmonics and a filtered impact burst. */
export class Motor{
 private ctx?:AudioContext
 private out?:GainNode
 private rev?:GainNode
 private oscillators:OscillatorNode[]=[]
 private noise?:AudioBuffer
 private road?:GainNode
 private tires?:GainNode
 private rubber?:BiquadFilterNode
 private previousWheelLoss=0
 private muted=false
 unlock(){
  if(!window.AudioContext)return
  if(!this.ctx){
   const ctx=this.ctx=new AudioContext()
   this.out=ctx.createGain();this.out.gain.value=this.muted?0:.45;this.out.connect(ctx.destination)
   this.rev=ctx.createGain();this.rev.gain.value=0;this.rev.connect(this.out)
   for(const harmonic of [1,2,3,5]){
    const o=ctx.createOscillator(),g=ctx.createGain()
    o.type=harmonic<3?'triangle':'sine';o.frequency.value=40*harmonic
    g.gain.value=.62/harmonic;o.connect(g);g.connect(this.rev);o.start()
    this.oscillators.push(o)
   }
   this.noise=ctx.createBuffer(1,ctx.sampleRate*.4,ctx.sampleRate)
   const data=this.noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   const surface=(hz:number,q:number)=>{
    const src=ctx.createBufferSource(),g=ctx.createGain(),band=ctx.createBiquadFilter()
    band.type='bandpass';band.frequency.value=hz;band.Q.value=q;g.gain.value=0
    src.buffer=this.noise!;src.loop=true
    src.connect(band);band.connect(g);g.connect(this.out!);src.start()
    return {g,band}
   }
   this.road=surface(390,.67).g
   const rubber=surface(1570,8)
   this.tires=rubber.g
   this.rubber=rubber.band
  }
  if(this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{})
 }
 mute(m:boolean){this.muted=m;if(this.ctx&&this.out)this.out.gain.setTargetAtTime(m?0:.45,this.ctx.currentTime,.02)}
 private tone(start:number,end:number,duration:number,volume:number,delay=0){
  const c=this.ctx;if(!c||!this.out)return
  const at=c.currentTime+delay,o=c.createOscillator(),g=c.createGain()
  o.type='triangle';o.frequency.setValueAtTime(start,at);o.frequency.exponentialRampToValueAtTime(end,at+duration)
  g.gain.setValueAtTime(volume,at);g.gain.exponentialRampToValueAtTime(.0001,at+duration)
  o.connect(g);g.connect(this.out);o.start(at);o.stop(at+duration)
 }
 horn(){this.tone(349,349,.5,.44);this.tone(440,440,.5,.35)}
 stop(){if(this.ctx)for(const node of [this.rev,this.tires,this.road])node?.gain.setTargetAtTime(0,this.ctx.currentTime,.04)}
 update(f:Snapshot,old:Snapshot|null,a:Actions){
  const c=this.ctx
  if(!c||!this.out||!this.rev)return
  const car=f.car,v=car.speed
  const loss=car.detached?.length||0
  const slip=Math.max(0,...car.wheels.map(w=>w.contact?w.slipSpeed||0:0))
  const scrape=loss>0&&car.hull?Math.min(.42,v*.042):0
  this.road?.gain.setTargetAtTime(Math.min(.2,v*.0048)*(car.airborne?.34:1),c.currentTime,.08)
  this.tires?.gain.setTargetAtTime(Math.min(.64,Math.max(0,slip-1.35)*.14)+scrape,c.currentTime,.032)
  this.rubber?.frequency.setTargetAtTime(scrape?560:1100+Math.min(520,slip*62)+70*Math.sin(f.hud.tick*.11),c.currentTime,.045)
  if(loss>this.previousWheelLoss){this.tone(790,134,.34,.42);this.tone(200,53,.52,.6,.034)}
  this.previousWheelLoss=loss
  if(f.hud.status==='finished')for(const [i,n] of [392,493.88,587.33,783.99].entries())this.tone(n,n,.7,.42,.09*i)
  const rev=38+v*1.7+Math.min(75,((v+1)%12)*4.5)+a.throttle*(car.airborne?57:18)
  this.oscillators.forEach((o,i)=>o.frequency.setTargetAtTime(rev*[1,2,3,5][i],c.currentTime,.085))
  this.rev.gain.setTargetAtTime(.115+a.throttle*.145+Math.min(.14,v*.004),c.currentTime,.06)
  if(!old)return
  if(old.car.tools.kick&&!car.tools.kick)this.tone(86,327,.45,.45)
  if(old.hud.score<f.hud.score||!old.hud.passenger&&f.hud.passenger){
   const melody=old.hud.score<f.hud.score?[554,659,880,1108]:[392,523]
   melody.forEach((n,i)=>this.tone(n,n,.45,.34,i*.082))
  }
  const peak=Math.max(0,...car.impacts.map(i=>i.speed))
  if(peak>2&&this.noise){
   const at=c.currentTime,b=c.createBufferSource(),g=c.createGain(),filter=c.createBiquadFilter()
   b.buffer=this.noise;filter.type='lowpass';filter.frequency.value=630+peak*85
   g.gain.setValueAtTime(Math.min(.92,peak/13),at);g.gain.exponentialRampToValueAtTime(.0001,at+.37)
   b.connect(filter);filter.connect(g);g.connect(this.out);b.start()
   this.tone(96,26,.25,.56)
  }
 }
}
