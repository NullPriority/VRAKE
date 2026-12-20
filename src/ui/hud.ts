import { HZ, type Snapshot, type Track, type Tool, type V } from '../contracts'
import type {Streets} from '../world/streets'
import './hud.css'

const cream = '#fff5e4', ink = '#071c27', orange = '#ff883f', mint = '#7cf3ce'
const mph=(mps:number)=>Math.round(mps*3600/1609.344)
const yards=(m:number)=>Math.round(Math.max(0,m)/.9144)+' yd'
const clamp01=(n:number)=>Math.max(0,Math.min(1,n))
const two = (n:number) => String(n).padStart(2,'0')
function time(ticks:number, countdown=false) {
  const seconds = (countdown ? Math.ceil : Math.floor)(Math.max(0,ticks) / HZ)
  return Math.floor(seconds/60) + ':' + two(seconds%60)
}
const money = new Intl.NumberFormat('en-US')
const tools:Tool[] = ['kick','clamp','trim']
const icons = [
  'M2 4L10 12 2 20M12 4L20 12 12 20',
  'M4 4L12 12 20 4M12 4V12M4 19H20',
  'M3 12A9 9 0 0 1 18 5L21 8M21 3V8H16M21 12A9 9 0 0 1 6 19L3 16M3 21V16H8'
]
const buttons = {
  keyboard: ['1','2','3','WASD','Space','Esc','Q / E','T','S'],
  xbox: ['A','B','Y','RT','X','Menu','LB / RB','D-pad ↓','LT'],
  playstation: ['×','○','△','R2','□','Options','L1 / R1','D-pad ↓','L2'],
  generic: ['↓','→','↑','RT','←','Menu','LB / RB','D-pad ↓','LT'],
}
const passengers:Record<string,[string,string]> = {
  Nori: ['#ed7131','My valve kit’s in the back.'],
  Kei: ['#3b9ab3','Last ferry in a minute!'],
  Mina: ['#a4436c','Market opens any second.'],
  Sato: ['#d69b3a','Watch the film reels!'],
}

const arrows={
  straight:'M26 46V6 M10 22L26 6L42 22',
  turn:'M9 46V29Q9 18 20 18H45M33 6L45 18L33 30',
  sweep:'M10 46Q10 19 42 10M25 4L43 10L38 28',
  hairpin:'M9 47V22A15 15 0 0 1 39 22V39M28 28L39 40L49 28',
  jump:'M5 43H46M8 34L33 9M15 9H34V28',
  finish:'M10 48V6M12 8C24 1 32 17 45 9V31C33 38 24 22 12 29',
  stop:'M11 11H41V41H11Z'
}

type MotorDisplay={gear:number;rpm:number;state?:string}
/** Match the audio gearbox. With audio unavailable the strip indicates 0–120 mph. */
function instrument(){
  return `<div class="vr-readout">
    <div class="vr-wheel-info">
      <svg viewBox="0 0 40 42" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M6 11H34M20 11V31M6 31H34"/>
        ${Array.from({length:4},(_,i)=>`<g transform="translate(${i%2?33:7} ${i<2?11:31})" class="vr-hub" data-v="hub${i}">
          <rect x="-4.5" y="-7" width="9" height="14" rx="1.5" stroke="none" data-v="wheel${i}"/>
          <path d="M-5 -6L5 6M5 -6L-5 6" stroke="#ff7044" stroke-width="3.5"/>
        </g>`).join('')}
      </svg>
    </div>
    <strong data-v="speed">0</strong>
    <div class="vr-speed-unit"><b data-v="gear"></b><span>MPH</span></div>
  </div>
  <div class="vr-scale" aria-hidden="true">
   <div class="vr-scale-fill" data-v="speedBar"></div>
   <i data-v="needle"></i>
  </div>
  <div class="vr-track-info">
    <span data-v="surface"></span><span data-v="steer" class="vr-steer"><i></i></span><span data-v="rpm"></span>
  </div>`
}

