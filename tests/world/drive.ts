import { neutral,HZ,type Actions,type Car,type Solid,type V } from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {createPhysics} from '../../src/sim'
import {createRules,createTrack} from '../../src/world'
import {at,location,v,direction,distance,type Streets} from '../../src/world/streets'
import {forward} from '../../src/modes/style'
const clip=(n:number,min=0)=>Math.max(min,Math.min(1,n))

// Needle Point pace notes: [station in metres, desired offset to right].
// Only normalized controls leave the pilot. The same input codec, suspension,
// drift controller, traffic and gate checks run in the browser and headless.
const line=[
  [18,0],[45,0],[86,3.56],[103,3.56],[158,.25],[185,.6],[211,.6],
  [242,.2],[282,-.3],[325,-.45],[357,.55],[423,-2.8],[469,-2.8],
  [490,.75],[525,.45],[550,0],[590,.7],[628,-.7],[655,-.2],
  [712,-4.02],[806,-4.02],[852,.4],[916,-.4],[965,.3],[1040,1.65],
  [1085,1.65],[1123,0],[1300,0],[1600,0]
]
export const safeLine=[
  [18,0],[53,0],[91,3.2],[134,3.2],[168,0],[355,0],[400,-3.8],[474,-3.8],
  [496,0],[682,0],[735,2.2],[799,2.2],[827,0],[935,0],[990,1.86],[1090,1.86],[1132,0],[1700,0]
]
function lane(s:number,trace:number[][]){
  for(let i=1;i<trace.length;i++){
    const [back,x]=trace[i-1],[end,y]=trace[i]
    if(s<=end){const u=clip((s-back)/(end-back));return x+(y-x)*u*u*(3-2*u)}
  }
  return 0
}
// Distances in metres, normalized steering and throttle, optional rear lock.
// Preload the right wheels by feinting left before the right hairpin.
const entries:[start:number,end:number,steer:number,throttle:number,lock:boolean][]=[
  [147,155,.837,.55,true], [241,247,-.7533,.55,true], [337,343.5,.7254,.5,true],
  [477,482,-.8,.28,false], [482,494,.98,.58,false],
  [596,603.5,-.7626,.52,true], [840,847.85,-.6696,.54,true], [929,934,.7998,.45,true],
  [1114,1120,.7626,.5,true], [1289,1299.25,-.744,.52,true]
]
const tuning={
  accel:8.4,loose:7.5,decel:7,look:.68,gain:3.35,damping:.16,
  approach:24,roll:189,pitch:21,kick:1444,steerRate:8,gasRate:6,catch:.22,
} as const
type Driver={tick:number;steer:number;pedal:number;air:number}
const memory=new WeakMap<Streets,Driver>()
const limit=(v:number,rate:number)=>Math.max(-rate,Math.min(rate,v))
function continuousSpeed(t:Streets,s:number){
  let limit2=35*35
  for(const l of t.links){
    if(l.start>s+105)break
    if(!l.bend||l.start+l.length<s)continue
    const lateral=l.surface==='asphalt'?tuning.accel:tuning.loose
    limit2=Math.min(limit2,lateral*l.length/Math.abs(l.bend)+2*tuning.decel*Math.max(0,l.start-s-1.3))
  }
  return Math.sqrt(limit2)
}
function race(t:Streets,c:Car,tick:number,h:number,s:number){
  const a=neutral()
  let d=memory.get(t)
  if(!d||!tick||d.tick+1!==tick){
    d={tick,steer:0,pedal:0,air:0}
    memory.set(t,d)
  }
  d.tick=tick
  const aim=s+Math.max(9.5,tuning.look*c.speed)
  const future=at(t,aim,lane(aim,line))
  const error=direction(c.p,future.p)-h
  const turn=Math.atan2(Math.sin(error),Math.cos(error))
  let target=continuousSpeed(t,s)
  if(s>676&&s<800)target=Math.min(target,tuning.approach)
  if(s>t.finish-140){
    if(s>tuning.kick&&c.tools.kick)a.kick=true
    target=48
  }
  let steer=clip(turn*tuning.gain+c.omega.y*tuning.damping,-1)
  if(s>497&&s<518&&c.drift)steer-=tuning.catch*clip((c.drift.slip-12)/12)
  let pedal=clip((target-c.speed)*(target<c.speed?.5:.7),-1)
  for(const [start,end,lock,throttle,handbrake] of entries){
    if(s>=start&&s<end){
      steer=lock
      pedal=throttle
      a.handbrake=handbrake
      break
    }
  }
  if(s>750&&s<800){
    // Center the wheel before liftoff so a fresh steering input can roll.
    if(s<760||c.airborne)steer=0
    if(c.airborne&&s>756){
      d.air++
      a.roll=d.air<=tuning.roll?1:0
      a.pitch=d.air<=tuning.pitch?-1:0
      a.trim=c.tools.trim
    }
    if(s>785&&!c.airborne&&c.tools.clamp)a.clamp=true
  }
  d.steer+=limit((clip(steer,-1)-d.steer)*.38,tuning.steerRate/HZ)
  d.pedal+=limit((pedal-d.pedal)*.3,tuning.gasRate/HZ)
  a.steer=c.airborne?0:d.steer
  a.throttle=clip(d.pedal)
  a.brake=clip(-d.pedal)
  return a
}
export function pilot(t:Streets,c:Car,tick:number,avoid:boolean|'tour'=true):Actions{
  const input=neutral()
  const h=direction(v(0,0,0),forward(c.q))
  if(t.mode==='fare'){
    if(tick<HZ*.65)return input
    input.steer=clip(-c.p.x*.15-h*1.4,-1)
    const target=Math.min(19,Math.sqrt(2*7*Math.max(0,124+c.p.z)))
    if(target<.5)return {...neutral(),handbrake:true}
    input.throttle=clip((target-c.speed)*.7)
    input.brake=clip((c.speed-target)*.5)
    return input
  }
  const {s}=location(t,c.p)
  if(avoid===true)return race(t,c,tick,h,s)
  // Preserve the simpler gamepad trial, including the center-line control.
  const aim=s+Math.max(10,.65*c.speed)
  const future=at(t,aim,avoid?lane(aim,safeLine):0)
  const error=direction(c.p,future.p)-h
  const turn=Math.atan2(Math.sin(error),Math.cos(error))
  input.steer=clip(turn*3.3+c.omega.y*.14,-1)
  let target=25
  for(let k=0;k<70;k+=4){
    const l=at(t,s+k).l
    if(l.bend)target=Math.min(target,Math.sqrt(7.7*l.length/Math.abs(l.bend)+14*k))
  }
  input.throttle=clip((target-c.speed)*.7)
  input.brake=clip((c.speed-target)*.5)
  return input
}

