import type { Mode, POSE, Quat, Solid, Track, V, Surface } from '../contracts'
import { HZ } from '../contracts'
import { lowerworks, moduleAt, rows, type Connection, type StreetModule } from './kit'

export const v = (x:number, y:number, z:number):V => ({x,y,z})
export const orient = (angle:number, pitch=0,bank=0):Quat => {
  const s=Math.sin(-angle/2), c=Math.cos(angle/2), a=Math.sin(pitch/2), b=Math.cos(pitch/2)
  const u=Math.cos(bank/2),k=Math.sin(bank/2)
  return {x:c*a*u+s*b*k,y:s*b*u-c*a*k,z:-s*a*u+c*b*k,w:c*b*u+s*a*k}
}
export const point = (p:V, heading:number, right=0, ahead=0, up=0):V =>
  v(p.x+right*Math.cos(heading)+ahead*Math.sin(heading),p.y+up,p.z+right*Math.sin(heading)-ahead*Math.cos(heading))
export const distance = (a:V,b:V) => Math.hypot(a.x-b.x,a.z-b.z)
export const direction = (a:V,b:V) => Math.atan2(b.x-a.x, a.z-b.z)
export const mix = (a:V,b:V,d:number) => v(a.x+(b.x-a.x)*d,a.y+(b.y-a.y)*d,a.z+(b.z-a.z)*d)

export type Link = {
 id:string; a:V; b:V; h:number; grade:number; width:number; length:number; start:number;
 bend:number; deck:Solid; hA:number; hB:number; bankA:number; bankB:number; bank:number; surface:Surface
 module?:StreetModule; gallery?:[number,number]
}
export type Sector = {name:string; at:number}
export type Streets = Track & {
 links:Link[]; sectors:Sector[]; finish:number;modules?:StreetModule[];connections?:Connection[]
}
const names=['Upper Terraces','Cliff Run','Clay Cut','Copper Row','Needle Point','The Switchback','Upper Wharf','Launch Deck','Kiln Market','Freight Chicane','Lowerworks','Breakwater','Tideglass','Harbor Sprint','Harbor Finish']
const box=(id:string,kind:Solid['kind'],p:V,size:V,h=0,g=0):Solid=>({id,p,size,kind,q:orient(h,g)})
function road(t:Streets,id:string,a:V,b:V,width:number,bend=0,extension=0.035,bakeBox=true) {
  const h=direction(a,b), length=distance(a,b), grade=Math.atan2(b.y-a.y,length)
  const depth=id.startsWith('leap-receiver')?.2:id.startsWith('leap')?.26:.95
  const center=point(mix(a,b,.5),h,0,Math.sin(grade)*depth/2,-Math.cos(grade)*depth/2)
  const deck=box(id,'road',center,v(width,depth,length/Math.cos(grade)+extension),h,grade)
  const last=t.links.at(-1)
  const link:Link={id,a,b,h,hA:h,hB:h,bankA:0,bankB:0,bank:0,surface:'asphalt',width,grade,length,bend,start:last?last.start+last.length:0,deck}
  t.links.push(link)
  if(bakeBox)t.solids.push(deck)
  return link
}
function guard(t:Streets,l:Link,side:number,offset=l.width/2,height=1.12) {
  const d=offset*side, g=l.grade, k=Math.tan(l.bend/2)
  const length=(l.length-2*d*k)/Math.cos(g)
  const midpoint=point(mix(l.a,l.b,.5),l.h,d,-.48*Math.sin(g),.48*Math.cos(g))
  t.solids.push({...box('rail/'+l.id+'/'+side,'wall',midpoint,v(.5,height,length+.18),l.h,g),family:'rail'})
}
function item(t:Streets,p:V,heading:number,family:'crate'|'sign'){
  const size=family==='crate'?v(1.1,.98,.95):v(1.6,1.12,.56)
  const id=family+'-'+t.solids.filter(s=>s.kind==='prop').length
  t.solids.push({...box(id,'prop',point(p,heading,0,0,size.y/2),size,heading),family})
}
export function at(t:Streets,s:number,lateral=0){
  // Keep exact connector ties on the incoming chord. The same query is made
  // repeatedly for camera, vehicle trajectories and route warnings.
  let low=0,high=t.links.length-1
  while(low<high){
    const i=(low+high)>>1,l=t.links[i]
    if(l.start+l.length>=s)high=i
    else low=i+1
  }
  const l=t.links[low]
  const f=Math.max(0,Math.min(1,(s-l.start)/l.length))
  return {p:ribbonPoint(l,f,lateral),h:l.hA+f*l.bend,g:l.grade,l}
}
export function location(t:Streets,p:V){
  let best=t.links[0], residual=Infinity, along=0, across=0
  for(const l of t.links) {
    if(l.id.startsWith('leap'))continue
    const dx=p.x-l.a.x, dz=p.z-l.a.z, f=(dx*(l.b.x-l.a.x)+dz*(l.b.z-l.a.z))/l.length
    const d=Math.min(l.length,Math.max(0,f))
    const x=(-dx*(l.b.z-l.a.z)+dz*(l.b.x-l.a.x))/l.length
    // The plazas span the entire district. Assign them by surface footprint
    // instead of nearest centreline, or the corners map to a different street.
    const side=t.mode==='fare'?Math.max(0,Math.abs(x)-l.width/2):x
    const cost=side*side+(f-d)**2
    if(cost<residual){residual=cost;best=l;along=d;across=x}
  }
  return {l:best,along,across,s:best.start+along,residual}
}