const template = `
 <div class="vr-corner vr-left">
  <section class="vr-clock">
   <div class="vr-kicker vr-discipline"><i></i><b data-v="mode"></b><span>Practice</span></div>
   <div class="vr-time"><b data-v="time"></b><span data-v="frac"></span><small data-v="unit"></small></div>
   <div class="vr-progress" data-v="progress"><i data-v="distance"></i></div>
   <div class="vr-small" data-v="best"></div>
   <div class="vr-balance" data-v="balance">
    <div>Banked <b data-v="score"></b></div>
    <div>Pending <b data-v="pending"></b></div>
   </div>
   <div class="vr-small" data-v="tipline"></div>
  </section>
  <div class="vr-note" role="status" data-v="note"></div>
 </div>
 <div class="vr-corner vr-right">
  <section class="vr-waypoint" data-v="waypoint">
    <div class="vr-sign">
      <div class="vr-kicker" data-v="category"></div>
      <strong data-v="title"></strong>
      <div class="vr-summary"><b data-v="meters"></b><span data-v="subtitle"></span></div>
      <div class="vr-progress" data-v="hold"><i data-v="holdfill"></i></div>
    </div>
    <svg class="vr-direction" data-v="direction" viewBox="-5 -5 62 62" aria-hidden="true">
      <path data-v="pointer" stroke="currentColor" fill="none" stroke-width="6" stroke-linejoin="round"/>
    </svg>
  </section>
  <div class="vr-caution" data-v="caution"></div>
  <div class="vr-rider" data-v="rider">
   <svg viewBox="0 0 38 38" aria-hidden="true">
    <circle cx="19" cy="19" r="19" fill="#163849"/>
    <path fill="#df9d70" d="M8 14H30V21Q30 31 19 31T8 21Z"/>
    <path fill="currentColor" d="M4 36Q5 29 14 28L19 32L24 28Q33 29 34 36ZM6 14Q6 3 18 3Q30 3 30 12L36 14V16H6Z"/>
    <path stroke="#10222d" stroke-width="2.6" d="M17 18V21M25 18V21M19 25H24"/>
    <path fill="${cream}" d="M17 7L24 6L23 10L16 11Z"/>
   </svg>
   <div><div class="vr-kicker"><b data-v="ridername"></b><span>Fare time</span></div>
   <b data-v="deadline"></b></div>
  </div>
  <div class="vr-note" role="status" data-v="speech"></div>
 </div>
 <div class="vr-map">
  <canvas data-v="map" width="480" height="480" role="img" aria-label="Road map, car points up"></canvas>
 </div>
 <div class="vr-speed">
   <div class="vr-failure" data-v="failure" role="status"></div>
   <div class="vr-drift" data-v="drift" hidden>
     <div><strong data-v="slide"></strong><b data-v="slip"></b></div>
     <div class="vr-progress"><i data-v="charge"></i></div>
     <span data-v="exit"></span>
   </div>
   ${instrument()}
 </div>
 <div class="vr-center">
   <div class="vr-hint" data-v="hint"></div>
   <div class="vr-tools">${tools.map((name,i)=>`<div data-v="${name}" class="vr-tool">
    <kbd data-v="key${i}"></kbd>
    <span><b>${name}</b><small data-v="state${i}"></small></span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="bevel" stroke-width="3.2" aria-hidden="true"><path d="${icons[i]}"/></svg>
   </div>`).join('')}</div>
 </div>`

/** Horizontal forward vector projected from local -Z. Hold the last bearing on vertical jumps. */
function bearing(frame:Snapshot, last:number) {
  const {q}=frame.car
  const x=-2*(q.x*q.z+q.y*q.w), z=1-2*(q.x*q.x+q.y*q.y)
  return x*x+z*z>.03 ? Math.atan2(x,z) : last
}

type Bend={entry:number;exit:number;side:'right'|'left';radius:number;surface:string;sweep:number}
/** Bake the course circulation once. The apron and taxi map use the collision
 * footprints while the stage trace follows its continuous graded centerline. */
