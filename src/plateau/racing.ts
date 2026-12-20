import type {Snapshot,V,DistrictTheme} from '../contracts'
import type {EndlessStage} from '../world/endless'
import {stage} from '../world/endless'
import {closest} from '../urban/clearance'
import {roads} from './streets'
import type {PlateauRoad} from './geometry'

const key='vrake.racing-line.v1'
let enabled=true
try{enabled=localStorage.getItem(key)!=='off'}catch{/* Ephemeral preference. */}
export function racingEnabled(){return enabled}
export function setRacingEnabled(on:boolean){
 enabled=on
 try{localStorage.setItem(key,on?'on':'off')}catch{/* Keep the session value. */}
}

const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n))
const smooth=(v:number)=>{const n=clamp(v,0,1);return n*n*(3-2*n)}
const length=(a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z)
const direction=(a:V,b:V)=>Math.atan2(b.x-a.x,a.z-b.z)
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const lerp=(a:V,b:V,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t})

export type Call='Brake'|'Lift'|'Release'|'Power'
export type Mark={p:V;right:V;s:number;limit:number;target:number;curve:number;grade:number;offset:number;gap:boolean}
export type Line={points:V[];marks:Mark[];end:number}
export type Advice={line:Line;along:number;speed:number;index:number;call:Call;mph:number;visible:boolean}

/** Resample by horizontal arc length, independent of mesh density.
 * A hairpin can point back up the valley on the way to a lower terrace. */
export function bakeLine(input:V[],theme:DistrictTheme,road?:PlateauRoad[],stop=true):Line{
 const points=input.filter((p,i)=>!i||length(p,input[i-1])>.01)
 const s=[0]
 for(let i=1;i<points.length;i++)s.push(s[i-1]+length(points[i-1],points[i]))
 const end=s.at(-1)!
 const at=(d:number)=>{
  let a=0,b=s.length-1
  while(b-a>1){const m=(a+b)>>1;if(s[m]<=d)a=m;else b=m}
  return lerp(points[a],points[b],clamp((d-s[a])/(s[b]-s[a]||1),0,1))
 }
 const grip=theme==='snow'?5.4:theme==='dirt'?6.75:8.2
 const marks=points.map((p,i):Mark=>{
  const a=at(s[i]-8),b=at(s[i]+8)
  const curve=wrap(direction(p,b)-direction(a,p))/8
  const grade=clamp((a.y-b.y)/Math.max(1,length(a,b)),-.35,.48)
  const yaw=direction(a,b)
  let right={x:Math.cos(yaw),y:0,z:Math.sin(yaw)},gap=false,best=6
  for(const f of road??[]){
   const {gap:d,i:j,t}=closest(f.guide,p)
   if(d>=best)continue
   best=d
   const l=f.sections[j],r=f.sections[j+1]
   if(!l||!r)continue
   right=lerp(l.right,r.right,t)
   gap=!!l.gap||!!r.gap
  }
  const lateral=clamp(grip-8*right.y*Math.sign(curve),grip*.76,grip*1.16)
  const cap=Math.min(44,Math.sqrt(lateral/Math.max(.001,Math.abs(curve))))
  return {s:s[i],p,right,curve,grade,gap,limit:cap,target:cap,offset:0}
 })
 // Let the most restrictive downstream turn determine the approach.
 // Gravity adds braking distance on a plunge and shortens it uphill.
 if(stop)marks[marks.length-1].target=marks[marks.length-1].limit=0
 const brake=theme==='snow'?5.7:theme==='dirt'?6.7:8
 for(let i=marks.length-2;i>=0;i--){
  const m=marks[i],next=marks[i+1]
  const a=Math.max(2.8,brake-8.5*m.grade)
  const allowed=Math.sqrt(next.limit**2+2*a*(next.s-m.s))
  if(allowed<m.limit){m.limit=allowed;m.target=next.target}
 }
 // Reach the outside before turn-in, clip the inside once established.
 const shape=marks.map((m,i)=>{
  const future=marks[Math.min(i+8,marks.length-1)]
  const turn=clamp(m.curve*32,-1,1)
  return clamp(turn*2-(1-Math.abs(turn))*clamp(future.curve*32,-1,1)*1.57,-1.95,1.95)
 })
 marks.forEach((m,i)=>{
  for(let j=-3;j<=3;j++)m.offset+=shape[clamp(i+j,0,marks.length-1)]*(4-Math.abs(j))/16
  m.offset*=smooth(m.s/20)*smooth((end-m.s)/25)
 })
 return {points,marks,end}
}