// Each pair is [run in metres,0] or [radius in metres,signed turn degrees].
// A 174-degree right hairpin folds the plateau back toward the flyover.
export const alignment=[
  [156,0],[65,50],[35,0],[41,-73],[42,0],[50,58],
  [100,0],[18,174],[58,0],[39,-92],
  [186,0],[45,-98],[17,0],[29,63],[18,0],[32,-60],
  [80,0],[60,110],[70,0],[36,-130],[190,0]
]
// [station, rise/run]. Sample the integral at the midpoint of each chord.
const grades=[
  [0,-.086],[100,-.086],[150,-.155],[181,-.04],[215,-.065],[238,.035],
  [267,-.042],[292,-.07],[335,-.116],[363,-.057],[387,-.11],[444,-.11],
  [476,-.015],[532,-.015],[566,-.08],[594,-.14],[630,-.03],[653,-.05],
  [700,-.112],[831,-.112],[860,-.038],[890,-.02],[915,-.067],[975,-.074],
  [1023,-.044],[1064,-.132],[1085,-.08],[1114,.026],[1146,-.04],[1229,-.05],
  [1250,-.098],[1292,-.106],[1316,-.02],[1386,-.01],[1421,-.08],[1480,-.08],
  [1510,-.005],[1570,0]
]
function slope(s:number){
  for(let i=1;i<grades.length;i++)if(s<grades[i][0]){
    const [x,k]=grades[i-1],[y,w]=grades[i]
    return k+(w-k)*Math.max(0,(s-x)/(y-x))
  }
  return 0
}
const pavement=(s:number):Surface=>
  s>220&&s<337||s>1215&&s<1294?'gravel':s>922&&s<1037?'dirt':'asphalt'
function ribbonPose(a:V,b:V,bank:number,depth:number):POSE{
  const h=direction(a,b),g=Math.atan2(b.y-a.y,distance(a,b))
  return {p:point(mix(a,b,.5),h,Math.sin(bank)*depth/2,Math.sin(g)*Math.cos(bank)*depth/2,-Math.cos(g)*Math.cos(bank)*depth/2),q:orient(h,g,bank)}
}
/** Hinge lines are shared between the render surface and collision triangles.
 * Fractions run from entry to exit, offset is local right in metres. */