class Atlas {
  private roads=new Path2D()
  private route=new Path2D()
  private ramps=new Path2D()
  private blocks=new Path2D()
  private bends:Bend[]=[]
  private from=0
  private span=0
  private stages:number[]=[]
  constructor(track:Track) {
    if(track.mode==='descent'&&'links' in track){
      const street=track as Streets
      this.from=street.sectors[0].at
      this.span=street.finish-this.from
      this.stages=street.sectors.map(g=>(g.at-this.from)/this.span)
      this.route.moveTo(track.spawn.p.x,track.spawn.p.z)
      for(const link of street.links){
        if(link.id.startsWith('leap')||link.start+link.length<this.from)continue
        this.route.lineTo(link.b.x,link.b.z)
        if(link.start>=street.finish)break
        const sweep=Math.abs(link.bend),radius=link.length/sweep
        if(!sweep||radius>250)continue
        const last=this.bends.at(-1)
        const side=link.bend>0?'right':'left'
        const exit=link.start+link.length
        if(last&&last.side===side&&link.start-last.exit<10){
          last.exit=exit
          last.sweep+=sweep
          if(radius<last.radius){
            last.radius=radius
            last.surface=link.surface||'asphalt'
          }
        }else this.bends.push({entry:link.start,exit,side,radius,surface:link.surface||'asphalt',sweep})
      }
      this.bends=this.bends.filter(b=>b.sweep>.2)
    }
    for(const s of track.solids){
      if(s.kind!=='road'&&s.kind!=='wall')continue
      const ramp=/^(leap|launch|bump|curb)/.test(s.id)
      if(track.mode==='descent'&&!ramp)continue
      const dest=s.kind==='wall'?this.blocks:ramp?this.ramps:this.roads
      const {p,size,q}=s
      const a=(.5-q.y*q.y-q.z*q.z)*size.x
      const b=(q.x*q.z-q.y*q.w)*size.x
      const c=(q.x*q.z+q.y*q.w)*size.z
      const d=(.5-q.x*q.x-q.y*q.y)*size.z
      dest.moveTo(p.x-a-c,p.z-b-d)
      dest.lineTo(p.x+a-c,p.z+b-d)
      dest.lineTo(p.x+a+c,p.z+b+d)
      dest.lineTo(p.x-a+c,p.z-b+d)
      dest.closePath()
    }
  }
  sectors(){
    return this.stages.filter(x=>x>0&&x<1).map(x=>`<span style="left:${x*100}%"></span>`).join('')
  }
  // Advice is derived from the track geometry. No steering or braking is applied.
  corner(progress:number){
    const along=this.from+progress*this.span
    const bend=this.bends.find(b=>along<b.exit)
    if(!bend)return
    const {radius,side,surface}=bend
    const grip=surface==='dirt'?5.8:surface==='gravel'?6.2:7.7
    return {side,meters:Math.max(0,bend.entry-along),hairpin:radius<1/.045,sweep:radius>58,
      target:Math.sqrt(grip*radius),surface}
  }
  draw(ctx:CanvasRenderingContext2D, s:Snapshot, yaw:number){
    const {hud,car:{p}}=s
    const race=s.mode==='descent'
    const scale=s.mode==='fare'?.58:race?.48:.86
    const home=race?110:92
    ctx.setTransform(3,0,0,3,0,0)
    ctx.clearRect(0,0,160,160)
    ctx.save()
    ctx.translate(80,home)
    ctx.rotate(-yaw)
    ctx.scale(scale,scale)
    ctx.translate(-p.x,-p.z)
    ctx.lineJoin='round'
    ctx.lineCap='round'
    if(race){
      ctx.strokeStyle='#041320c9';ctx.lineWidth=7/scale;ctx.stroke(this.route)
      ctx.strokeStyle='#fffaf1e3';ctx.lineWidth=3.4/scale;ctx.stroke(this.route)
    }else{
      ctx.fillStyle='#192831a8';ctx.fill(this.roads)
      ctx.strokeStyle='#ebf7fb92';ctx.lineWidth=.75/scale;ctx.stroke(this.roads)
      ctx.fillStyle='#425966b8';ctx.fill(this.blocks)
    }
    ctx.fillStyle=orange;ctx.fill(this.ramps)
    ctx.strokeStyle=cream;ctx.lineWidth=.9/scale;ctx.stroke(this.ramps)
    if(hud.guide&&s.mode==='fare'){
      ctx.strokeStyle=mint;ctx.lineWidth=1.6/scale;ctx.setLineDash([3/scale,3/scale])
      ctx.beginPath();ctx.moveTo(p.x,p.z);ctx.lineTo(hud.guide.x,hud.guide.z);ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.strokeStyle=ink;ctx.lineWidth=1.4/scale
    for(const t of s.traffic){
      ctx.fillStyle=cream
      ctx.beginPath();ctx.arc(t.p.x,t.p.z,2.2/scale,0,Math.PI*2);ctx.fill();ctx.stroke()
    }
    ctx.restore()
    const project=(v:V)=>{
      const dx=v.x-p.x,dz=v.z-p.z
      const x=scale*(Math.cos(yaw)*dx+Math.sin(yaw)*dz)
      const y=scale*(Math.cos(yaw)*dz-Math.sin(yaw)*dx)+home-80
      const clamp=Math.max(1,Math.hypot(x,y)/62)
      return [80+x/clamp,80+y/clamp]
    }
    for(let i=hud.targets.length-1;i>=0;i--){
      const target=hud.targets[i]
      if(race&&Math.hypot(target.p.x-p.x,target.p.z-p.z)*scale>94)continue
      const [tx,ty]=project(target.p)
      ctx.fillStyle=target.type==='pickup'?orange:mint
      ctx.lineWidth=1.4;ctx.strokeStyle=ink
      if(race){
        ctx.beginPath();ctx.arc(tx,ty,4.6,0,Math.PI*2);ctx.fill();ctx.stroke()
      }else if(target.type==='pickup'){
        ctx.beginPath();ctx.arc(tx,ty,i===0?5:3.8,0,Math.PI*2);ctx.fill();ctx.stroke()
      }else{
        ctx.fillRect(tx-5,ty-5,10,10);ctx.strokeRect(tx-5,ty-5,10,10)
      }
      if(i===0){
        ctx.strokeStyle=cream;ctx.lineWidth=1.3;ctx.beginPath()
        ctx.arc(tx,ty,7,0,Math.PI*2);ctx.stroke()
      }
    }
    ctx.beginPath()
    ctx.moveTo(80,home-10);ctx.lineTo(87,home+8);ctx.lineTo(80,home+5);ctx.lineTo(73,home+8);ctx.closePath()
    ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
    ctx.strokeStyle=cream;ctx.lineWidth=1.6;ctx.stroke()
    ctx.fillStyle=orange;ctx.fill()
  }
}

export class DrivingHud {
  private root=document.createElement('div')
  private el:Record<string,HTMLElement>={}
  private map:CanvasRenderingContext2D|null
  private atlas?:Atlas
  private tick=-1
  private lastSurface="Asphalt"
  private lastMap=-100
  private yaw=0
  private family=''
  private best:number|null=null
  private rider=''
  private speechUntil=0
  private lastSpeech=-Infinity
  private lines=new Set<string>()
  constructor(parent:HTMLElement){
    this.root.className='vr-hud'
    this.root.innerHTML=template
    this.root.querySelectorAll<HTMLElement>('[data-v]').forEach(e=>{this.el[e.dataset.v!]=e})
    this.map=(this.el.map as HTMLCanvasElement).getContext('2d')
    this.visible(false)
    parent.appendChild(this.root)
  }
  track(track:Track){
    this.atlas=new Atlas(track)
    this.lastSurface="Asphalt"
    this.el.progress.querySelectorAll("span").forEach(stamp=>stamp.remove())
    this.el.progress.insertAdjacentHTML("beforeend",this.atlas.sectors())
    this.tick=-1;this.lastMap=-100;this.yaw=0
    this.rider='';this.lastSpeech=-Infinity;this.speechUntil=0;this.lines.clear()
  }
  visible(show:boolean){this.root.hidden=!show}
  dispose(){this.root.remove()}
  private text(key:string,s:string){
    const e=this.el[key]
    if(e.textContent!==s)e.textContent=s
  }
  private dialog(s:Snapshot){
    const {hud:h,car:c}=s
    const rider=h.passenger||''
    const changed=this.rider!==rider
    this.rider=rider
    this.el.rider.hidden=!rider
    if(!rider){
      this.el.speech.textContent=''
      return
    }
    const [color,intro]=passengers[rider]||[orange,'Let’s go!']
    this.el.rider.style.color=color
    this.text('ridername',rider)
    this.text('deadline',time(h.fareTicks,true))
    this.el.rider.classList.toggle('vr-urgent',h.fareTicks<5*HZ)
    let line=''
    if(changed)line=intro
    else if(c.roof)line='We’re upside down!'
    else if(h.fareTicks<5*HZ)line='We’re cutting it close.'
    else if(c.airborne)line='That’s quite a view!'
    else if(c.impacts.some(i=>i.speed>7))line='Easy on the corners!'
    else if(c.speed>26)line='Now we’re moving!'
    if(line&&!this.lines.has(line)&&h.tick-this.lastSpeech>=6*HZ){
      this.text('speech',line)
      this.lines.add(line)
      this.lastSpeech=h.tick
      this.speechUntil=h.tick+2.55*HZ
    }else if(h.tick>=this.speechUntil)this.text('speech','')
  }
  private drift(s:Snapshot,keys:string[]){
    const {drift:d}=s.car
    const e=this.el
    const show=!!d&&(d.active||d.boost>0||d.charge>0)
    e.drift.hidden=!show
    if(!d||!show)return
    const exit=d.boost>0
    const angle=Math.round(Math.abs(d.slip))
    const catchInput=keys===buttons.keyboard?d.slip>0?'A':'D':d.slip>0?'LS ←':'LS →'
    e.drift.classList.toggle('vr-boost',exit)
    e.drift.classList.toggle('vr-charged',d.charge>=1)
    this.text('slide',exit?'Exit boost':'Drift')
    this.text('slip',exit?keys[3].replace('WASD','W')+'  Throttle':
      (d.chain/HZ).toFixed(1)+' s   /   '+angle+'°')
    e.charge.style.transform='scaleX('+clamp01(exit?d.boost:d.charge)+')'
    this.text('exit',exit?'':d.cooldown>0?'Boost cooling':
      d.charge>=1?(angle<=7?'Hold straight':catchInput+'   Countersteer to exit'):
      'Charge   '+Math.floor(d.charge*100)+'%')
  }
  private motion(s:Snapshot,keys:string[],motor?:MotorDisplay){
    const {car:c}=s,e=this.el
    const speed=mph(c.speed),rev=motor&&motor.state!=='locked'?motor.rpm:0
    const fraction=clamp01(rev?rev/7600:speed/120)
    this.text('speed',String(speed))
    e.speed.classList.toggle('vr-triple',speed>99)
    this.text('gear',c.reverse?'R':rev?String(motor!.gear):'D')
    this.text('rpm',rev?Math.round(rev/100)*100+' rpm':'')
    e.speedBar.classList.toggle('vr-redline',rev>=6810)
    e.speedBar.style.transform='scaleX('+fraction+')'
    e.needle.style.left=100*fraction+'%'
    // Reflect wheel steer, not raw input. The steering mark can move with toe damage.
    const front=c.wheels.slice(0,2).filter(w=>!w.failed)
    const steer=front.reduce((a,w)=>a-w.steer,0)/Math.max(1,front.length)
    e.steer.style.setProperty('--lock',Math.max(-1,Math.min(1,steer/.58)).toFixed(3))
    const onGround=c.wheels.filter(w=>w.contact&&!w.failed)
    const surface=onGround.find(w=>w.surface&&w.surface!=='asphalt')?.surface??onGround[0]?.surface
    if(surface)this.lastSurface=surface
    this.text('surface',c.roof?'Roof':c.airborne?'Airborne':this.lastSurface)
    this.drift(s,keys)
    const issue:string[]=[], lost:string[]=[]
    for(let i=0;i<4;i++){
      const w=c.wheels[i],d=c.damage[i]
      const side=['FL','FR','RL','RR'][i]
      // A failed mount can still have an attached wheel. Only a solver-owned
      // detachment record removes its icon, independent of the damage amount.
      const gone=!!c.detached?.some(wheel=>wheel.index===i)
      e['hub'+i].classList.toggle('vr-gone',gone)
      if(gone){lost.push(side+' wheel lost');continue}
      e['wheel'+i].setAttribute('fill',w.failed?'#ff4c3c':d>.04?orange:w.contact?mint:'#648493')
      if(w.failed)issue.push(side+' mount failed')
      else if(d>.04)issue.push(side+' '+Math.round(d*100)+'%')
    }
    e.failure.classList.toggle('vr-loss',lost.length>0)
    this.text('failure',lost.length?[...lost,...issue].join(' / '):issue.length?'Damage · '+issue.join(' / '):'')
    return lost.length>0||c.wheels.some(w=>w.failed)
  }
  update(s:Snapshot,input:string,bestTicks:number|null,motor?:MotorDisplay){
    const {car:c,hud:h,mode}=s
    const family=input.toLowerCase()
    if(h.tick===this.tick&&input===this.family&&bestTicks===this.best)return
    if(h.tick<this.tick){
      this.lastMap=-100;this.yaw=0;this.rider='';this.lines.clear();this.lastSpeech=-Infinity;this.speechUntil=0
    }
    this.tick=h.tick;this.family=input;this.best=bestTicks
    const keys=family==='keyboard'?buttons.keyboard:family==='xbox'?buttons.xbox:family==='playstation'?buttons.playstation:buttons.generic
    const fare=mode==='fare',yard=mode==='yard',race=mode==='descent'
    const text=(k:string,v:string)=>this.text(k,v)
    const e=this.el
    if(this.root.dataset.mode!==mode)this.root.dataset.mode=mode
    this.yaw=bearing(s,this.yaw)
    text('mode',fare?'Fare Frenzy':yard?'Driving Yard':'Daily Descent')
    text('time',fare?time(h.limit-h.tick,true):time(h.tick))
    text('frac',fare?'':'.'+two(Math.floor(h.tick%HZ*100/HZ)))
    text('unit',fare?'Shift':race?Math.floor(100*h.progress)+'%':'')
    e.time.classList.toggle('vr-urgent',fare&&h.limit-h.tick<10*HZ)
    e.progress.hidden=yard
    e.distance.style.transform='scaleX('+(fare?1-h.progress:h.progress)+')'
    text('best',race&&bestTicks!==null?'Local best   '+time(bestTicks)+'.'+two(Math.floor(bestTicks%HZ*100/HZ))+(keys===buttons.keyboard?'   ·   G  Ghost':''):'')
    e.balance.hidden=!fare
    text('score',money.format(h.score))
    text('pending',h.passenger?'+'+money.format(h.pending):'—')
    const mult=1+Math.max(0,(h.variety??0)-1)*.25
    text('tipline',h.passenger?`Fare ${h.base??0}  ·  Speed +${h.bonus??0}  ·  Tips +${h.tips??0}`+(mult>1?`  ·  Style ×${mult}`:''):'')
    this.dialog(s)
    const target=h.targets[0]
    const aim=h.guide??target?.p
    const distance=target?Math.hypot(target.p.x-c.p.x,target.p.z-c.p.z):0
    const near=fare&&target&&distance<=9&&Math.abs(target.p.y-c.p.y)<1.5
    let title='',sub='',cat='',note='',caution='',range=''
    let arrow:keyof typeof arrows='straight', mirror=false, angle=0
    const activeRecovery=h.recovery>0&&!h.qualified
    if(fare){
      range=near?'Stop':target?yards(distance):''
      if(near)arrow='stop'
      else if(aim)angle=(Math.atan2(aim.x-c.p.x,c.p.z-aim.z)-this.yaw)*180/Math.PI
      cat=h.passenger?'Drop off':'Pick up'
      const [label,base,risk]=(target?.label||'All fares attempted').split(' · ')
      title=label
      sub=h.passenger&&target?(near?'Hold still to deliver':target.p.y>c.p.y+1.5?'Uphill':target.p.y<c.p.y-1.5?'Downhill':'Stop inside the bay'):
        target?`${base} pts · ${risk} · ${near?'Hold still':'Stop to board'}`:''
      if(h.dwell>0)sub=h.passenger?'Dropping off…':`${base} pts · ${risk} · Boarding…`
      // Only prompt for a stop on the last approach. The guide can first point
      // to a different intersection on the uphill side of the block.
      if(aim&&target&&!h.qualified&&!activeRecovery&&!c.airborne&&c.speed>2&&
        aim.x===target.p.x&&aim.z===target.p.z){
        const toward=((target.p.x-c.p.x)*c.v.x+(target.p.z-c.p.z)*c.v.z)/(distance||1)
        if(near||toward>c.speed*.89&&distance<c.speed*c.speed/16+c.speed*.4)
          caution=keys[8]+'   Brake for stop'
      }
      if(h.qualified||activeRecovery){
        cat='Road service';title=h.qualified?'Hold '+keys[7]+' to recover':h.message
        sub=h.qualified?'8 s · Lose pending fare':'Traffic and clock continue'
      }else if(!h.message.startsWith('Stop at ')&&!h.message.startsWith('Pick up')&&!h.message.includes(' → ')&&!h.dwell&&h.message!==title){
        note=h.message
      }
    }else if(race){
      const turn=this.atlas?.corner(h.progress)
      const jump=/jump|leap/i.test(h.message)
      const wrongWay=aim&&Math.cos(Math.atan2(aim.x-c.p.x,c.p.z-aim.z)-this.yaw)<-.6&&distance>10
      const call=!!turn&&turn.meters<Math.max(128,c.speed*4)
      cat=target?.label??'Finish'
      if(wrongWay){
        arrow='hairpin';title='Turn back';range=yards(distance)
      }else if(jump){
        arrow='jump';title='Jump left';sub='Road right'
      }else if(call){
        mirror=turn.side==='left'
        const hairpin=turn.hairpin||/^Hairpin/i.test(h.message)
        arrow=hairpin?'hairpin':turn.sweep?'sweep':'turn'
        title=(hairpin?'Hairpin ':turn.sweep?'Fast ':'')+turn.side
        range=turn.meters>3?yards(turn.meters):'Now'
        sub=turn.surface
        const brake=(c.speed**2-turn.target**2)/16+c.speed*.48
        const nearTurn=turn.meters<Math.max(22,c.speed*1.45)
        const braking=!c.airborne&&c.speed>turn.target+2.5&&turn.meters<brake
        if(hairpin&&turn.meters>1&&!c.drift?.active&&!c.airborne){
          const input=keys===buttons.keyboard?(mirror?'D → A':'A → D'):(mirror?'LS → ←':'LS ← →')
          if(turn.meters<79)sub='Scandinavian flick'
          if(nearTurn&&c.speed<turn.target+8)caution='Flick now    '+input
          else if(braking)caution=keys[8]+'   Brake for hairpin'
          else if(turn.meters<75)caution='Set up    '+input
        }else if(braking&&!c.drift?.active)caution=keys[8]+'   Brake for turn'
      }else{
        const finish=target?.type==='finish'
        arrow=finish?'finish':'straight';title=finish?'Finish':'Straight'
        range=yards(distance)
      }
    }else{
      cat='Proving ground'
      title=c.airborne?'Air control':h.tick===0?'Launch ramp':h.message.split(/\s+·\s+/)[0]
      sub=c.airborne?keys[6]+'  Roll':h.message.split(/\s+·\s+/)[1]||''
      arrow=c.airborne||c.p.z>-78?'jump':'straight'
    }
    e.direction.style.display=fare&&!target?'none':''
    e.pointer.setAttribute('d',arrows[arrow])
    e.pointer.setAttribute('transform',mirror?'translate(52 0) scale(-1 1)':'rotate('+angle.toFixed(1)+' 26 26)')
    e.waypoint.dataset.kind=arrow
    text('meters',range)
    text('category',cat);text('title',title);text('subtitle',sub);text('note',note)
    text('caution',caution)
    e.caution.classList.toggle('vr-flick',caution.startsWith('Flick')||caution.startsWith('Set up'))
    const hold=h.dwell||h.recovery
    e.hold.hidden=hold===0
    e.holdfill.style.transform='scaleX('+hold+')'
    const impaired=this.motion(s,keys,motor)
    for(const [i,t] of tools.entries()){
      const available=c.tools[t]
      const ready=t==='kick'||(t==='clamp'?c.wheels.some(w=>w.contact&&!w.failed):c.airborne&&!c.roof)
      const state=!available?'spent':ready?'ready':'wait'
      if(e[t].dataset.state!==state)e[t].dataset.state=state
      text('key'+i,keys[i]);text('state'+i,!available?'Used':ready?'Ready':t==='trim'?'Air only':'On road')
    }
    const emergency=impaired&&!c.airborne&&!c.roof&&!h.dwell&&!h.qualified&&!activeRecovery
    const hints=c.airborne&&!yard?`${keys[6]}  Roll`:
      emergency&&c.speed>6&&!c.reverse?keys[8]+'  Brake gently  ·  Reduced grip':
      emergency&&!fare&&c.speed<.5?(keys===buttons.keyboard?'R  Restart':keys[5]+' → Restart'):
      h.tick<2*HZ&&c.speed<8?`${keys[3]}  Drive    ·    ${keys[4]}  Handbrake    ·    ${keys[5]}  Pause`:
      fare&&c.speed<.45&&!c.reverse&&!h.dwell&&!h.qualified&&!activeRecovery?'Hold '+keys[8]+' for reverse':''
    text('hint',hints)
    if(this.map&&this.atlas&&h.tick-this.lastMap>=4){
      this.atlas.draw(this.map,s,this.yaw)
      this.lastMap=h.tick
    }
  }
}