const profiles=new WeakMap<EndlessStage,Map<string,Line>>()
function route(f:Snapshot){
 const {hud:h,car:c}=f
 if(h.plateauSeed===undefined||!h.passenger||!h.locked||h.service||h.crossroad?.active||c.airborne||c.reverse||c.roof||c.spinStop)return
 const leg=stage(h.stage??0,h.stageX,h.theme,h.plateauSeed)
 const r=leg.routes.find(r=>r.id===h.choice)
 if(!r)return
 const features=roads(leg)
 const cut=features.find(k=>k.type==='cut'&&k.from===r.risk&&(
   (h.diversion?.active&&h.diversion.label===k.name)||closest(k.guide,c.p).gap<k.width*.39))
 if(cut?.launch&&cut.landing){
  // Never draw a braking lane over a flying gap, or tell a driver to
  // bleed off launch speed while aiming the jump.
  const i=closest(cut.guide,c.p).i
  if(i<=closest(cut.guide,cut.landing).i+2)return
 }
 const group=profiles.get(leg)??new Map<string,Line>()
 profiles.set(leg,group)
 const id=cut?.id??r.id
 let line=group.get(id)
 if(!line){
  const lanes=cut?[cut]:features.filter(k=>k.type==='main'&&k.branch===r.risk)
  line=bakeLine(cut?.guide??r.via,leg.theme,lanes,!cut)
  group.set(id,line)
 }
 return line
}

export function sample(line:Line,along:number){
 const marks=line.marks
 let i=0,b=marks.length-1
 while(b-i>1){const mid=(i+b)>>1;if(marks[mid].s<=along)i=mid;else b=mid}
 const a=marks[i],c=marks[b],u=clamp((along-a.s)/(c.s-a.s||1),0,1)
 return {...a,p:lerp(a.p,c.p,u),right:lerp(a.right,c.right,u),offset:a.offset+(c.offset-a.offset)*u,limit:a.limit+(c.limit-a.limit)*u}
}
export function command(mark:Mark,speed:number):Call{
 const error=speed-mark.limit
 if(error>.25)return 'Brake'
 if(Math.abs(mark.curve)>.016&&error<=.25&&error> -3)return 'Release'
 if(error> -2.65)return 'Lift'
 return 'Power'
}
export function advice(f:Snapshot):Advice|undefined{
 if(!enabled)return
 const line=route(f)
 if(!line||line.points.length<3)return
 const {car}=f
 const {gap,i,t}=closest(line.points,car.p)
 const a=line.marks[i],b=line.marks[i+1]
 const along=a.s+t*(b.s-a.s)
 const speed=Math.hypot(car.v.x,car.v.z)
 if(speed<4||gap>12||line.end-along<17||a.gap)return
 const facingX=-2*(car.q.x*car.q.z+car.q.y*car.q.w),facingZ=2*(car.q.x**2+car.q.y**2)-1
 if(facingX*a.right.z-facingZ*a.right.x<.45)return
 const lead=sample(line,along+Math.max(2,speed*.48))
 const target=Math.max(0,Math.round(lead.target/.44704))
 const call=command(lead,speed)
 const visible=lead.target>0&&(call!=='Power'||Math.abs(lead.curve)>.016)
 return {line,along,speed,index:i,call,mph:target,visible}
}