export function ribbonPoint(l:Link,fraction:number,offset=0,up=0):V{
  const a=point(l.a,l.hA,offset,0,up+Math.tan(l.bankA)*offset)
  const b=point(l.b,l.hB,offset,0,up+Math.tan(l.bankB)*offset)
  if(fraction===0)return a
  if(fraction===1)return b
  return mix(a,b,fraction)
}
function ribbonDeck(t:Streets){
  const meshes=new Map<Surface,V[]>()
  for(const l of t.links){
    const path=meshes.get(l.surface)??[]
    const a=ribbonPoint(l,0,-7),b=ribbonPoint(l,0,7),c=ribbonPoint(l,1,7),d=ribbonPoint(l,1,-7)
    // Split at the centreline to halve roll-transition interpolation error.
    path.push(a,l.a,l.b,a,l.b,d,l.a,b,c,l.a,c,l.b)
    meshes.set(l.surface,path)
  }
  for(const [surface,points] of meshes){
    const mesh=box('ribbon/'+surface,'road',v(0,0,0),v(1,1,1))
    t.solids.push({...mesh,family:'ribbon',surface,points})
  }
}
function shoulder(t:Streets,l:Link,side:number){
  if(l.gallery){
    // The landing straight opens onto a paved arcade. The upper race
    // line stays exactly as wide as before. Only the two wings change.
    const a=ribbonPoint(l,0,l.gallery[0]*side),b=ribbonPoint(l,1,l.gallery[1]*side)
    const h=direction(a,b)
    const p=point(mix(a,b,.5),h,side*2.34,0,9.5)
    t.solids.push({...box('gallery/'+l.id+'/'+side,'wall',p,v(5,24,distance(a,b)+.78),h),family:'facade'})
    return
  }
  const outside=Math.sign(l.bend)===-side
  const kind=outside?'berm':l.bend?'rumble':'shoulder'
  const strip=(family:string,surface:Surface,x:number,width:number,top:number,depth:number,
    cross=0,from=0,to=1,suffix='')=>{
    const a=ribbonPoint(l,from,x*side,top),b=ribbonPoint(l,to,x*side,top)
    const bank=l.bank+cross*side
    const size=v(width/Math.cos(bank),depth,Math.hypot(distance(a,b),a.y-b.y)+.05)
    const pose=ribbonPose(a,b,bank,depth)
    t.solids.push({id:family+'/'+l.id+'/'+side+suffix,kind:family==='rail'?'wall':'road',surface,family,size,...pose})
  }
  strip('rail','asphalt',7,.44,1.06,1.26)
  if(kind==='berm'){
    strip('berm','dirt',6.28,1.44,.196,.41,.265)
  }else if(kind==='rumble'){
    const n=Math.max(2,Math.round(l.length/1.38))
    for(let k=0;k<n;k++)strip('rumble','rumble',6.03,1.12,k%2?.057:.026,.14,.018,k/n,(k+1)/n,'/'+k)
  }else strip('shoulder','gravel',6.21,1.53,.016,.17)
}
function descent(t:Streets){
  let cursor=v(0,109,18),angle=0,s=0
  for(const [i,[r,turn]] of alignment.entries()){
    const sweep=turn*Math.PI/180
    const count=turn?Math.ceil(Math.abs(sweep)*Math.max(5.5,r/6.2)):Math.ceil(r/8)
    const bend=sweep/count,length=turn?2*r*Math.abs(Math.sin(bend/2)):r/count
    for(let j=0;j<count;j++){
      const end=point(cursor,angle+bend*.5,0,length,length*slope(s+length/2))
      // Main deck is baked once below. OBB descriptor is retained for tools.
      const l=road(t,(turn?'arc':'leg')+i+'.'+j,cursor,end,14,bend,.035,false)
      l.hA=angle;l.hB=angle+bend;l.surface=pavement(s+length/2)
      cursor=end;angle+=bend;s+=length
    }
  }
  const curves=alignment.flatMap(([r,turn],i)=>{
    if(!turn)return []
    const pieces=t.links.filter(l=>l.id.startsWith('arc'+i+'.'))
    const end=pieces.at(-1)!
    return [{s:pieces[0].start,end:end.start+end.length,bank:-Math.sign(turn)*Math.min(.165,.047+2.3/r)}]
  })
  const bankAt=(d:number)=>curves.reduce((b,c)=>b+c.bank*change(d,c.s-18,c.s+12)*(1-change(d,c.end-12,c.end+18)),0)
  for(const l of t.links){
    l.bankA=bankAt(l.start)
    l.bankB=bankAt(l.start+l.length)
    l.bank=(l.bankA+l.bankB)/2
    Object.assign(l.deck,ribbonPose(l.a,l.b,l.bank,l.deck.size.y),{surface:l.surface})
  }
  ribbonDeck(t)
  const sidewalk:V[]=[]
  const width=(s:number)=>7.06+18*change(s,706,764)*(1-change(s,796,845))
  for(const l of t.links)if(l.start>=698&&l.start<845){
    l.gallery=[width(l.start),width(l.start+l.length)]
    for(const k of [-1,1]){
      const a=ribbonPoint(l,0,7*k),b=ribbonPoint(l,0,l.gallery[0]*k)
      const c=ribbonPoint(l,1,l.gallery[1]*k),d=ribbonPoint(l,1,7*k)
      if(k===1)sidewalk.push(a,b,c,a,c,d)
      else sidewalk.push(a,c,b,a,d,c)
    }
  }
  t.solids.push({...box('arcade/apron','road',v(0,0,0),v(1,1,1)),family:'apron',surface:'asphalt',points:sidewalk})
  for(const l of t.links){shoulder(t,l,-1);shoulder(t,l,1)}
  t.finish=1495
  t.sectors=[18,146,304,411,482,569,677,713,841,935,1054,1203,1298,1411,t.finish].map((at,i)=>({name:names[i],at}))
  const ramp=at(t,734,-4.02)
  let lip=ramp.p
  for(const [i,g] of [-.06,.035,.145,.21].entries()){
    const next=point(lip,ramp.h,0,6,g*6)
    road(t,'leap-lowerworks.'+i,lip,next,4.66)
    lip=next
  }
  for(const [station,x,f] of [[65,-5,1],[80,5,0],[138,-4.6,0],[211,4,1],[316,4.6,0],[386,-4.3,0],[458,4.6,1],
    [583,-4.4,0],[596,-4.5,0],[723,-4,1],[849,-4.8,0],[954,4,1],[1061,4,0],[1066,4,0],[1070,4,1],[1273,-4,1],[1428,-5,0]]){
    const a=at(t,station,x)
    item(t,a.p,a.h,f?'sign':'crate')
  }
  for(const [station,x,w,d,f] of [[0,0,14,.8,1],[s-.3,0,14,.8,1],[236,5.52,2,2.4,0],[337,-5.65,2,3,1],
    [660,5.48,2.2,2.5,0],[914,-5.33,2.6,2,0],[988,5.4,2.1,2.5,0],[1239,-5.48,2.3,2.3,1],[1398,5.23,2.5,3,0]]){
    const a=at(t,station,x),family=f?'concrete':'tire'
    t.solids.push({...box(family+'/'+Math.round(station),'wall',point(a.p,a.h,0,0,.6),v(w,1.36,d),a.h,a.g),family})
  }
}