function footprint(c:Car|Solid){
  const f=forward(c.q)
  const scale=Math.hypot(f.x,f.z)||1
  const x=f.x/scale,z=f.z/scale
  const a='size' in c?c.size.x/2:.91,b='size' in c?c.size.z/2:2.25
  return {p:c.p,x,z,a,b}
}
// Closest horizontal distance of the nominal body rectangles. The physical
// contact stream is reported separately because the chassis uses multiple hulls.
function gap(a:Car,b:Solid){
  const one=footprint(a),two=footprint(b)
  function separation(l:typeof one,r:typeof one){
    const x=l.p.x-r.p.x,z=l.p.z-r.p.z
    const along=l.x*x+l.z*z,across=l.z*x-l.x*z
    const cosine=Math.abs(l.x*r.x+l.z*r.z),sine=Math.abs(l.z*r.x-l.x*r.z)
    return Math.max(Math.abs(along)-l.b-r.b*cosine-r.a*sine,Math.abs(across)-l.a-r.a*cosine-r.b*sine)
  }
  const overlap=Math.max(separation(one,two),separation(two,one))
  if(overlap<=0)return overlap
  function corner(l:typeof one,r:typeof one){
    let nearest=Infinity
    for(const i of [-1,1])for(const j of [-1,1]){
      const dx=l.p.x-r.p.x+i*l.x*l.b+j*l.z*l.a
      const dz=l.p.z-r.p.z+i*l.z*l.b-j*l.x*l.a
      nearest=Math.min(nearest,Math.hypot(Math.max(0,Math.abs(r.x*dx+r.z*dz)-r.b),Math.max(0,Math.abs(r.z*dx-r.x*dz)-r.a)))
    }
    return nearest
  }
  return Math.min(corner(one,two),corner(two,one))
}
export async function measure(mode:'descent'|'fare',avoid:boolean|'tour'=true){
  const t=createTrack(mode),sim=await createPhysics(t),rules=createRules(t)
  let c=sim.read(),hud=rules.initial()
  const record=[]
  const nearest:Record<string,{tick:number;gap:number;p:V;traffic:V;speed:number;station:number}>={}
  const impacts:{tick:number;id:string;speed:number}[]=[]
  const slides:{start:number;end:number;from:number;to:number;peak:number;minMph:number;side:number;counter:number}[]=[]
  const boosts:{tick:number;station:number;mph:number;seconds:number}[]=[]
  let maxAcross=0,charging=false,boosting=false
  const tools:{tick:number;name:string;station:number}[]=[]
  const n=(x:number,d=2)=>+x.toFixed(d)
  let maxSlip=0,air=0,longestAir=0,topSpeed=0,drift=0,longestDrift=0,rollDeg=0
  for(let i=0;i<hud.limit;i++){
    const a=decode(encode(pilot(t,c,i,avoid)))
    const pre=rules.before?.(c,a,sim.traffic?.())
    if(pre?.recover)sim.recover(pre.recover)
    c=sim.step(pre?.neutral?neutral():a,rules.traffic(i+1))
    const response=rules.advance(c,a)
    hud=response.hud
    if(response.refill)sim.refill()
    const path=location(t,c.p)
    maxAcross=Math.max(maxAcross,Math.abs(path.across))
    for(const name of ['kick','clamp','trim'] as const)if(a[name]&&!c.tools[name])tools.push({tick:i+1,name,station:n(path.s)})
    const slide=c.drift
    const mph=n(c.speed/.44704)
    if(slide?.active){
      if(!charging||Math.sign(slide.slip)!==slides.at(-1)?.side)slides.push({start:i+1,end:i+1,from:n(path.s),to:n(path.s),peak:0,minMph:mph,side:Math.sign(slide.slip),counter:0})
      const d=slides.at(-1)!
      d.end=i+1;d.to=n(path.s)
      d.peak=Math.max(d.peak,n(Math.abs(slide.slip)))
      d.minMph=Math.min(d.minMph,mph)
      if(slide.slip*a.steer< -1)d.counter++
    }
    if(slide?.boost&&!boosting)boosts.push({tick:i+1,station:n(path.s),mph,seconds:n((i+1)/HZ,3)})
    charging=!!slide?.active;boosting=!!slide?.boost
    const f=forward(c.q)
    const slip=Math.abs(Math.atan2(c.v.x*f.z-c.v.z*f.x,c.v.x*f.x+c.v.z*f.z))*180/Math.PI
    if(c.speed>8&&!c.airborne)maxSlip=Math.max(maxSlip,slip)
    air=c.airborne?air+1:0
    if(c.airborne){
      rollDeg+=(c.omega.x*f.x+c.omega.y*f.y+c.omega.z*f.z)*180/(Math.PI*HZ)
      if(process.env.FLIGHT&&i%12===0)console.log('AIR',i,path.s.toFixed(2),rollDeg.toFixed(1),f.y.toFixed(2))
    }
    longestAir=Math.max(air,longestAir)
    drift=slip>=15&&slip<=60&&c.speed>=8&&!c.airborne?drift+1:0
    longestDrift=Math.max(drift,longestDrift)
    topSpeed=Math.max(topSpeed,c.speed)
    for(const x of c.impacts)if(x.direct)impacts.push({tick:i+1,id:x.id,speed:x.speed})
    for(const s of sim.traffic?.()??[])if(distance(c.p,s.p)<20){
      const d=gap(c,s)
      if(!nearest[s.id]||d<nearest[s.id].gap)nearest[s.id]={tick:i+1,gap:d,p:c.p,traffic:s.p,speed:c.speed,station:path.s}
    }
    if(i%Number(process.env.STEP??HZ)===0||hud.status!=='driving'||response.refill||c.impacts.some(j=>j.speed>6)){
      const row={tick:i+1,x:c.p.x,y:c.p.y,z:c.p.z,mps:c.speed,air:c.airborne,damage:c.damage,station:path.s,side:path.across,slip,
        mph,steer:a.steer,accelerator:a.throttle,brake:a.brake,lock:a.handbrake,yaw:-c.omega.y,roll:rollDeg,slide,
        contact:c.wheels.filter(w=>w.contact).length,loads:c.wheels.map(w=>n(w.load)),surface:c.wheels.map(w=>w.surface),
        up:1-2*(c.q.x*c.q.x+c.q.z*c.q.z),airRoll:a.roll,pitch:a.pitch,fallen:c.roof,failed:c.wheels.some(w=>w.failed),
        message:hud.message,score:hud.score,impacts:c.impacts.map(j=>j.id)}
      if(!process.env.SILENT&&path.s>=Number(process.env.FROM??0)&&path.s<=Number(process.env.TO??1e4))console.log(
        n((i+1)/HZ),n(path.s),n(path.across),mph,n(c.severity),n(slide?.slip??slip,1),n(a.steer),n(-c.omega.y),
        n(a.throttle-a.brake),a.handbrake?'HB':'',slide?.active?'drift':'',slide?.boost?'boost':'',c.airborne?'air':'',row.impacts.join(','))
      record.push(row)
    }
    if(hud.status!=='driving'||response.refill)break
  }
  sim.dispose()
  return {mode,avoid,elapsed:hud.tick/HZ,score:hud.score,status:hud.status,maxSlip,topSpeed,longestAir,longestDrift,rollDeg,
    nearest,impacts,record,maxAcross:n(maxAcross),slides,boosts,tools,severity:c.severity,
    topMph:n(topSpeed/.44704),exitMph:n(c.speed/.44704)}
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('drive.ts')){
  for(const mode of ['fare','descent'] as const){
    if(process.env.ONLY&&mode!==process.env.ONLY)continue
    if(!process.env.SILENT)console.log('time_s station_m offset_m mph severity slip_deg steer yaw_rad_s pedal events')
    const run=await measure(mode,process.env.TOUR?'tour':!process.env.CENTRE)
    console.log(JSON.stringify(process.env.SILENT?run:{...run,record:undefined,impacts:run.impacts.filter(e=>/^(traffic|rail|sign|crate)/.test(e.id))}))
  }
}
