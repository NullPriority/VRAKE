import { neutral,HZ,type Car,type Solid,type V } from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {createPhysics,profile,type Simulation} from '../../src/sim'
import {createRules,createTrack} from '../../src/world'
import {at,location,v,direction,distance,type Streets} from '../../src/world/streets'
import {forward} from '../../src/modes/style'
const clip=(n:number,min=0)=>Math.max(min,Math.min(1,n))

// R06 Needle Point pace notes: [station in metres, desired offset to right].
// Only normalized controls leave the pilot. The same input codec, suspension,
// drift controller, traffic and gate checks run in the browser and headless.
const line=[
  [18,0],[50,0],[88,3.38],[126,3.38],[157,-.5],[185,1.3],[215,1],
  [242,.45],[282,-.5],[325,-.55],[357,.53],[414,-2.7],[469,-2.7],
  [490,1],[520,1.1],[550,.3],[590,1.25],[628,-1.3],[660,.2],
  [712,-4.02],[806,-4.02],[852,.4],[916,-1],[965,1.5],[1040,1.5],
  [1085,1.5],[1120,.15],[1300,0],[1600,0]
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
// Short entry pulses. Feedback resumes immediately to countersteer and catch
// the slide. At Needle Point, feint left to load the right tires before the
// 174° right turn, then reverse lock without touching the handbrake.
const entries:[start:number,end:number,steer:number,throttle:number,handbrake:boolean][]=[
  [149,159,.97,.72,true], [242,251,-.85,.55,true], [339,345.4,.76,.45,true],
  [479,483,-.87,.36,false], [483,495,.94,.62,false],
  [598,605,-.83,.55,true], [842,850,-.74,.5,true], [930,937,.88,.5,true],
  [1115,1123,.83,.59,true], [1291,1299.1,-.84,.55,true]
]
export function pilot(t:Streets,c:Car,tick:number,avoid:boolean|'tour'=true){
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
  const race=avoid===true
  const loc=location(t,c.p)
  const s=loc.s,aim=s+Math.max(10,.65*c.speed)
  const future=at(t,aim,avoid?lane(aim,race?line:safeLine):0)
  const error=direction(c.p,future.p)-h
  const turn=Math.atan2(Math.sin(error),Math.cos(error))
  input.steer=clip(turn*3.3+c.omega.y*.14,-1)
  let target=race?34:25
  for(let k=0;k<(race?100:70);k+=4){
    const l=at(t,s+k).l
    if(l.bend)target=Math.min(target,Math.sqrt((race?8.35:7.7)*l.length/Math.abs(l.bend)+14*k))
  }
  if(race&&s>676&&s<800){
    target=Math.min(target,24)
    if(c.airborne){
      input.steer=0
      input.roll=s<788.68&&s>756?1:0
      input.trim=c.tools.trim&&s>756
      input.pitch=s<762.9?-1:0
    }
    if(s>785&&!c.airborne&&c.tools.clamp)input.clamp=true
  }
  if(race&&s>t.finish-140){
    if(s>1444&&c.tools.kick)input.kick=true
    target=48
  }
  input.throttle=clip((target-c.speed)*.7)
  input.brake=clip((c.speed-target)*.5)
  if(race)for(const [from,end,steer,throttle,handbrake] of entries){
    if(s>=from&&s<end){
      input.handbrake=handbrake
      input.steer=steer
      input.throttle=throttle
      input.brake=0
    }
  }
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
  const flicks:number[]=[]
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
    if((sim as Simulation).rally?.flick===profile.rally.flickTicks)flicks.push(n(path.s))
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
        up:1-2*(c.q.x*c.q.x+c.q.z*c.q.z),flick:(sim as Simulation).rally?.flick,fallen:c.roof,failed:c.wheels.some(w=>w.failed),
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
    nearest,impacts,record,maxAcross:n(maxAcross),slides,boosts,tools,flicks,severity:c.severity,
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