// Two distinct terraces and a central transfer deck, joined by powered avenues.
// All junctions are one flat collision patch each. Slots between decks are filled by grades.
export const levels=rows
export function height(z:number){
  for(let i=1;i<levels.length;i++){
    const [a,y]=levels[i-1],[b,u]=levels[i]
    if(z>=b)return y+(u-y)*Math.max(0,(a-z)/(a-b))
  }
  return 4
}
export const onRoad=(x:number,z:number)=>v(x,height(z),z)
export const nodes=[onRoad(0,0),onRoad(0,-142),onRoad(164,-142),onRoad(164,0)]
export const bays=[onRoad(0,0),onRoad(23,-147),onRoad(169,-120),onRoad(141,5)]
export const stops=[onRoad(18,5),onRoad(0,-124),onRoad(145,-147)]
export const shelters=bays.map((p,i)=>({p:point(p,i*Math.PI/2,-7.6,0),h:i*Math.PI/2}))
export const waiting=bays.map((p,i)=>point(p,i*Math.PI/2,-4.65,-.7,.14))
export const pickupZone={halfWidth:2.2,halfLength:3.6}

function launchKit(){
  const pieces:StreetModule[]=[]
  function stack(id:string,p:V,h:number,width:number,zone:StreetModule['zone'],profile:number[][]){
    for(const [i,[length,rise]] of profile.entries()){
      const module=moduleAt('leap-'+id+(profile.length===1?'':'.'+i),p,h,{
        kind:rise<0&&id==='receiver'?'receiver':'launch',risk:'stunt',width,length,rise,zone
      })
      pieces.push(module)
      p=module.b
    }
  }
  stack('kiln',onRoad(-7.25,-32),0,7,'market',[-.055,.045,.15,.25].map(s=>[6,s*6]))
  stack('approach',onRoad(-7.25,-72),0,8,'canal',[[13,2]])
  stack('receiver',v(-7.25,10,-85),0,8,'canal',[[18,height(-103)-10]])
  stack('spillway',onRoad(82,-86),0,8,'canal',[[14,2.4]])
  stack('quay',onRoad(52,-157),Math.PI/2,7,'harbor',[[6,.4],[6,.85],[6,1.16]])
  stack('cinema',onRoad(177,-99),Math.PI,7,'canal',[[6,1.12],[6,1.59],[6,1.61]])
  return pieces
}
const ramps=launchKit()
/** Elevation of the topmost driveable deck. Supports world-space navigation marks. */
export function streetHeight(x:number,z:number):number{
  let y=height(z)
  for(const r of ramps){
    const dx=r.b.x-r.a.x,dz=r.b.z-r.a.z,n=dx*dx+dz*dz
    const f=((x-r.a.x)*dx+(z-r.a.z)*dz)/n
    if(f>=0&&f<=1&&Math.abs((x-r.a.x)*dz-(z-r.a.z)*dx)<=r.width*.5*Math.sqrt(n)){
      y=Math.max(y,r.a.y+(r.b.y-r.a.y)*f)
    }
  }
  return y
}

