import type {Bindings} from '../input/bindings'
import {advice} from '../plateau/racing'
import {decisionChart} from '../plateau/chart'
import {roads as hillside} from '../plateau/streets'
import {offset as sectionPoint} from '../plateau/geo/ribbon'
import { HZ, type Snapshot, type Track, type Tool, type V, type RouteOption, type Dent } from '../contracts'
import type {Streets} from '../world/streets'
import {stage,streetPoint,commitStation,type Branch,type EndlessPiece,type EndlessStage} from '../world/endless'
import {dispatchBay,coastSpeed} from '../modes/curb'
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
  keyboard: ['1','2','3','WASD','X / Space','Esc','Q / E','T','S','A','D','W','I','K'],
  tilt: ['Boost','','','Gas','Handbrake','Pause','Gas ↔','Handbrake','Gas ↓'],
  touch: ['Boost','','','Gas','Handbrake','Pause','Gas ↔','Handbrake','Gas ↓'],
  xbox: ['A','B','Y','RT','X','Menu','LB / RB','D-pad ↓','LT'],
  playstation: ['×','○','△','R2','□','Options','L1 / R1','D-pad ↓','L2'],
  generic: ['↓','→','↑','RT','←','Menu','LB / RB','D-pad ↓','LT'],
}
const colors=['#e95717','#116d91','#ffefd3','#91489d']
// Lowerworks keeps its original palette and its three roads to a single stop.
const directions={
  safe: {color:'#27e7be',icon:'M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6ZM8 12L11 15L16 9',dash:[7,3]},
  fast: {color:'#ff6526',icon:icons[0],dash:[3.4,3.4]},
  stunt:{color:'#ffd22a',icon:'M3 21H21M4 17L18 3M8 3H19V14',dash:[10,3,2,3]}
}
const downhill={
  fast:{color:'#ff3944',label:'Red',description:'Narrow · Heavy traffic',icon:icons[0]},
  safe:{color:'#319eff',label:'Blue',description:'Sweeps · Jumps',icon:directions.stunt.icon},
  stunt:{color:'#ffd22a',label:'Yellow',description:'Drifts · Jumps',icon:'M4 21C4 16 20 16 20 12S4 8 4 3M1 6L4 3L7 6'}
}
const destination=(r:RouteOption)=>r.destination??r.via.at(-1)!
const matches=(r:RouteOption,id?:string)=>r.id===id||r.risk===id
const byLane=(a:RouteOption,b:RouteOption)=>destination(a).x-destination(b).x
const lanes=['Left','Center','Right']
const goalColor='#b67aff'
const routeLegend=Array.from({length:3},(_,i)=>`
  <div class="vr-route" data-v="route${i}" hidden>
   <svg viewBox="0 0 24 24" aria-hidden="true"><path data-v="icon${i}"/></svg>
   <div class="vr-option">
    <b data-v="name${i}"></b>
    <span><strong data-v="risk${i}"></strong><i data-v="first${i}"></i></span>
   </div>
   <div class="vr-estimate">
    <b data-v="eta${i}"></b>
    <span data-v="length${i}"></span>
   </div>
  </div>`).join('')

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
// Solver indices run in opposing pairs. Keep the car nose up even when
// tumbling so damage and wheel-loss locations remain easy to read.
const panels=[
  ['FL fender','M11 11L20 9V26L10 28Z'],
  ['FR fender','M49 11L40 9V26L50 28Z'],
  ['RL fender','M10 56L20 55V73L11 71Z'],
  ['RR fender','M50 56L40 55V73L49 71Z'],
  ['Front bumper','M11 11Q11 3 18 2Q30 0 42 2Q49 3 49 11L40 9H20Z'],
  ['Rear bumper','M11 71L20 73H40L49 71Q49 80 43 80H17Q11 80 11 71Z'],
  ['Hood','M20 9H40V26Q30 24 20 26Z'],
  ['Trunk','M20 62Q30 64 40 62V73H20Z'],
  ['FL door','M13 27L17 26L18 35V42H13Z'],
  ['FR door','M47 27L43 26L42 35V42H47Z'],
  ['RL door','M13 42H18V55L13 56Z'],
  ['RR door','M47 42H42V55L47 56Z'],
  ['Roof','M22 35H38V53H22Z'],
  ['Windshield','M17 26Q30 23 43 26L38 35H22Z'],
  ['Rear glass','M22 53H38L40 62Q30 64 20 62Z'],
  ['Left sill','M9 28L13 27V56H9Z'],
  ['Right sill','M51 28L47 27V56H51Z'],
  ['Left roof rail','M17 26L22 35V53L20 60L18 55V35Z'],
  ['Right roof rail','M43 26L38 35V53L40 60L42 55V35Z'],
]
// Preserve even small nonzero hits and reserve 0 HP for a full loss.
const percentDamage=(n=0)=>n<=0?0:n>=1?100:Math.max(1,Math.min(99,Math.round(n*100)))
/** The driving instrument and the paused breakdown use the same thresholds. */
const damageColor=(percent:number)=>percent>=65?'red':percent>=30?'orange':percent?'yellow':''
// Inward normal in car coordinates. The diagram faces up, so +Z is down.
function impactDirection({x,y,z}:V){
  const vertical=Math.abs(y)>Math.hypot(x,z)
  const bearing=(Math.round(Math.atan2(z,x)*4/Math.PI)+8)%8
  const side=vertical?(y<0?'above':'below'):
    ['left','front left','front','front right','right','rear right','rear','rear left'][bearing]
  const arrow=vertical?(y<0?'⊗':'⊙'):['→','↘','↓','↙','←','↖','↑','↗'][bearing]
  return {side,arrow,vertical}
}
function impactMarker({p,n}:Dent){
  // Map the physical contact along the 4.5 m sedan to the 40 × 80 body plan.
  const x=bound(30+p.x*40/1.82,10,50),y=bound(41+p.z*80/4.5,2,80)
  const angle=Math.atan2(n.z,n.x)*180/Math.PI
  const mark=impactDirection(n).vertical?
    '<circle r="6"/>'+(n.y<0?'<path d="M-3 -3L3 3M3 -3L-3 3"/>':'<circle r="1.5" fill="#071e2a"/>'):
    `<path transform="rotate(${angle})" d="M-17 -2H-8V-6L1 0L-8 6V2H-17Z"/>`
  return `<g transform="translate(${x} ${y})" stroke="#071e2a" fill="#fff" stroke-width="1.5">${mark}</g>`
}
export function bodyReport(sections?:number[],dents:Dent[]=[]){
  if(!sections?.some(n=>n>0))return ''
  // Multiple blows to the same section share one HP readout. Keep its deepest
  // retained strike, excluding marks from a section that has been repaired.
  const hits=new Map<number,Dent>()
  let deepest:Dent|undefined
  for(const dent of dents){
    if(!panels[dent.section]||!sections[dent.section]||!dent.depth)continue
    if(dent.depth>(hits.get(dent.section)?.depth??0))hits.set(dent.section,dent)
    if(!deepest||dent.depth>deepest.depth)deepest=dent
  }
  const order=panels.map((_,i)=>i).sort((a,b)=>(sections[b]??0)-(sections[a]??0))
  const count=order.filter(i=>sections[i]>0).length
  const rows=order.map(i=>{
    const damage=percentDamage(sections[i]),hit=hits.get(i)
    const impact=hit?impactDirection(hit.n):null
    const icon=impact?`<i aria-label="Hit from ${impact.side}" title="Hit from ${impact.side}">${impact.arrow}</i>`:''
    return `<li data-level="${damageColor(damage)}" data-panel="${i}"><span>${panels[i][0]}</span>${icon}<b>${100-damage}<small> HP</small></b></li>`
  }).join('')
  const diagram=panels.map(([,path],i)=>
    `<path d="${path}" data-level="${damageColor(percentDamage(sections[i]))}"/>`
  ).join('')
  const headline=deepest?`Hit from ${impactDirection(deepest.n).side}`:'Lowest HP'
  const focus=deepest?.section??order[0]
  return `<div class="vr-impact">
    <svg viewBox="-8 -16 76 114" aria-label="Impact map, car points up" role="img" stroke="#041d2b" stroke-linejoin="round" fill="#7e9aa9">
     ${diagram}${deepest?impactMarker(deepest):''}
    </svg>
    <div><h3>Body damage</h3>
     <strong>${count} of ${panels.length} hit</strong>
     <p>${headline} · ${panels[focus][0]}</p>
    </div>
   </div><ul>${rows}</ul>`
}
/** Match the audio gearbox. With audio unavailable the strip indicates 0–120 mph. */
function instrument(){
  return `<div class="vr-readout">
    <div class="vr-wheel-info">
      <svg viewBox="-2 0 64 82" data-v="body" role="img" aria-label="Body condition" stroke="#041d2b" stroke-width="1.5" stroke-linejoin="round">
        ${panels.map(([label,path],i)=>`<path d="${path}" class="vr-section" data-v="section${i}"><title>${label}</title></path>`).join('')}
        ${Array.from({length:4},(_,i)=>`<g transform="translate(${i%2?55:5} ${i<2?18:64})" class="vr-hub" data-v="hub${i}">
          <rect x="-4.5" y="-8" width="9" height="16" rx="1.5" data-v="wheel${i}"/>
          <path d="M-5 -7L5 7M5 -7L-5 7" stroke="#ff7044" stroke-width="4"/>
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
    <span data-v="drive"></span><span data-v="surface"></span><span data-v="steer" class="vr-steer"><i></i></span><span data-v="rpm"></span>
  </div>`
}

const template = `
 <div class="vr-corner vr-left">
  <section class="vr-clock">
   <div class="vr-kicker vr-discipline"><i></i><b data-v="mode"></b><span data-v="tier">Practice</span></div>
   <div class="vr-time"><b data-v="time"></b><span data-v="frac"></span><small data-v="unit"></small></div>
   <div class="vr-progress" data-v="progress"><i data-v="distance"></i></div>
   <div class="vr-small vr-best" data-v="best"></div>
   <div class="vr-skill-total" data-v="totalSkills" hidden>Skill points <b data-v="skillPoints"></b></div>
   <div class="vr-balance" data-v="balance">
    <div>Banked <b data-v="score"></b></div>
    <div>Pending <b data-v="pending"></b></div>
    <div>Jobs <b data-v="jobs"></b></div>
   </div>
   <div class="vr-speed-tip" data-v="lives" hidden><span data-v="meterName"></span><b data-v="meterPoints"></b><i data-v="meterBar"></i></div>
   <div class="vr-small vr-tipline" data-v="tipline"></div>
  </section>
  <div class="vr-note" role="status" data-v="note"></div>
  <div class="vr-credit" role="status" data-v="credit" hidden>
    <strong data-v="points"></strong><span data-v="skill"></span>
  </div>
  <div class="vr-repair" role="status" data-v="repair" hidden></div>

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
  <div class="vr-guidance" data-v="guidance" hidden>
   <svg viewBox="0 0 24 24" aria-hidden="true"><path data-v="guidedIcon"/></svg>
   <span data-v="nextTurn"></span><b data-v="turnLength"></b>
  </div>
  <div class="vr-caution" data-v="caution"></div>
  <div class="vr-rider" data-v="rider">
   <svg viewBox="-5 -5 48 48" aria-hidden="true">
    <circle cx="19" cy="19" r="19" fill="#163849"/>
    <circle cx="19" cy="19" r="21.5" fill="none" stroke="#05141eef" stroke-width="3.7"/>
    <circle cx="19" cy="19" r="21.5" fill="none" stroke-width="3" pathLength="100" stroke-dasharray="100" transform="rotate(-90 19 19)" data-v="deadlineRing"/>
    <path fill="#df9d70" d="M8 14H30V21Q30 31 19 31T8 21Z"/>
    <path fill="currentColor" d="M4 36Q5 29 14 28L19 32L24 28Q33 29 34 36ZM6 14Q6 3 18 3Q30 3 30 12L36 14V16H6Z"/>
    <path stroke="#10222d" stroke-width="2.6" d="M17 18V21M25 18V21M19 25H24"/>
    <path fill="${cream}" d="M17 7L24 6L23 10L16 11Z"/>
   </svg>
   <div><div class="vr-kicker"><b data-v="ridername"></b><span>Fare time</span></div>
   <b data-v="deadline"></b></div>
  </div>
 </div>
 <div class="vr-map">
  <div class="vr-map-label"><span data-v="pace"></span><span data-v="zoom"></span></div>
  <canvas data-v="map" width="480" height="480" role="img" aria-label="Road map, car points up"></canvas>
  <section class="vr-routes" data-v="routes" aria-label="Trip routes" hidden>
    <div class="vr-route-label"><span data-v="decision">Steer to choose</span><b data-v="trip">Est. trip</b></div>
    ${routeLegend}
  </section>
 </div>
 <div class="vr-speed">
   <div class="vr-failure" data-v="failure" role="status"></div>
   <div class="vr-condition" data-v="condition"></div>
   <div class="vr-drift" data-v="drift" hidden>
     <div><strong data-v="slide"></strong><b data-v="slip"></b></div>
     <div class="vr-progress"><i data-v="charge"></i></div>
     <span data-v="exit"></span>
   </div>
   ${instrument()}
 </div>
 <div class="vr-center">
   <div class="vr-flight" data-v="flight" hidden>
    <span data-v="pitch"></span>
    <svg viewBox="-25 -16 50 32" aria-hidden="true" fill="none">
      <path d="M-22 0H-6L0 4L6 0H22" stroke="#fffaf1" stroke-width="2.5"/>
      <path data-v="slope" d="M-13 0H13" stroke="currentColor" stroke-width="3"/>
    </svg>
    <span data-v="bank"></span>
   </div>
   <div class="vr-feedback" data-v="feedback" role="status" hidden>
    <b data-v="action"></b><div class="vr-progress" data-v="rescue" hidden><i data-v="recovery"></i></div>
   </div>
   <div class="vr-hint" data-v="hint"></div>
   <div class="vr-thrust" data-v="thrust" hidden>
     <kbd data-v="boostKey"></kbd><b data-v="boostTitle"></b>
     <div class="vr-tank"><i data-v="tank"></i></div>
     <span data-v="boostStatus"></span>
   </div>
   <div class="vr-tools" data-v="tools">${tools.map((name,i)=>`<div data-v="${name}" class="vr-tool">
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

const chartHeight=188
const viewWidth=154
const forks:Branch[]=['shared','safe','fast','stunt']
const branchInk=(key:Branch)=>key==='shared'?'#e4f2fc':downhill[key].color
const lengthXZ=(a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z)
const headingXZ=(a:V,b:V)=>Math.atan2(b.x-a.x,a.z-b.z)

function traceRoad(course:EndlessStage){
 const lanes=forks.map(key=>{
  const parts=course.pieces.filter(m=>m.kind!=='launch'&&m.branch===key)
  const deck=new Path2D(),edge=new Path2D(),line=new Path2D(),grass=new Path2D()
  if(course.plateau){
   const slices:{a:V;b:V}[]=[]
   for(const f of hillside(course)){
    if(f.branch!==key||f.type==='cross'||f.type==='cut')continue
    for(let i=1;i<f.sections.length;i++){
     const a=f.sections[i-1],b=f.sections[i]
     const l=sectionPoint(a,-a.width*.5),r=sectionPoint(a,a.width*.5)
     const u=sectionPoint(b,-b.width*.5),v=sectionPoint(b,b.width*.5)
     deck.moveTo(l.x,l.z);deck.lineTo(r.x,r.z);deck.lineTo(v.x,v.z);deck.lineTo(u.x,u.z);deck.closePath()
     if(a.leftWall){edge.moveTo(l.x,l.z);edge.lineTo(u.x,u.z)}
     if(a.rightWall){edge.moveTo(r.x,r.z);edge.lineTo(v.x,v.z)}
    }
   }
   const via=course.routes.find(r=>r.risk===key)?.via??[]
   for(let i=0;i<via.length;i++){
    const b=via[i]
    if(i){line.lineTo(b.x,b.z);slices.push({a:via[i-1],b})}
    else line.moveTo(b.x,b.z)
   }
   return {key,parts:slices,deck,edge,line,grass}
  }
  let prev:EndlessPiece|undefined
  for(const m of parts){
    const a=streetPoint(m,0,-m.widthA/2),b=streetPoint(m,0,m.widthA/2)
    const c=streetPoint(m,1,m.widthB/2),d=streetPoint(m,1,-m.widthB/2)
    const surface=m.shortcut?grass:deck
    surface.moveTo(a.x,a.z);surface.lineTo(b.x,b.z);surface.lineTo(c.x,c.z);surface.lineTo(d.x,d.z);surface.closePath()
    if(m.leftWall){edge.moveTo(a.x,a.z);edge.lineTo(d.x,d.z)}
    if(m.rightWall){edge.moveTo(b.x,b.z);edge.lineTo(c.x,c.z)}
    if(m.shortcut||m.plaza||m.crossing)continue
    if(!prev||lengthXZ(prev.b,m.a)>.01)line.moveTo(m.a.x,m.a.z)
    line.lineTo(m.b.x,m.b.z)
    prev=m
  }
  return {key,parts:parts.filter(m=>!m.shortcut&&!m.plaza&&!m.crossing),deck,edge,line,grass}
 })
 const ramp=new Path2D()
 for(const m of course.pieces.filter(m=>m.kind==='launch')){
  for(const t of [.05,.55]){
   const a=streetPoint(m,t,-m.widthA*.41),b=streetPoint(m,t+.28,0),c=streetPoint(m,t,m.widthA*.41)
   ramp.moveTo(a.x,a.z);ramp.lineTo(b.x,b.z);ramp.lineTo(c.x,c.z)
  }
 }
 return {course,lanes,ramp}
}

/** Upcoming note and distance are measured along the branch, not as the
 * crow flies. The turn arrow uses the sign of the change in road heading. */
function roadCue(s:Snapshot,lane:ReturnType<typeof traceRoad>['lanes'][number],bend:(p:V,angle:number)=>void){
 const {car:{p},hud:h}=s
 const target=h.targets[0]
 if(!target)return ''
 const dist=lengthXZ(target.p,p)
 if(target.type==='pickup'||dist<39)return (dist<8?'Stop':target.type==='drop'?'Drop':'Pickup')+' · '+yards(dist)
 const segments=lane.parts
 let i=0,nearest=Infinity,ahead=0
 for(const [j,m] of segments.entries()){
  const length=lengthXZ(m.a,m.b)
  const dx=m.b.x-m.a.x,dz=m.b.z-m.a.z
  const fraction=clamp01(((p.x-m.a.x)*dx+(p.z-m.a.z)*dz)/(length*length||1))
  const d=Math.hypot(m.a.x+fraction*dx-p.x,m.a.z+fraction*dz-p.z)
  if(d<nearest){nearest=d;i=j;ahead=(1-fraction)*length+(fraction===0?d:0)}
 }
 if(!segments[i])return 'Junction'
 const first=headingXZ(segments[i].a,segments[i].b)
 for(let j=i+1;j<segments.length&&ahead<84;j++){
  const m=segments[j]
  const theta=headingXZ(m.a,m.b)-first
  const turn=Math.atan2(Math.sin(theta),Math.cos(theta))
  if(Math.abs(turn)>.29){
    bend(m.a,headingXZ(m.a,m.b))
    return (turn>0?'Right':'Left')+' · '+yards(ahead)
  }
  ahead+=lengthXZ(m.a,m.b)
 }
 return 'Straight ahead'
}

/** Heading-up local map plus a fixed downhill overview. Only the active
 * district can be generated before the driver commits to a destination. */
class StageChart {
 private current:ReturnType<typeof traceRoad>
 constructor(readonly index:number,readonly origin:number,readonly theme:Track['theme'],readonly seed?:number){
  this.current=traceRoad(stage(index,origin,theme,seed))
 }
 paint(ctx:CanvasRenderingContext2D,s:Snapshot,yaw:number,zoom:number,face:number){
  const {car:{p},hud:h}=s
  const current=this.current,course=current.course
  if(course.plateau&&!h.locked&&(h.passenger||h.service?.phase==='boarding')&&zoom===1)return decisionChart(ctx,s,course,face)
  const routes=h.routes?.length?h.routes:course.routes
  const route=h.passenger?routes.find(r=>matches(r,h.choice)):undefined
  const risk=route?.risk
  const target=h.targets[0]
  const live=current.lanes.find(l=>l.key===risk)??current.lanes[0]
  const scale=1.22*zoom,x=viewWidth/2,y=chartHeight*.77
  const co=Math.cos(yaw),si=Math.sin(yaw)
  const project=(v:V)=>({x:x+scale*((v.x-p.x)*co+(v.z-p.z)*si),y:y+scale*((v.z-p.z)*co-(v.x-p.x)*si)})
  ctx.setTransform(3,0,0,3,0,0)
  ctx.clearRect(0,0,mapWidth,chartHeight)
  ctx.save();ctx.beginPath();ctx.rect(0,0,viewWidth,chartHeight);ctx.clip()
  ctx.translate(x,y);ctx.rotate(-yaw);ctx.scale(scale,scale);ctx.translate(-p.x,-p.z)
  ctx.lineCap='round';ctx.lineJoin='round'
  const sx=Math.floor(p.x/20)*20,sz=Math.floor(p.z/20)*20
  ctx.beginPath()
  for(let i=-360;i<=360;i+=20){
   ctx.moveTo(sx+i,sz-360);ctx.lineTo(sx+i,sz+360)
   ctx.moveTo(sx-360,sz+i);ctx.lineTo(sx+360,sz+i)
  }
  ctx.strokeStyle='#a7cbd61f';ctx.lineWidth=.7/scale;ctx.stroke()
  if(h.connector?.length){
   ctx.beginPath()
   for(const v of h.connector)ctx.lineTo(v.x,v.z)
   ctx.strokeStyle='#50697a';ctx.lineWidth=14;ctx.stroke()
   ctx.strokeStyle=orange;ctx.lineWidth=(h.cut?1.5:3)/scale;ctx.stroke()
   if(h.shortcut?.length){
    ctx.beginPath()
    for(const v of h.shortcut)ctx.lineTo(v.x,v.z)
    ctx.strokeStyle='#ffdb57';ctx.lineWidth=(h.cut?3.4:1.8)/scale
    ctx.setLineDash(h.cut?[]:[4/scale,3/scale]);ctx.stroke();ctx.setLineDash([])
   }
  }
   for(const lane of current.lanes){
    ctx.fillStyle='#4b8b63';ctx.fill(lane.grass)
    ctx.fillStyle=lane===live?'#617782':'#3a5363';ctx.fill(lane.deck)
    ctx.strokeStyle='#bcd1d9';ctx.lineWidth=.85/scale;ctx.stroke(lane.edge)
   }
   for(const lane of current.lanes){
    const color=branchInk(lane.key)
    const selected=lane===live
    ctx.strokeStyle=color;ctx.lineWidth=selected?Math.min(4.2/scale,5):2.2/scale
    ctx.setLineDash(selected||lane.key==='shared'?[]:[4/scale,3/scale]);ctx.stroke(lane.line)
   }
   ctx.setLineDash([3.5/scale,2.2/scale])
   ctx.lineWidth=2.2/scale;ctx.strokeStyle='#e0fff3'
   for(const link of course.crossings){
    ctx.beginPath()
    for(const p of link.via)ctx.lineTo(p.x,p.z)
    ctx.stroke()
   }
   ctx.setLineDash([])
   for(const f of course.plateau?hillside(course).filter(f=>f.type==='cut'||f.type==='cross'):course.features??[]){
    if(f.kind==='driveway'||f.kind==='median')continue
    const active=h.diversion?.label===f.name&&h.diversion.active
    // Hidden side streets reveal their trace only once committed. The
    // fork map still shows the primary roads and actual intersections.
    if(course.plateau&&'type' in f&&f.type==='cut'&&!active)continue
    ctx.beginPath()
    for(const p of f.guide)ctx.lineTo(p.x,p.z)
    ctx.lineWidth=Math.max(3/scale,f.width*.54);ctx.strokeStyle='#102838';ctx.stroke()
    ctx.lineWidth=(active?2.6:1.5)/scale;ctx.strokeStyle=f.kind==='transfer'?'#ff98d6':active?'#fff8b8':'#77dec7'
    ctx.setLineDash([4/scale,2/scale]);ctx.stroke();ctx.setLineDash([])
    if(f.launch){
     ctx.fillStyle=ctx.strokeStyle;ctx.beginPath()
     ctx.arc(f.launch.x,f.launch.z,2.8/scale,0,Math.PI*2);ctx.fill()
    }
   }
   ctx.lineWidth=1.6/scale;ctx.strokeStyle='#ffdf41';ctx.stroke(current.ramp)
   for(const solid of course.solids){
    if(solid.kind!=='prop'||s.car.broken.includes(solid.id))continue
    ctx.fillStyle='#ffb568';const d=2.8/scale
    ctx.fillRect(solid.p.x-d/2,solid.p.z-d/2,d,d)
   }
   const pick=target?.type==='pickup'?target.p:course.pickup
   ctx.globalAlpha=1;ctx.lineWidth=1.8/scale
   ctx.fillStyle='#ff8e29bb';ctx.strokeStyle='#ffd291'
   const {halfWidth:w,halfLength:l}=dispatchBay
   ctx.fillRect(pick.x-w,pick.z-l,2*w,2*l);ctx.strokeRect(pick.x-w,pick.z-l,2*w,2*l)
   for(const r of course.plateau?[route??routes[1]]:routes){
    const drop=r===route&&target?.type==='drop'?target.p:destination(r)
    const color=downhill[r.risk].color
    ctx.fillStyle=color+'92';ctx.strokeStyle=r===route?cream:color;ctx.beginPath()
    ctx.arc(drop.x,drop.z,9,0,Math.PI*2);ctx.fill();ctx.stroke()
   }
  ctx.restore()
  // The live traffic list includes cross-traffic off the visible map.
  for(const t of s.traffic){
   const q=project(t.p)
   if(q.x<3||q.x>viewWidth-3||q.y<3||q.y>chartHeight-3)continue
   ctx.beginPath();ctx.arc(q.x,q.y,2.7,0,Math.PI*2)
   ctx.fillStyle=cream;ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle=ink;ctx.stroke()
  }
  if(s.leader){
   const q=project(s.leader)
   leaderPin(ctx,bound(q.x,6,viewWidth-6),bound(q.y,6,chartHeight-6))
  }
  const cue=roadCue(s,live,(v,angle)=>{
   const q=project(v)
   if(q.x<9||q.x>viewWidth-9||q.y<9||q.y>chartHeight-9||Math.hypot(x-q.x,y-q.y)<22)return
   ctx.save();ctx.translate(q.x,q.y);ctx.rotate(angle-yaw)
   ctx.beginPath();ctx.moveTo(-5.5,3);ctx.lineTo(0,-3);ctx.lineTo(5.5,3)
   ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle=ink;ctx.stroke()
   ctx.lineWidth=2.6;ctx.strokeStyle=cream;ctx.stroke();ctx.restore()
  })
  const beacon=(v:V,title:string,color:string)=>{
   const q=project(v)
   const far=q.x<0||q.y<0||q.x>viewWidth||q.y>chartHeight
   if(far)title+='  '+yards((route&&remaining(p,route,h.guide))??lengthXZ(p,v))
   const w=title.length*6.3+9
   const bx=bound(q.x,w/2+3,viewWidth-w/2-3),by=bound(q.y,19,chartHeight-14)
   ctx.save();ctx.translate(bx,by)
   ctx.fillStyle=color;ctx.strokeStyle=ink;ctx.lineWidth=1.5
   ctx.beginPath();ctx.roundRect(-w/2,-14,w,13,1.7);ctx.fill();ctx.stroke()
   ctx.fillStyle=route?.risk==='fast'?cream:'#071523';ctx.textAlign='center';ctx.font='700 10px Barlow,Arial'
   ctx.fillText(title,0,-4)
   ctx.restore()
  }
  if(target)beacon(target.p,lengthXZ(target.p,p)<8?'STOP':target.type==='drop'?'DROP':'PICKUP',route?downhill[route.risk].color:'#ffaf55')
  ctx.save();ctx.translate(x,y);ctx.rotate(face-yaw)
  ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(8,8);ctx.lineTo(0,5);ctx.lineTo(-8,8);ctx.closePath()
  ctx.fillStyle=cream;ctx.strokeStyle=ink;ctx.lineWidth=2.4;ctx.fill();ctx.stroke();ctx.restore()
  // Full leg schematic remains visible even when zooming into a single bend.
  ctx.fillStyle='#051621dc';ctx.fillRect(viewWidth,0,mapWidth-viewWidth,chartHeight)
  const chartX=(viewWidth+mapWidth)/2
  const start=h.connector?.[0]??course.pickup
  const end=Math.min(...routes.map(r=>destination(r).z))
  const k=(chartHeight-38)/Math.max(1,start.z-end)
  const span=course.plateau?Math.max(1,...routes.flatMap(r=>r.via.map(q=>Math.abs(q.x-course.pickup.x)))):Math.max(1,...routes.map(r=>Math.abs(destination(r).x-course.pickup.x)))
  const X=(v:V)=>chartX+bound((v.x-course.pickup.x)/span,-1.2,1.2)*27
  const Y=(v:V)=>chartHeight-13-bound((start.z-v.z)*k,0,chartHeight-38)
  const trace=(points:V[],color:string,selected:boolean)=>{
   ctx.beginPath()
   for(const v of points)ctx.lineTo(X(v),Y(v))
   ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=selected?3.4:1.9
   ctx.globalAlpha=selected?1:h.locked?.4:.88;ctx.stroke();ctx.globalAlpha=1
  }
  // Draw the selected route last so its shared approach stays visible.
  for(const link of course.crossings){
   const midpoint=(link.start+link.end)*.5
   const points=routes.filter(r=>r.risk==='fast'||r.risk===link.branch).map(r=>
     r.via.reduce((a,b)=>Math.abs(course.pickup.z-a.z-midpoint)<Math.abs(course.pickup.z-b.z-midpoint)?a:b))
   trace(points,'#cbfff3',false)
  }
  for(const r of routes)if(r!==route)trace(r.via,downhill[r.risk].color,false)
  if(route)trace(route.via,downhill[route.risk].color,true)
  for(const f of course.plateau?hillside(course).filter(f=>f.type==='cut'||f.type==='cross'):course.features??[]){
   if(f.kind==='median'||f.kind==='driveway')continue
   const active=h.diversion?.label===f.name&&h.diversion.active
   if(course.plateau&&'type' in f&&f.type==='cut'&&!active)continue
   ctx.setLineDash(active?[]:[3,2])
   trace(f.guide,f.kind==='transfer'?'#ff98d6':'#77dec7',!!active)
   ctx.setLineDash([])
  }
  if(h.connector?.length)trace(h.connector,orange,!h.cut)
  if(h.shortcut?.length)trace(h.shortcut,'#ffdc61',!!h.cut)
  for(const r of course.plateau?[route??routes[1]]:routes){
   const v=r===route&&target?.type==='drop'?target.p:destination(r)
   const style=downhill[r.risk]
   ctx.save();ctx.translate(X(v),Y(v)-9)
   ctx.fillStyle=style.color;ctx.strokeStyle=cream;ctx.lineWidth=2
   ctx.beginPath();ctx.roundRect(-9,-10,18,19,3);ctx.fill()
   if(r===route)ctx.stroke()
   ctx.translate(-6,-6.5);ctx.scale(.5,.5);ctx.lineWidth=3
   ctx.strokeStyle=r.risk==='fast'?cream:ink
   ctx.stroke(new Path2D(style.icon));ctx.restore()
  }
  if(s.leader)leaderPin(ctx,X(s.leader),Y(s.leader))
  for(const v of [pick,p]){
   ctx.fillStyle=v===p?cream:orange
   ctx.beginPath();ctx.arc(X(v),Y(v),v===p?4.2:3.3,0,Math.PI*2)
   ctx.lineWidth=1.4;ctx.strokeStyle=ink;ctx.fill();ctx.stroke()
  }
  return h.passenger&&!h.locked?'Fork · '+yards(commitStation-(course.pickup.z-p.z)):cue
 }
}
function leaderPin(ctx:CanvasRenderingContext2D,x:number,y:number){
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4)
 ctx.fillStyle='#4bffff';ctx.strokeStyle='#002031';ctx.lineWidth=1.45
 ctx.fillRect(-3.65,-3.65,7.3,7.3);ctx.strokeRect(-3.65,-3.65,7.3,7.3);ctx.restore()
}
function bound(value:number,a:number,b:number){return Math.max(a,Math.min(b,value))}

type Point={x:number;y:number}
const routePaths=new Map<RouteOption['risk'],Path2D>()
const mapWidth=240,mapHeight=152

// Offset near-coincident segments slightly so choices along opposite sides of
// one avenue remain legible even when they share the same first junction.
function offsetLine(points:Point[],amount:number){
  return points.map((p,i)=>{
    const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)]
    const dx=next.x-prev.x,dy=next.y-prev.y,ratio=amount/(Math.hypot(dx,dy)||1)
    return {x:p.x-dy*ratio,y:p.y+dx*ratio}
  })
}

function firstMove(via:V[],heading:number){
  for(let i=1;i<via.length;i++){
    const a=via[i-1],b=via[i]
    if(Math.hypot(a.x-b.x,a.z-b.z)<1)continue
    const h=Math.atan2(b.x-a.x,a.z-b.z)
    const delta=Math.atan2(Math.sin(h-heading),Math.cos(h-heading))
    if(Math.abs(delta)>2.55)return 'Turn back'
    if(Math.abs(delta)>.18)return (i>1?'Then ':'Start ')+(delta>0?'right':'left')
    heading=h
  }
  return 'Straight'
}

function remaining(p:V,route:RouteOption,guide?:V){
  if(!guide)return
  const i=route.via.findIndex(q=>q.x===guide.x&&q.z===guide.z)
  if(i<0)return
  let length=0
  for(let k=i;k<route.via.length;k++){
    const next=route.via[k]
    length+=Math.hypot(next.x-p.x,next.y-p.y,next.z-p.z)
    p=next
  }
  return length
}

// Fit every advertised branch plus the driver and service markers in the
// heading-up view. No destination arrows are clipped to an arbitrary radius.
function taxiMap(ctx:CanvasRenderingContext2D,s:Snapshot,yaw:number,roads:Path2D,blocks:Path2D,ramps:Path2D,zoom:number){
  const {hud:h,car:{p}}=s
  const routes=h.routes??[]
  const co=Math.cos(yaw),si=Math.sin(yaw)
  const rotate=(v:V)=>({x:(v.x-p.x)*co+(v.z-p.z)*si,y:(v.z-p.z)*co-(v.x-p.x)*si})
  let left=-12,right=12,top=-12,bottom=12
  const include=(v:V)=>{
    const q=rotate(v)
    left=Math.min(left,q.x);top=Math.min(top,q.y)
    right=Math.max(right,q.x);bottom=Math.max(bottom,q.y)
  }
  for(const r of routes)for(const v of r.via)include(v)
  for(const t of h.targets)include(t.p)
  if(h.guide)include(h.guide)
  const scale=zoom*Math.min(1.55,(mapWidth-40)/(right-left),(mapHeight-42)/(bottom-top))
  const tx=bound((mapWidth-scale*(right+left))*.5,25,mapWidth-25),ty=bound((mapHeight-scale*(bottom+top))*.5+3,26,mapHeight-17)
  const screen=(v:V)=>{
    const q=rotate(v)
    return {x:tx+q.x*scale,y:ty+q.y*scale}
  }
  ctx.setTransform(3,0,0,3,0,0)
  ctx.clearRect(0,0,mapWidth,mapHeight)
  ctx.save()
  ctx.translate(tx,ty);ctx.rotate(-yaw);ctx.scale(scale,scale);ctx.translate(-p.x,-p.z)
  // Subdued marine grid shows the map's rotation over the harbor.
  ctx.beginPath()
  const gx=Math.floor(p.x/26)*26,gz=Math.floor(p.z/26)*26
  for(let i=-546;i<=546;i+=26){
    ctx.moveTo(gx+i,gz-546);ctx.lineTo(gx+i,gz+546)
    ctx.moveTo(gx-546,gz+i);ctx.lineTo(gx+546,gz+i)
  }
  ctx.strokeStyle='#87c4cf21';ctx.lineWidth=.8/scale;ctx.stroke()
  ctx.fillStyle='#47616f';ctx.fill(roads)
  ctx.fillStyle='#172e39';ctx.fill(blocks)
  ctx.strokeStyle='#9cc2c7';ctx.lineWidth=.7/scale;ctx.stroke(blocks)
  ctx.fillStyle='#cfb571';ctx.fill(ramps)
  ctx.restore()
  ctx.lineCap='round';ctx.lineJoin='round'
  for(const t of s.traffic){
    const marker=screen(t.p)
    ctx.fillStyle=cream;ctx.strokeStyle=ink;ctx.lineWidth=1
    ctx.beginPath();ctx.arc(marker.x,marker.y,2.4,0,Math.PI*2);ctx.fill();ctx.stroke()
  }
  const ways=routes.map(r=>{
    const lane={stunt:-3.8,safe:0,fast:3.8}[r.risk]
    const pts=offsetLine(r.via.map(screen),lane)
    const path=new Path2D()
    for(const [index,v] of pts.entries()){
      if(index===0)path.moveTo(v.x,v.y)
      else path.lineTo(v.x,v.y)
    }
    return {path,pts,r,chosen:r.id===h.choice}
  }).sort((a,b)=>Number(a.chosen)-Number(b.chosen))
  for(const {path,chosen} of ways){
    ctx.strokeStyle=ink;ctx.lineWidth=chosen?6.4:4.8;ctx.stroke(path)
  }
  for(const {r,path,chosen} of ways){
    const style=directions[r.risk]
    ctx.strokeStyle=style.color;ctx.lineWidth=chosen?4.1:2.5
    ctx.setLineDash(chosen?[]:style.dash)
    ctx.stroke(path)
  }
  ctx.setLineDash([])
  // Icons are anchored to the most distinct part of each route, avoiding
  // overlap near shared departure and arrival points.
  const occupied=[{x:tx,y:ty},...h.targets.map(t=>screen(t.p))]
  for(const {pts,r,chosen} of ways){
    let best:Point|undefined,space=0
    for(let i=1;i<pts.length;i++){
      for(const k of [.25,.5,.75]){
        const a=pts[i-1],b=pts[i]
        const x=a.x+(b.x-a.x)*k,y=a.y+(b.y-a.y)*k
        const margin=Math.min(x,y,mapWidth-x,mapHeight-y)
        const score=Math.min(2*margin,...occupied.map(o=>Math.hypot(o.x-x,o.y-y)))
        if(score>space){space=score;best={x,y}}
      }
    }
    if(!best||space<19)continue
    occupied.push(best)
    ctx.save();ctx.translate(best.x,best.y)
    ctx.beginPath();ctx.arc(0,0,8.6,0,2*Math.PI)
    ctx.fillStyle=chosen?directions[r.risk].color:ink;ctx.fill()
    ctx.lineWidth=1.4;ctx.strokeStyle=chosen?ink:directions[r.risk].color;ctx.stroke()
    ctx.scale(.58,.58);ctx.translate(-12,-12)
    if(!routePaths.has(r.risk))routePaths.set(r.risk,new Path2D(directions[r.risk].icon))
    ctx.lineWidth=3;ctx.stroke(routePaths.get(r.risk)!);ctx.restore()
  }
  if(h.guide){
    const t=screen(h.guide)
    ctx.strokeStyle=cream;ctx.setLineDash([2,3]);ctx.lineWidth=1.6
    ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(t.x,t.y);ctx.stroke();ctx.setLineDash([])
  }
  for(let i=h.targets.length-1;i>=0;i--){
    const target=h.targets[i],marker=screen(target.p),goal=target.type==='drop'
    ctx.save();ctx.translate(marker.x,marker.y)
    ctx.lineWidth=1.65;ctx.strokeStyle=i===0?cream:ink
    ctx.fillStyle=goal?goalColor:orange
    ctx.beginPath();ctx.arc(0,0,goal?9.4:i===0?7.8:5.3,0,2*Math.PI);ctx.fill();ctx.stroke()
    if(goal){
      ctx.strokeStyle=ink;ctx.lineWidth=1.7
      ctx.beginPath();ctx.moveTo(-3.7,5.5);ctx.lineTo(-3.7,-5)
      ctx.lineTo(4.6,-3);ctx.lineTo(-3.7,.5);ctx.fillStyle=cream;ctx.fill();ctx.stroke()
    }else{
      ctx.fillStyle=ink;ctx.beginPath();ctx.arc(0,0,i===0?3.1:2.1,0,2*Math.PI);ctx.fill()
    }
    ctx.restore()
  }
  ctx.fillStyle=cream;ctx.strokeStyle=ink;ctx.lineWidth=2.4
  ctx.beginPath();ctx.moveTo(tx,ty-10);ctx.lineTo(tx+7,ty+7);ctx.lineTo(tx,ty+4.6);ctx.lineTo(tx-7,ty+7)
  ctx.closePath();ctx.fill();ctx.stroke()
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
  private stageMap?:StageChart
  draw(ctx:CanvasRenderingContext2D, s:Snapshot, yaw:number,zoom:number,face:number){
    if(s.hud.endless){
      const index=s.hud.stage??0
      const origin=s.hud.stageX??0
      if(this.stageMap?.index!==index||this.stageMap.origin!==origin||this.stageMap.theme!==s.hud.theme||this.stageMap.seed!==s.hud.plateauSeed)this.stageMap=new StageChart(index,origin,s.hud.theme,s.hud.plateauSeed)
      return this.stageMap.paint(ctx,s,yaw,zoom,face)
    }
    if(s.mode==='fare')return taxiMap(ctx,s,yaw,this.roads,this.blocks,this.ramps,zoom)
    const {hud,car:{p}}=s
    const race=s.mode==='descent'
    const scale=(race?.48:.86)*zoom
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
    if(s.leader){
      const [gx,gy]=project(s.leader)
      leaderPin(ctx,bound(gx,5,155),bound(gy,5,155))
      ctx.beginPath()
    }
    ctx.moveTo(80,home-10);ctx.lineTo(87,home+8);ctx.lineTo(80,home+5);ctx.lineTo(73,home+8);ctx.closePath()
    ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
    ctx.strokeStyle=cream;ctx.lineWidth=1.6;ctx.stroke()
    ctx.fillStyle=orange;ctx.fill()
  }
}

export class DrivingHud {
  private level=2
  private zoom=1
  private mapYaw=0
  private readonly steps=[.5,.75,1,1.5,2,3]
  zoomStep(dir:1|-1){
    this.level=Math.max(0,Math.min(this.steps.length-1,this.level+dir))
    this.lastMap=-100
  }
  private root=document.createElement('div')
  private el:Record<string,HTMLElement>={}
  private map:CanvasRenderingContext2D|null
  private atlas?:Atlas
  private tick=-1
  private lastSurface="Asphalt"
  private lastMap=-100
  private yaw=0
  private keyboardHints=buttons.keyboard.slice()
  private family=''
  private offerKey=''
  private selected=''
  private lastCredit=-1
  private best:number|null=null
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
    const taxi=track.mode==='fare'
    const canvas=this.el.map as HTMLCanvasElement
    canvas.width=taxi?mapWidth*3:480
    canvas.height=taxi?mapHeight*3:480
    this.offerKey=this.selected=''
    this.lastCredit=-1
    this.el.routes.hidden=true
    this.el.guidance.hidden=true
    this.tick=-1;this.lastMap=-100;this.yaw=0;this.mapYaw=0
    this.zoom=this.steps[this.level]
    this.root.classList.toggle('vr-downhill',!!track.endless)
    if(track.endless)canvas.height=3*chartHeight

  }
  visible(show:boolean,boarding=false){
    this.root.hidden=!show&&!boarding
    // Keep the same composited instrument layer through the pickup sweep.
    // At one alpha step it can rasterize before the 82% camera handoff.
    this.root.classList.toggle('vr-preflight',!show&&boarding)
  }
  dispose(){this.root.remove()}
  private text(key:string,s:string){
    const e=this.el[key]
    if(e.textContent!==s)e.textContent=s
  }
  private choices(s:Snapshot,near:boolean){
    const {hud:h,car:{p}}=s
    const before=h.plateauSeed!==undefined&&h.service?.phase==='boarding'
    const overview=h.plateauSeed!==undefined&&(before||!!h.passenger&&!h.locked)
    this.root.classList.toggle('vr-planning',overview)
    const e=this.el,offers=before?stage(h.stage??0,h.stageX,h.theme,h.plateauSeed).routes:h.routes||[]
    const routes=h.endless?[...offers].sort(h.plateauSeed===undefined?byLane:(a,b)=>(a.via[28]?.x??0)-(b.via[28]?.x??0)):offers
    const route=routes.find(r=>matches(r,h.choice))
    const offerKey=(overview?'preview/':'')+(h.plateauSeed??'')+'/'+(h.stage??'')+'/'+routes.map(r=>r.id).join('|')
    if(this.offerKey!==offerKey){
      this.offerKey=offerKey
      this.lastMap=-100
      this.text('trip',overview?'Main line':h.endless?'Payout':'Est. trip')
      if(before)this.text('decision','Pick your road')
      for(let i=0;i<3;i++){
        const option=routes[i]
        const row=e['route'+i]
        row.hidden=!option
        if(!option)continue
        const info=downhill[option.risk]
        const style=h.endless?info:directions[option.risk]
        row.style.setProperty('--route',style.color)
        row.dataset.risk=option.risk
        e['icon'+i].setAttribute('d',style.icon)
        this.text('name'+i,overview?(option.brief?.hazard??option.name):h.endless&&h.plateauSeed===undefined?option.title??option.name:option.name)
        this.text('risk'+i,h.endless?lanes[i]:option.risk)
        const b=option.brief
        this.text('first'+i,b?(b.cars>2?b.cars+' cars':b.grade+'% grade'):h.endless?info.description:firstMove(option.via,this.yaw))
        this.text('length'+i,overview?'×'+option.multiplier:yards(option.distance))
        this.text('eta'+i,overview?yards(option.distance):h.endless?'×'+(option.multiplier??1):Math.round(option.seconds)+'s')
      }
    }
    if(this.selected!==(h.choice||'')||this.lastMap===-100){
      this.lastMap=-100
      this.selected=h.choice||''
      for(let i=0;i<3;i++){
        e['route'+i].setAttribute('aria-current',String(!!route&&routes[i]===route))
      }
      if(route)e.guidedIcon.setAttribute('d',(h.endless?downhill:directions)[route.risk].icon)
    }
    const goal=h.targets[0]?.p
    const arriving=!before&&!!goal&&Math.hypot(goal.x-p.x,goal.z-p.z)<21
    e.routes.hidden=!routes.length||!!(h.endless&&!h.passenger&&!before)
    e.routes.classList.toggle('vr-committed',!!h.locked)
    e.routes.classList.toggle('vr-arriving',arriving)
    if(route){
      const start=route.via[0]
      this.text('decision',h.endless?(h.locked?'Current street':'Steer to choose'):
        Math.hypot(p.x-start.x,p.z-start.z)<18?'Steer to choose':'Trip routes')
    }
    const live=!!route&&!near&&!h.qualified&&!h.recovery
    e.guidance.hidden=!live
    this.root.style.setProperty('--route-accent',route?(h.endless?downhill:directions)[route.risk].color:h.passenger?goalColor:orange)
    if(live){
      const deciding=h.endless&&!h.locked
      if(h.endless&&goal&&(!deciding||h.plateauSeed===undefined))this.text('length'+routes.indexOf(route),yards(remaining(p,route,h.guide)??lengthXZ(p,goal)))
      const sharp=h.routeHint?.startsWith('Hairpin')
      this.text('nextTurn',deciding||sharp?route.name:h.routeHint||route.name)
      const atGoal=h.guide?.x===goal?.x&&h.guide?.z===goal?.z
      this.text('turnLength',sharp?'':deciding?lanes[routes.indexOf(route)]:h.guide&&!atGoal?yards(Math.hypot(h.guide.x-p.x,h.guide.z-p.z)):'')
    }
    this.text('jobs',String(h.deliveries??0))
    return route
  }
  private award({hud:h}:Snapshot){
    const {credit}=h,e=this.el
    const age=h.tick-(credit?.tick??Infinity)
    e.credit.hidden=age<0||age>=2*HZ
    if(!credit||e.credit.hidden||credit.tick===this.lastCredit)return
    this.lastCredit=credit.tick
    this.text('skill',credit.label)
    this.text('points',(credit.points>=0?'+':'')+money.format(credit.points))
    for(const a of e.credit.getAnimations())a.cancel()
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
      e.credit.animate([{opacity:0,transform:'translateX(-1.2em)'},{opacity:1,transform:'translateX(.2em)',offset:.68},{opacity:1,transform:'none'}],
        {duration:230,easing:'ease-out'})
    }
  }
  private boost({car:c}:Snapshot,keys:string[]){
    const e=this.el,flow=c.flowBoost
    const charge=clamp01(c.boostCharge??Number(c.tools.kick))
    const active=flow&&flow.strength>0
    this.text('boostKey',keys[0])
    this.text('boostTitle',active&&flow.kind!=='boost'?flow.kind+' boost':'Boost')
    this.text('boostStatus',active?'Active':c.tools.kick?'Ready':Math.floor(charge*100)+'%')
    e.tank.style.transform='scaleX('+(active?clamp01(flow.strength):charge)+')'
    e.thrust.dataset.state=active?'active':c.tools.kick?'ready':'charging'
  }
  private dialog(s:Snapshot){
    const {hud:h}=s,e=this.el
    e.rider.hidden=!h.passenger||!!h.endless
    if(!h.passenger||h.endless)return
    e.rider.style.color=colors[h.rider??0]??orange
    this.text('ridername',h.passenger)
    this.text('deadline',Math.ceil(Math.max(0,h.fareTicks)/HZ)+'s')
    const fraction=h.fareTotal?clamp01(h.fareTicks/h.fareTotal):1
    e.deadlineRing.setAttribute('stroke-dashoffset',String(100*(1-fraction)))
    e.rider.classList.toggle('vr-urgent',h.fareTicks<5*HZ)
  }
  private drift(s:Snapshot,keys:string[]){
    const {drift:d}=s.car
    const e=this.el
    const spin=s.car.spinStop
    const pace=spin?undefined:advice(s)
    if(spin||pace?.visible&&!d?.active&&!d?.boost){
      const call=spin?spin.phase==='release'?'Release now':spin.phase==='catch'?'Catch':spin.phase==='stopped'?'Stopped':'Hold spin':pace!.call
      const ink=spin?(spin.phase==='turn'?'#ffbd54':'#85ffdb'):
        pace!.call==='Brake'?'#ff765c':pace!.call==='Lift'?'#ffbd54':'#85ffdb'
      e.drift.hidden=false
      e.drift.style.cssText='background:#061e2ded;padding:.45em .65em;border-left:3px solid '+ink+';font-size:.92em'
      e.drift.classList.remove('vr-boost','vr-charged')
      e.slide.style.cssText='color:'+ink+';font-size:1.35em'
      this.text('slide',call)
      this.text('slip',spin?Math.round(spin.degrees)+'°':pace!.mph+' MPH')
      this.text('exit',spin?(spin.phase==='turn'?'Release at 230° – 321°':spin.phase==='release'?'Let go of handbrake':spin.phase==='catch'?'Center steering':'360° stop'):
        pace!.call==='Brake'?'Slow before turning':pace!.call==='Lift'?'Ease off throttle':pace!.call==='Release'?'Ease off brake':'Roll on throttle')
      const amount=spin?clamp01(spin.degrees/360):clamp01(pace!.speed/Math.max(1,pace!.mph*.44704))
      e.charge.style.cssText='background:'+ink+';transform:scaleX('+amount+')'
      e.charge.parentElement!.style.background=spin?'linear-gradient(90deg,#365060 63.89%,#eaff98 63.89% 89.17%,#692c30 89.17%)':''
      return
    }
    e.drift.style.cssText=e.slide.style.cssText=e.charge.style.cssText=e.charge.parentElement!.style.background=''
    const show=!!d&&(d.active||d.boost>0||d.charge>0)
    e.drift.hidden=!show
    if(!d||!show)return
    const exit=d.boost>0
    const angle=Math.round(Math.abs(d.slip))
    const catchInput=keys===this.keyboardHints?d.slip>0?keys[9]:keys[10]:keys===buttons.tilt?'Tilt':keys===buttons.touch?'Drag':d.slip>0?'LS ←':'LS →'
    e.drift.classList.toggle('vr-boost',exit)
    e.drift.classList.toggle('vr-charged',d.charge>=1)
    this.text('slide',exit?(d.perfect?'Perfect exit':'Exit boost'):'Drift')
    this.text('slip',exit?keys[3].replace('WASD','W')+'  Throttle':
      (d.chain/HZ).toFixed(1)+' s   /   '+angle+'°')
    e.charge.style.transform='scaleX('+clamp01(exit?d.boost:d.charge)+')'
    this.text('exit',exit?'':d.cooldown>0?'Boost cooling':
      d.charge>=1?(angle<=7?'Hold straight':catchInput+'   Countersteer to exit'):
      'Charge   '+Math.floor(d.charge*100)+'%')
  }
  private bodyCondition(s:Snapshot){
    const {car:c,hud:h}=s,e=this.el
    const age=h.tick-(c.repairTick??Infinity)
    const repaired=age>=0&&age<6*HZ?c.repaired:undefined
    const damaged:string[]=[]
    let worst=0,location=''
    for(let i=0;i<panels.length;i++){
      const percent=percentDamage(c.sections?.[i])
      const zone=e['section'+i]
      const color=!percent&&repaired?.includes(i)?'fixed':damageColor(percent)
      if(zone.dataset.level!==color)zone.dataset.level=color
      if(!percent)continue
      const label=panels[i][0]+'   '+(100-percent)+' HP'
      damaged.push(label)
      if(percent>worst){worst=percent;location=label}
    }
    const description=damaged.length?'Body damage · '+damaged.join(', '):'Body intact'
    if(e.body.getAttribute('aria-label')!==description)e.body.setAttribute('aria-label',description)
    this.text('condition',worst?location+(damaged.length>1?'   +'+(damaged.length-1):''):'')
    const level=damageColor(worst)
    if(e.condition.dataset.level!==level)e.condition.dataset.level=level
    this.text('drive',c.drivetrain?.toUpperCase()??'')
    const due=3-(h.deliveries??0)%3
    const fixed=repaired?.filter(i=>!c.sections?.[i]).map(i=>panels[i]?.[0]).filter(Boolean).join(' + ')
    const reminder=s.mode==='fare'&&worst?'Repair in '+due+(due===1?' delivery':' deliveries'):''
    const notice=fixed?'Repaired · '+fixed:reminder
    e.repair.hidden=!notice
    e.repair.classList.toggle('vr-fixed',!!fixed)
    this.text('repair',notice)
  }
  private landing(s:Snapshot,keys:string[],controls?:{dedicated:boolean;inverse:boolean;bindings?:Bindings}){
    const {car:c,hud:h}=s,e=this.el
    const keyboard=keys===this.keyboardHints
    const up=1-2*(c.q.x*c.q.x+c.q.z*c.q.z)
    const hold=clamp01(c.recovery??0)
    const pinned=!!c.blocked&&c.speed<2.8&&(h.endless||s.mode==='descent')&&up>.62
    const prompt=!c.wreck&&!h.qualified&&!h.recovery&&
      (pinned||hold>0||c.roof||(!c.airborne&&up<.46))
    const aim=c.airborne&&!prompt&&!c.roof?c.airAim:undefined
    const target=3
    e.flight.hidden=!aim
    if(aim){
      const {pitch,bank}=aim
      const pitchOK=Math.abs(pitch)<=target,rollOK=Math.abs(bank)<=target
      const pull=(pitch>0)!==!!controls?.inverse
      const phone=keys===buttons.tilt?'Tilt':keys===buttons.touch?'Drag':''
      const pitchKey=phone|| (keyboard?(controls?.dedicated?(pull?keys[13]:keys[12]):pull?keys[8]:keys[11]):pull?'LS ↓':'LS ↑')
      const rollKey=phone|| (keyboard?(bank>0?keys[10]:keys[9]):bank>0?'LS →':'LS ←')
      this.text('pitch',pitchOK?'Pitch ✓':pitchKey+'   Nose '+(pitch>0?'up ':'down ')+Math.round(Math.abs(pitch))+'°')
      this.text('bank',rollOK?'Roll ✓':rollKey+'   Roll '+(bank>0?'right ':'left ')+Math.round(Math.abs(bank))+'°')
      e.pitch.classList.toggle('vr-aligned',pitchOK)
      e.bank.classList.toggle('vr-aligned',rollOK)
      e.flight.classList.toggle('vr-aligned',pitchOK&&rollOK)
      e.slope.setAttribute('transform','translate(0 '+bound(-pitch,-10,10).toFixed(1)+') rotate('+Math.round(bank)+')')
    }
    const age=h.tick-(c.landing?.tick??Infinity)
    const result=c.landing&&age>=0&&age<1.8*HZ&&!c.airborne&&!c.roof?c.landing:null
    const feedback=prompt?'Hold '+keys[7]+(pinned?' to push off':' to right car'):
      result?(result.grade==='Clean'&&result.angle<=3&&h.plateauSeed!==undefined?'Flush':result.grade)+' landing   ·   '+Math.round(result.angle)+'°'+(h.landingCredit?.tick===result.tick?' · +'+h.landingCredit.seconds.toFixed(2)+'s tip':''):''
    e.feedback.hidden=!feedback
    e.rescue.hidden=!prompt
    if(prompt)e.recovery.style.transform='scaleX('+hold+')'
    this.text('action',feedback)
    return !!feedback||!!aim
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
    this.bodyCondition(s)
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
  update(s:Snapshot,input:string,bestTicks:number|null,motor?:MotorDisplay,controls?:{dedicated:boolean;inverse:boolean;bindings?:Bindings}){
    const {car:c,hud:h,mode}=s
    const family=input.toLowerCase()
    if(h.tick===this.tick&&input===this.family&&bestTicks===this.best)return
    if(h.tick<this.tick){
      this.lastMap=-100;this.yaw=0
    }
    this.tick=h.tick;this.family=input;this.best=bestTicks
    const mobile=family==='tilt'||family==='touch'
    const baseKeys=mobile?buttons[family]:family==='keyboard'?buttons.keyboard:family==='xbox'?buttons.xbox:family==='playstation'?buttons.playstation:buttons.generic
    const layout=controls?.bindings
    const keys=mobile?baseKeys:family==='keyboard'?this.keyboardHints:baseKeys.slice()
    if(layout&&!mobile){
      const kb=family==='keyboard',label=(i:number)=>layout.label(i,!kb,family==='playstation')
      keys[0]=label(7);keys[1]=label(13);keys[2]=label(14);keys[3]=label(0)
      keys[4]=kb?label(3)+' / '+label(2):label(2)
      keys[6]=label(8)+' / '+label(9);keys[7]=label(11);keys[8]=label(1)
      if(kb)keys.splice(9,5,label(4),label(5),label(0),label(16),label(15))
    }
    const fare=mode==='fare',yard=mode==='yard',race=mode==='descent'
    const text=(k:string,v:string)=>this.text(k,v)
    const e=this.el
    if(this.root.dataset.mode!==mode)this.root.dataset.mode=mode
    this.award(s)
    this.yaw=bearing(s,this.yaw)
    text('mode',fare?'Fare Frenzy':yard?'Driving Yard':'Daily Descent')
    const leg=h.endless?Math.max(0,h.shiftTicks??0):h.limit-h.tick
    this.root.classList.toggle('vr-service',!!h.service)
    text('tier',h.endless?(h.theme==='snow'?'Snow':h.theme==='dirt'?'Dirt':'City')+' · '+two((h.stage??0)+1):'Practice')
    text('time',h.sandbox?time(h.tick):fare?time(leg,true):time(h.tick))
    text('frac',fare?'':'.'+two(Math.floor(h.tick%HZ*100/HZ)))
    text('unit',h.sandbox?'Sandbox':fare?'Shift':race?Math.floor(100*h.progress)+'%':'')
    e.time.classList.toggle('vr-urgent',!h.sandbox&&fare&&!h.service&&leg<=10*HZ)
    e.progress.hidden=yard||!!h.sandbox
    const progress=h.endless?clamp01(leg/(90*HZ)):fare?1-h.progress:h.progress
    e.distance.style.transform='scaleX('+progress+')'
    e.lives.hidden=!h.endless
    if(h.endless){
      const sold=h.service?.phase==='alighting'
      text('meterName',h.passenger?h.passenger+' · Speed tip':sold?'Delivered':(h.service?'Boarding':'Next rider')+(h.shiftAward?' · +'+h.shiftAward+'s':''))
      text('meterPoints',h.passenger?'+'+money.format(h.bonus??0):sold&&h.shiftAward?'+'+h.shiftAward+' sec':h.service?.name??h.targets[0]?.label??'')
      e.meterBar.style.transform='scaleX('+(h.passenger?clamp01(h.fareTicks/(h.fareTotal||1)):1)+')'
      e.lives.classList.toggle('late',!!h.passenger&&h.fareTicks<10*HZ)
    }
    text('best',s.leader&&h.endless?'◆  '+(s.leaderName??'Ghost')+'   /   '+money.format(s.leaderScore??0)+' pts':race&&bestTicks!==null?'Local best   '+time(bestTicks)+'.'+two(Math.floor(bestTicks%HZ*100/HZ))+(keys===this.keyboardHints?'   ·   G  Ghost':''):'')
    e.balance.hidden=!fare
    e.totalSkills.hidden=!race
    if(race)text('skillPoints',money.format(h.score))
    text('score',money.format(h.score))
    text('pending',h.passenger?'+'+money.format(h.pending):'—')
    const mult=h.endless?1:1+Math.max(0,(h.variety??0)-1)*.25
    text('tipline',h.passenger?`Fare ${h.base??0}  ·  ${h.endless?'':'Speed +'+(h.bonus??0)+'  ·  '}Tips +${h.tips??0}`+(mult>1?`  · Style ×${mult}`:''):'')
    this.dialog(s)
    const target=h.targets[0]
    const aim=h.guide??target?.p
    const distance=target?Math.hypot(target.p.x-c.p.x,target.p.z-c.p.z):0
    const pickup=target?.type==='pickup'
    const passenger=h.riders?.find(r=>Math.hypot(r.curb.x-target?.p.x,r.curb.z-target?.p.z)<6)
    const angleToBay=h.endless?0:(passenger?.bay??0)*Math.PI/2
    const dx=target?target.p.x-c.p.x:0,dz=target?target.p.z-c.p.z:0
    const inside=Math.abs(dx*Math.cos(angleToBay)+dz*Math.sin(angleToBay))<=(h.endless?dispatchBay.halfWidth:2.2)&&Math.abs(dx*Math.sin(angleToBay)-dz*Math.cos(angleToBay))<=(h.endless?dispatchBay.halfLength:3.6)
    const near=fare&&target&&(pickup?inside:distance<=9)&&Math.abs(target.p.y-c.p.y)<1.5
    let title='',sub='',cat='',note='',caution='',range=''
    let arrow:keyof typeof arrows='straight', mirror=false, angle=0
    const activeRecovery=h.recovery>0&&!h.qualified
    const roll=mobile?input:keys===this.keyboardHints?keys[9]+' / '+keys[10]:'LS ← →'
    if(fare){
      const choice=this.choices(s,near)
      range=near?'Stop':target?yards((choice&&remaining(c.p,choice,aim))??distance):''
      if(near)arrow='stop'
      else if(aim)angle=(Math.atan2(aim.x-c.p.x,c.p.z-aim.z)-this.yaw)*180/Math.PI
      cat=h.passenger?'Drop off':target?'Pick up':'Shift'
      const [label,base,risk]=(target?.label||'All fares attempted').split(' · ')
      title=label
      sub=h.passenger&&target?(near?'Hold still to deliver':target.p.y>c.p.y+1.5?'Uphill':target.p.y<c.p.y-1.5?'Downhill':'Stop inside the bay'):
        target?`${base} pts · ${risk} · ${near?'Hold still':'Stop to board'}`:''
      if(h.passenger&&choice&&!near)sub=choice.name
      if(h.endless&&pickup)sub=near?'Hold still to board':base??'Stop in the pickup box'
      if(h.shortcut&&pickup&&distance>62){
        sub=h.cut?'Alley · +140 clean':'Wide street'
        caution=h.cut?'Hold the line':'Yellow alley    /    Orange bend'
      }
      if(h.endless&&h.passenger){
        cat=h.passenger+' · '+(h.locked?'Drop off':'Preview')
        if(choice&&!near){
          title=target?.label??choice.title??choice.name
          sub=downhill[choice.risk].label+' · ×'+(choice.multiplier??1)+' fare'
        }
      }
      if(h.dwell>0)sub=h.passenger?'Dropping off…':h.endless?'Boarding…':`${base} pts · ${risk} · Boarding…`
      // Only prompt for a stop on the last approach. The guide can first point
      // to a different intersection on the uphill side of the block.
      if(aim&&target&&!h.qualified&&!activeRecovery&&!c.airborne&&c.speed>2&&
        aim.x===target.p.x&&aim.z===target.p.z){
        const toward=((target.p.x-c.p.x)*c.v.x+(target.p.z-c.p.z)*c.v.z)/(distance||1)
        if(near||toward>c.speed*.89&&distance<c.speed*c.speed/16+c.speed*.4)
          caution=keys[8]+'   Brake for stop'
      }
      if(h.endless&&h.plateauSeed===undefined&&choice&&choice.risk!=='fast'&&!c.airborne&&!c.roof&&c.v.z<0){
        const course=stage(h.stage??0,h.stageX??0,h.theme)
        if(choice.risk==='stunt'){
          const station=course.pickup.z-c.p.z
          if(station>=284&&station<344)caution=c.tools.kick?'Grass cut   ·   Boost on entry':'Low boost   ·   Follow the bend'
          if(station>=344&&station<357&&c.tools.kick)caution=keys[0]+'   Boost across grass'
        }
        const lip=course.pieces.findLast(m=>m.branch===choice.risk&&m.kind==='launch'&&c.p.z>m.b.z&&c.p.z-m.b.z<76)
        if(lip){
          const slope=course.pieces.find(m=>m.branch===choice.risk&&m.station>=lip.endStation&&m.station<lip.endStation+68&&Math.abs(m.bankA)>.09)
          // Positive camber raises the right edge in Tidebreak's -Z descent.
          const bank=slope?(slope.bankA>0?'Bank left':'Bank right'):'Jump'
          caution=(choice.risk==='safe'?'Aim 56–65 mph':'Aim 47–54 mph')+'   ·   '+bank
        }
      }
      if(h.endless&&h.crossroad&&!h.service){
        const cross=h.crossroad
        const turn=cross.name==='Both side roads'?'↔ Both side roads':(cross.side<0?'←':'→')+' '+cross.name
        caution=cross.active?'Crossing to '+cross.name:turn+'   ·   '+(cross.distance<3?'Turn here':yards(cross.distance))
      }
      if(h.diversion&&!h.service&&!c.roof){
        const hint=h.diversion
        if(hint.active||h.plateauSeed===undefined&&!h.crossroad?.active)caution=(hint.active?'':hint.side>0?'→ ':'← ')+hint.label+(hint.active?'  ·  +'+hint.points:'  ·  '+yards(hint.distance))
      }
      if(h.plateauSeed!==undefined&&h.passenger&&!near){
       if(!h.locked)caution='Three roads · One drop'
       else if(!h.diversion&&!h.crossroad&&h.routeHint?.startsWith('Hairpin'))caution=h.routeHint
       else if(h.diversion?.active&&!c.airborne){
        const road=stage(h.stage??0,h.stageX,h.theme,h.plateauSeed)
        const jump=hillside(road).find(f=>f.type==='cut'&&f.name===h.diversion?.label)
        if(jump?.launch&&c.p.z>jump.launch.z)caution='Match the landing bank'
       }
      }
      if(h.endless&&!h.service&&target&&distance<26){
        caution=h.stopHint??(c.speed<=coastSpeed?(near?'Release gas · Auto brake':'Center for extra tips'):keys[8]+'   Slow below 14 mph')
      }
      if(c.spinStop&&!h.service){
        const phase=c.spinStop.phase
        if(phase!=='stopped')sub='360° stop'
        caution=phase==='turn'?'Hold handbrake · Watch the arc':phase==='release'?'Release handbrake now':phase==='catch'?'Center steering':''
      }
      if(h.qualified||activeRecovery){
        cat='Road service';title=h.qualified?'Hold '+keys[7]+' to recover':h.message
        sub=h.qualified?'8 s · Lose pending fare':'Traffic and clock continue'
      }else if(!h.message.startsWith('Drive to ')&&!h.message.startsWith('Stop at ')&&!h.message.startsWith('Pick up')&&!h.message.includes(' → ')&&!h.dwell&&h.message!==title){
        note=h.message
      }
      if(h.service){
        cat=h.service.phase==='boarding'?'Boarding':'Delivered'
        title=h.service.name
        note=caution=range=sub=''
        arrow='stop'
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
          const flick=mobile?(mirror?'→ ←':'← →'):keys===this.keyboardHints?(mirror?keys[10]+' → '+keys[9]:keys[9]+' → '+keys[10]):(mirror?'LS → ←':'LS ← →')
          if(turn.meters<79)sub='Scandinavian flick'
          if(nearTurn&&c.speed<turn.target+8)caution='Flick now    '+flick
          else if(braking)caution=keys[8]+'   Brake for hairpin'
          else if(turn.meters<75)caution='Set up    '+flick
        }else if(braking&&!c.drift?.active)caution=keys[8]+'   Brake for turn'
      }else{
        const finish=target?.type==='finish'
        arrow=finish?'finish':'straight';title=finish?'Finish':'Straight'
        range=yards(distance)
      }
    }else{
      cat='Proving ground'
      title=c.airborne?'Air control':h.tick===0?'Launch ramp':h.message.split(/\s+·\s+/)[0]
      sub=c.airborne?roll+'  Roll · '+keys[6]+'  Yaw':h.message.split(/\s+·\s+/)[1]||''
      arrow=c.airborne||c.p.z>-78?'jump':'straight'
    }
    e.direction.style.display=fare&&(!target||h.service)?'none':''
    e.pointer.setAttribute('d',arrows[arrow])
    e.pointer.setAttribute('transform',mirror?'translate(52 0) scale(-1 1)':'rotate('+angle.toFixed(1)+' 26 26)')
    e.waypoint.dataset.kind=arrow
    text('meters',range)
    const duplicate=h.endless&&(note==='Choose your destination'||note.includes('Choose a route')||note.startsWith(title+' · ×'))
    text('category',cat);text('title',title);text('subtitle',sub);text('note',e.credit.hidden&&!duplicate?note:'')
    const hit=c.rebound
    if(hit&&h.tick-hit.tick<1.05*HZ&&!h.service){
      const cost=Math.max(1,Math.round((hit.before-hit.after)/.44704))
      caution='Wall strike   −'+cost+' mph'
    }
    text('caution',caution)
    e.caution.classList.toggle('vr-flick',caution.startsWith('Flick')||caution.startsWith('Set up'))
    const hold=h.service?clamp01(h.service.elapsed/h.service.duration):h.dwell||h.recovery
    e.hold.hidden=hold===0
    e.holdfill.style.transform='scaleX('+hold+')'
    const impaired=this.motion(s,keys,motor)
    const boostOnly=race||!!h.endless
    e.tools.hidden=boostOnly
    e.thrust.hidden=!boostOnly
    if(boostOnly)this.boost(s,keys)
    else for(const [i,t] of tools.entries()){
      const available=c.tools[t]
      const ready=t==='kick'||(t==='clamp'?c.wheels.some(w=>w.contact&&!w.failed):c.airborne&&!c.roof)
      const state=!available?'spent':ready?'ready':'wait'
      if(e[t].dataset.state!==state)e[t].dataset.state=state
      text('key'+i,keys[i]);text('state'+i,!available?'Used':ready?'Ready':t==='trim'?'Air only':'On road')
    }
    const emergency=impaired&&!c.airborne&&!c.roof&&!h.dwell&&!h.qualified&&!activeRecovery
    const guided=this.landing(s,keys,controls)
    const pitch=keys===this.keyboardHints?(controls?.dedicated?keys[12]+' / '+keys[13]:keys[11]+' / '+keys[8]):'LS ↑ ↓'
    const hints=h.service||guided?'':c.airborne?`${pitch}  Pitch`+(yard?'':`    ·    ${roll}  Roll    ·    ${keys[6]}  Yaw`):
      emergency&&c.speed>6&&!c.reverse?keys[8]+'  Brake gently  ·  Reduced grip':
      emergency&&!fare&&c.speed<.5?(keys===this.keyboardHints?'R  Restart':keys[5]+' → Restart'):
      h.endless&&h.passenger&&!h.locked&&c.speed<1?(keys===this.keyboardHints?keys[11]+'   Drive    ·    '+roll+'   Choose lane':keys[3]+'   Drive    ·    LS   Choose lane'):
      h.tick<2*HZ&&c.speed<8?`${keys[3]}  Drive    ·    ${keys[4]}  Handbrake    ·    ${keys[5]}  Pause`:
      fare&&c.speed<.45&&!c.reverse&&!h.dwell&&!h.qualified&&!activeRecovery?'Hold '+keys[8]+' for reverse':''
    text('hint',mobile?'':hints)
    if(this.map&&this.atlas&&h.tick-this.lastMap>=2){
      const dt=Math.min(6,Math.max(1,h.tick-this.lastMap))
      const scale=this.steps[this.level]
      this.zoom+=(scale-this.zoom)*(1-Math.exp(-dt*.16))
      if(Math.abs(this.zoom-scale)<.004)this.zoom=scale
      const delta=this.yaw-this.mapYaw
      this.mapYaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*.12))
      const cue=this.atlas.draw(this.map,s,h.endless?this.mapYaw:this.yaw,this.zoom,this.yaw)
      text('pace',cue||'')
      text('zoom',(mobile?'Tap':keys===this.keyboardHints?'− / +':'D-pad ↓ ↑')+'   '+scale+'×')
      this.lastMap=h.tick
    }
  }
}
