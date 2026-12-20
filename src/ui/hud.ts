import { HZ, type Snapshot, type Track, type Tool, type V } from '../contracts'
import type {Streets} from '../world/streets'
import './hud.css'

const cream = '#fff2d6', ink = '#082431', orange = '#ff782e', mint = '#5bf2cc'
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

const arc = 'M28.7 123A67 67 0 1 1 131.3 123'
function speedDial(){
  const ticks=Array.from({length:41},(_,i)=>`<path transform="rotate(${230+6.5*i} 80 80)" d="M80 19v${i%4?3:7}" />`).join('')
  return `<svg class="vr-dial" viewBox="0 0 160 160" aria-hidden="true">
    <g stroke="#85a8b4" stroke-width="1.6" fill="none">${ticks}</g>
    <path d="${arc}" fill="none" stroke="#456471" stroke-width="6"/>
    <path d="${arc}" fill="none" stroke="${orange}" stroke-width="6" stroke-dasharray="200" pathLength="200" data-v="needle"/>
    <path d="M80 4V19" stroke="${cream}" stroke-width="3" data-v="tip"/>
    <g data-v="axles" fill="none" stroke="currentColor" stroke-width="2.5">
      <path d="M65 121H95M80 121V141M65 141H95"/>
      ${Array.from({length:4},(_,i)=>`<g transform="translate(${i%2?94:66} ${i<2?121:141})" class="vr-hub" data-v="hub${i}">
       <rect x="-4" y="-6" width="8" height="12" rx="2" stroke="none" data-v="wheel${i}"/>
       <path d="M-4 -5L4 5M4 -5L-4 5" stroke="#ff7044" stroke-width="3"/>
      </g>`).join('')}
    </g>
  </svg>`
}

const template = `
 <div class="vr-corner vr-left">
  <section class="vr-ticket vr-clock">
   <div class="vr-kicker"><b data-v="mode"></b><span>Practice</span></div>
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
  <section class="vr-ticket vr-waypoint">
    <div class="vr-direction" data-v="direction">
      <svg viewBox="0 0 40 40" aria-hidden="true"><path data-v="pointer" fill="currentColor" d="M20 2L35 35L20 28L5 35Z"/></svg>
      <b data-v="meters"></b>
    </div>
    <div class="vr-sign">
      <div class="vr-kicker" data-v="category"></div>
      <strong data-v="title"></strong>
      <span class="vr-small" data-v="subtitle"></span>
      <div class="vr-progress" data-v="hold"><i data-v="holdfill"></i></div>
    </div>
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
 <div class="vr-map vr-round">
  <canvas data-v="map" width="400" height="400" role="img" aria-label="Road map, car points up"></canvas>
 </div>
 <div class="vr-speed vr-round">
   ${speedDial()}
   <div class="vr-readout"><strong data-v="speed"></strong><span data-v="gear"></span></div>
   <div class="vr-failure" data-v="failure" role="status"></div>
 </div>
 <div class="vr-center">
   <div class="vr-hint" data-v="hint"></div>
   <div class="vr-tools">${tools.map((name,i)=>`<div data-v="${name}" class="vr-tool"><kbd data-v="key${i}"></kbd>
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