function district(t:Streets) {
  const district=lowerworks()
  t.modules=[...district.pieces,...launchKit()]
  t.connections=district.connections
  for(const module of t.modules){
    const l=road(t,module.id,module.a,module.b,module.width,0,module.kind==='receiver'?.005:.035)
    l.module=module
    if(module.kind==='grade'||module.kind==='junction'&&l.a.x===0)guard(t,l,-1)
    if(module.kind==='grade'||module.kind==='junction'&&l.a.x===164)guard(t,l,1)
  }
  // Low outer sea walls; high infill keeps service courtyards physically closed.
  t.solids.push({...box('north','wall',v(82,4.56,-165),v(210,1.3,.5)),family:'rail'},{...box('south','wall',v(82,12.56,23),v(210,1.3,.5)),family:'rail'})
  for(const x of [47.25,116.75])for(const z of [-41,-101]){
    t.solids.push(box('block/'+x+'/'+z,'wall',v(x,height(z)+3,z),v(48.5,12,34)))
  }
  for(const [i,{p,h}] of shelters.entries()){
    t.solids.push(box('shelter/'+i,'wall',point(p,h,0,0,.65),v(3.45,1.3,6.75),h))
    t.solids.push({...box('waiting/'+i,'wall',point(waiting[i],h,0,0,.25),v(1.3,.86,1.75),h),family:'waiting'})
  }
  // Separate the launch decks, quick slalom and wide traffic lanes. The
  // lowered edges are walls as well as visual refuges, never stunt credit.
  for(const [x,z,w,d] of [
    [-2.6,-43,1.2,21],[3.25,-35,1.7,14],[-2.35,-98,1.3,19],[3.3,-109,1.8,11],
    [46,-141,14,2],[81,-151.5,24,1.45],[112,-141.5,18,2.6],
    [159,-98,2.5,12],[184,-42,2.5,17],[161,-44,1.6,11],
    [119,-3,17,3],[67,12,19,2.8],[45,-6,14,2.2],
    [48,-76,12,2.5],[116,-66,14,2.5]
  ]){
    const grade=Math.atan((height(z-d*.5)-height(z+d*.5))/d)
    t.solids.push({...box('island/'+x+'/'+z,'wall',v(x,height(z)+.36,z),v(w,.87,d/Math.cos(grade)),0,grade),family:'island'})
  }
  for(const [x,z,f] of [[-7,-25,1],[6,-40,0],[6,-43,0],[26,-66,1],[123,-67,0],[123,-69,0],[80,-31,1],
    [80,-42,0],[82,-81,0],[84,-81,0],[44,-149,1],[157,-96,0],[160,-96,0],[161,-92,1],[102,4,0],[80,4,1]]){
    item(t,onRoad(x,z),z===-66||z===-149||z===4?Math.PI/2:0,f?'sign':'crate')
  }
}

