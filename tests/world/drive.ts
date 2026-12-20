import { neutral,HZ,type Car,type Solid,type V } from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {createPhysics} from '../../src/sim'
import {createRules,createTrack} from '../../src/world'
import {at,location,v,direction,distance,type Streets} from '../../src/world/streets'
import {forward} from '../../src/modes/style'
const clip=(n:number,min=0)=>Math.max(min,Math.min(1,n))

// A path in metres, not a pose script. The chase drives through the exact same
// quantized steering/pedal/action codec and fixed step as the browser.
const line=[
  [18,0],[59,0],[91,1.95],[128,1.95],[171,-1.8],[210,1.45],[244,.1],
  [310,.7],[366,1.3],[417,-1.55],[472,-1.22],[530,1.95],[573,1.85],
  [616,.1],[671,-1.25],[728,1.38],[751,.88],[804,-4.65],[902,-4.65],[938,1],
  [967,1.5],[1010,-.65],[1050,.83],[1137,.83],[1168,1],[1227,-1.1],[1265,0],
  [1310,1],[1370,-1],[1420,2],[1495,0],[1530,0]
]
export const safeLine=[
  [18,0],[55,0],[100,3.6],[144,3.6],[190,0],[360,0],[437,-3.8],[510,-3.8],
  [544,0],[771,0],[813,2.6],[925,2.6],[970,0],[1032,2.4],[1059,1.93],[1104,1.93],[1142,0],[1530,0]
]
function lane(s:number,trace:number[][]){
  for(let i=1;i<trace.length;i++){
    const [back,x]=trace[i-1],[end,y]=trace[i]
    if(s<=end){const u=clip((s-back)/(end-back));return x+(y-x)*u*u*(3-2*u)}
  }
  return 0
}
export function pilot(t:Streets,c:Car,tick:number,avoid:boolean|'tour'=true){
  const input=neutral()
  const loc=location(t,c.p)
  const s=loc.s,aim=s+Math.max(10,.65*c.speed)
  const future=at(t,aim,avoid?lane(aim,avoid==='tour'?safeLine:line):0)
  const h=direction(v(0,0,0),forward(c.q))
  const error=direction(c.p,future.p)-h
  const turn=Math.atan2(Math.sin(error),Math.cos(error))
  input.steer=clip(turn*3.3+c.omega.y*.14,-1)
  let target=31
  for(let k=0;k<70;k+=4){
    const l=at(t,s+k).l
    if(l.bend)target=Math.min(target,Math.sqrt(7.7*l.length/Math.abs(l.bend)+2*7*k))
  }
  if(t.mode==='fare'){
    if(tick<HZ*.65)return neutral()
    input.steer=clip(-c.p.x*.15-h*1.4,-1)
    target=Math.min(19,Math.sqrt(2*7*Math.max(0,124+c.p.z)))
    if(target<.5)return {...neutral(),handbrake:true}
  }else if(avoid==='tour'){
    target=Math.min(25,target)
  }else{
    if(avoid&&s>765&&s<905){
      target=Math.min(target,24)
      if(c.airborne){
        input.steer=0
        input.pitch=s<862.7?-1:0
        input.trim=c.tools.trim&&s>856
        input.roll=s>856&&s<888.12?1:0
      }
      if(s>874&&c.tools.clamp&&!c.airborne)input.clamp=true
    }
    if(s>1445&&c.tools.kick)input.kick=true
    if(s>1445)target=42
  }
  input.throttle=clip((target-c.speed)*.7)
  input.brake=clip((c.speed-target)*.5)
  if(avoid===true&&s>558&&s<566.42&&t.mode==='descent'){
    input.handbrake=true
    input.steer=-.78
    input.throttle=.6
    input.brake=0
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
    const f=forward(c.q)
    const slip=Math.abs(Math.atan2(c.v.x*f.z-c.v.z*f.x,c.v.x*f.x+c.v.z*f.z))*180/Math.PI
    if(c.speed>8&&!c.airborne)maxSlip=Math.max(maxSlip,slip)
    air=c.airborne?air+1:0
    if(c.airborne&&path.s>855&&path.s<920){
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
    if(i%HZ===0||hud.status!=='driving'||response.refill||c.impacts.some(j=>j.speed>6)){
      const row={tick:i+1,x:c.p.x,y:c.p.y,z:c.p.z,mps:c.speed,air:c.airborne,damage:c.damage,station:path.s,side:path.across,slip,
        message:hud.message,score:hud.score,impacts:c.impacts.map(j=>j.id)}
      if(!process.env.SILENT)console.log((i/HZ).toFixed(2),path.s.toFixed(0),path.across.toFixed(1),c.speed.toFixed(1),c.severity.toFixed(2),slip.toFixed(1),hud.message,row.impacts)
      record.push(row)
    }
    if(hud.status!=='driving'||response.refill)break
  }
  sim.dispose()
  return {mode,avoid,elapsed:hud.tick/HZ,score:hud.score,status:hud.status,maxSlip,topSpeed,longestAir,longestDrift,rollDeg,nearest,impacts,record}
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('drive.ts')){
  for(const mode of ['fare','descent'] as const){
    if(process.env.ONLY&&mode!==process.env.ONLY)continue
    const run=await measure(mode,process.env.TOUR?'tour':!process.env.CENTRE)
    console.log(JSON.stringify(process.env.SILENT?run:{...run,record:undefined,impacts:run.impacts.filter(e=>e.id.startsWith('traffic'))}))
  }
}