/** Each road is a projected OBB. Cache the resulting paths once per scene. */
class Atlas {
  private roads=new Path2D()
  private route=new Path2D()
  private ramps=new Path2D()
  private blocks=new Path2D()
  private bends:{entry:number; exit:number; side:string}[]=[]
  private from=0
  private span=0
  constructor(track:Track) {
    if(track.mode==='descent'&&'links' in track){
      const street=track as Streets
      this.from=street.sectors[0].at
      this.span=street.finish-this.from
      this.route.moveTo(track.spawn.p.x,track.spawn.p.z)
      for(const link of street.links){
        if(link.id.startsWith('leap'))continue
        this.route.lineTo(link.b.x,link.b.z)
        if(!link.bend)continue
        const last=this.bends.at(-1)
        const side=link.bend>0?'Right':'Left'
        if(last&&last.side===side&&link.start-last.exit<.1)last.exit+=link.length
        else this.bends.push({entry:link.start,exit:link.start+link.length,side})
      }
    }
    for(const s of track.solids){
      if(s.kind!=='road'&&s.kind!=='wall')continue
      const dest=s.kind==='wall'?this.blocks:/^(leap|launch|bump|curb)/.test(s.id)?this.ramps:this.roads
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
  // Advisory only. Gate progress and all driving decisions stay with the Worker.
  corner(progress:number){
    const along=this.from+progress*this.span
    const bend=this.bends.find(b=>along<b.exit)
    if(!bend)return
    return {side:bend.side,meters:Math.max(0,Math.ceil(bend.entry-along))}
  }
  draw(ctx:CanvasRenderingContext2D, s:Snapshot, yaw:number){
    const {hud,car:{p}}=s
    const scale=s.mode==='fare'?.67:s.mode==='descent'?.58:.96
    const home=97
    ctx.setTransform(2.5,0,0,2.5,0,0)
    ctx.clearRect(0,0,160,160)
    ctx.save()
    ctx.translate(80,home)
    ctx.rotate(-yaw)
    ctx.scale(scale,scale)
    ctx.translate(-p.x,-p.z)
    ctx.strokeStyle='#ffffff13';ctx.lineWidth=.8/scale
    ctx.beginPath()
    const x=Math.floor(p.x/40)*40, z=Math.floor(p.z/40)*40
    for(let k=-240;k<=240;k+=40){
      ctx.moveTo(x+k,z-240);ctx.lineTo(x+k,z+240)
      ctx.moveTo(x-240,z+k);ctx.lineTo(x+240,z+k)
    }
    ctx.stroke()
    ctx.fillStyle='#618694'
    ctx.fill(this.roads)
    ctx.fillStyle='#173d4c';ctx.fill(this.blocks)
    if(s.mode==='descent'){
      ctx.lineWidth=1.65/scale;ctx.strokeStyle=cream
      ctx.setLineDash([4/scale,3/scale]);ctx.stroke(this.route);ctx.setLineDash([])
    }
    ctx.fillStyle=orange;ctx.fill(this.ramps)
    ctx.strokeStyle=cream;ctx.lineWidth=1/scale;ctx.stroke(this.ramps)
    if(hud.guide && s.mode==='fare'){
      ctx.strokeStyle=cream;ctx.lineWidth=2/scale;ctx.setLineDash([4/scale,3/scale])
      ctx.beginPath();ctx.moveTo(p.x,p.z);ctx.lineTo(hud.guide.x,hud.guide.z);ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.strokeStyle=ink
    for(const t of s.traffic){
      ctx.fillStyle=cream
      ctx.beginPath();ctx.arc(t.p.x,t.p.z,2.5/scale,0,Math.PI*2);ctx.fill();ctx.stroke()
    }
    ctx.restore()
    const project=(v:V)=>{
      const dx=v.x-p.x,dz=v.z-p.z
      const x=scale*(Math.cos(yaw)*dx+Math.sin(yaw)*dz)
      const y=scale*(Math.cos(yaw)*dz-Math.sin(yaw)*dx)+home-80
      const clamp=Math.max(1,Math.hypot(x,y)/68)
      return [80+x/clamp,80+y/clamp]
    }
    for(let i=hud.targets.length-1;i>=0;i--){
      const target=hud.targets[i]
      const [tx,ty]=project(target.p)
      ctx.fillStyle=target.type==='pickup'?orange:mint
      ctx.lineWidth=1.8;ctx.strokeStyle=ink
      if(target.type==='pickup'){
        ctx.beginPath();ctx.arc(tx,ty,i===0?6:4.5,0,Math.PI*2)
        ctx.fill();ctx.stroke()
      }else {
        ctx.fillRect(tx-5,ty-5,10,10);ctx.strokeRect(tx-5,ty-5,10,10)
      }
      if(i===0){
        ctx.strokeStyle=cream;ctx.lineWidth=1.5;ctx.beginPath()
        ctx.arc(tx,ty,8.5,0,Math.PI*2);ctx.stroke()
      }
    }
    ctx.beginPath()
    ctx.moveTo(80,home-11);ctx.lineTo(88,home+8);ctx.lineTo(80,home+5);ctx.lineTo(72,home+8);ctx.closePath()
    ctx.fillStyle=cream;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.stroke()
    ctx.fillStyle=orange;ctx.beginPath();ctx.arc(80,home,2.5,0,Math.PI*2);ctx.fill()
  }
}

export class DrivingHud {
  private root=document.createElement('div')
  private el:Record<string,HTMLElement>={}
  private map:CanvasRenderingContext2D|null
  private atlas?:Atlas
  private tick=-1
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
  update(s:Snapshot,input:string,bestTicks:number|null){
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
    text('mode',fare?'Fare Frenzy':yard?'Proving ground':'Daily Descent')
    text('time',fare?time(h.limit-h.tick,true):time(h.tick))
    text('frac',fare?'':'.'+two(Math.floor(h.tick%HZ*100/HZ)))
    text('unit',fare?'Shift':race?Math.floor(100*h.progress)+'%':'Run')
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
    e.direction.hidden=!target
    if(aim){
      const angle=(near?0:Math.atan2(aim.x-c.p.x,c.p.z-aim.z)-this.yaw)*180/Math.PI
      e.pointer.setAttribute('transform','rotate('+angle.toFixed(1)+' 20 20)')
      text('meters',near?'Stop':Math.round(distance)+' m')
    }
    let title='',sub='',cat='',note='',caution=''
    const activeRecovery=h.recovery>0&&!h.qualified
    if(fare){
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
      const [a,b]=h.message.split(' · ')
      cat=target?.type==='finish'?'Finish':'Next gate'
      title=b||a
      if(b)sub=a
      if(a.includes('jump')){title=target?.label||'Route split';sub=h.message}
      const turn=this.atlas?.corner(h.progress)
      if(turn&&turn.meters<86&&!a.includes('jump')){
        sub=turn.meters>4?turn.side+' turn in '+turn.meters+' m':'Turn '+turn.side.toLowerCase()
        const braking=(c.speed**2-15.5**2)/16+c.speed*.35
        if(c.speed>18&&!c.airborne&&turn.meters<braking)caution=keys[8]+'   Brake for turn'
      }
    }else{
      cat='Driving yard'
      title=c.airborne?'Air control':h.tick===0?'Launch ramp':h.message.split('   ·   ')[0]
      sub=c.airborne?keys[6]+'  Roll':h.message.split('   ·   ')[1]||''
    }
    text('category',cat);text('title',title);text('subtitle',sub);text('note',note)
    text('caution',caution)
    const hold=h.dwell||h.recovery
    e.hold.hidden=hold===0
    e.holdfill.style.transform='scaleX('+hold+')'
    const speed=Math.round(c.speed*3.6)
    text('speed',String(speed))
    text('gear',c.reverse?'R   ·   km/h':c.airborne?'Air   ·   km/h':'km/h')
    e.needle.setAttribute('stroke-dashoffset',String(200-Math.min(200,speed)))
    e.tip.setAttribute('transform','rotate('+(230+Math.min(200,speed)*1.3)+' 80 80)')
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
    text('failure',lost.length?[...lost,...issue].join(' / '):issue.length?'Damage · '+issue.join(' / '):'')
    for(const [i,t] of tools.entries()){
      const available=c.tools[t]
      const ready=t==='kick'||(t==='clamp'?c.wheels.some(w=>w.contact&&!w.failed):c.airborne&&!c.roof)
      const state=!available?'spent':ready?'ready':'wait'
      if(e[t].dataset.state!==state)e[t].dataset.state=state
      text('key'+i,keys[i]);text('state'+i,!available?'Used':ready?'Ready':t==='trim'?'Air only':'On road')
    }
    const impaired=lost.length>0||c.wheels.some(w=>w.failed)
    const emergency=impaired&&!c.airborne&&!c.roof&&!h.dwell&&!h.qualified&&!activeRecovery
    const hints=c.airborne&&!yard?`${keys[6]}  Roll`:
      emergency&&c.speed>6&&!c.reverse?keys[8]+'  Brake gently  ·  Reduced grip':
      emergency&&!fare&&c.speed<.5?(keys===buttons.keyboard?'R  Restart':keys[5]+' → Restart'):
      h.tick<4*HZ?`${keys[3]}  Drive    ·    ${keys[4]}  Handbrake    ·    ${keys[5]}  Pause`:
      fare&&c.speed<.45&&!c.reverse&&!h.dwell&&!h.qualified&&!activeRecovery?'Hold '+keys[8]+' for reverse':''
    text('hint',hints)
    if(this.map&&this.atlas&&h.tick-this.lastMap>=4){
      this.atlas.draw(this.map,s,this.yaw)
      this.lastMap=h.tick
    }
  }
}