// Rounded rectangular loops; angle goes clockwise from -Z. Actors share the perimeter with a fixed gap.
function circuit(s:number) {
  const r=15, span=140, depth=118, quarter=Math.PI*r/2
  let pos=onRoad(12,-12-r), h=0
  s%=(span+depth)*2-8*r+4*quarter
  for(let i=0;i<4;i++){
    const d=(i%2?span:depth)-2*r
    if(s<=d){pos=point(pos,h,0,s);break}
    pos=point(pos,h,0,d);s-=d
    const center=point(pos,h,r)
    h+=Math.min(quarter,s)/r
    pos=point(center,h,-r)
    if(s<=quarter)break
    s-=quarter
  }
  const p=onRoad(pos.x,pos.z)
  return {p,h,g:Math.atan((height(pos.z-.4*Math.cos(h))-height(pos.z+.4*Math.cos(h)))/.8)}
}
const change=(s:number,from:number,to:number)=>{
  const u=Math.max(0,Math.min(1,(s-from)/(to-from)))
  return u*u*(3-2*u)
}
/** Metres along the road centreline. These are target poses for finite-mass
 * steering servos, never corrections applied directly to dynamic transforms.
 * The pickup moves left, the shuttle pulls out at the shelf and the small
 * hatch climbs the opposing lane. Timing never depends on the player's pace. */
export function descentPlan(t:Streets,i:number,seconds:number){
  const s=i===0?Math.min(t.finish+20,59+9*seconds):
          i===1?Math.min(t.finish+40,313+7.5*seconds):
          Math.max(22,1509-8.1*seconds)
  const lane=(d:number)=>i===0?3-4.28*change(d,73,111)+4.23*change(d,160,221):
    i===1?-3.45+4.56*change(d,400,447)+1.9*change(d,520,567):
    -3.26+1.92*change(d,992,1072)-1.92*change(d,1130,1190)+3.51*(change(d,660,704)-change(d,810,847))
  const offset=(d:number)=>{
    const base=at(t,d)
    // Tangent smoothing avoids lateral snaps at arc chord boundaries.
    const yaw=direction(at(t,d-5).p,at(t,d+5).p)
    return point(base.p,yaw,lane(d),0,Math.tan(base.l.bank)*lane(d))
  }
  const f=i===2?-1:1
  const back=offset(s-3*f),ahead=offset(s+3*f)
  return {p:offset(s),h:direction(back,ahead),g:Math.atan2(ahead.y-back.y,distance(back,ahead))}
}
export function trafficAt(t:Streets,tick:number):Solid[]{
  return [0,1,2].map(i=>{
    const {p,h,g}=t.mode==='fare'?circuit(53+i*160+tick*7.8/HZ):
      descentPlan(t,i,tick/HZ)
    const size=[v(1.86,1.56,4.1),v(2.05,2.15,5.2),v(1.74,1.45,3.8)][i]
    return box('traffic'+i,'traffic',point(p,h,0,0,size.y/2+.08),size,h,g)
  })
}
export function buildStreets(mode:Mode):Streets{
  if(mode==='yard')throw new Error('Yard belongs to the driving workshop')
  const spawn:POSE={p:mode==='fare'?v(0,12.08,0):v(0,89.12,0),q:orient(0)}
  const t:Streets={mode,spawn,links:[],solids:[],sectors:[],finish:0}
  if(mode==='fare')district(t)
  else {
    descent(t)
    const a=at(t,18)
    t.spawn={p:point(a.p,0,0,0,.12),q:orient(0,a.g)}
  }
  t.solids.push(...trafficAt(t,0))
  return t
}
