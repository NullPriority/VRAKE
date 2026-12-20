import type { Mode, POSE, Quat, Solid, Track, V } from '../contracts'
import { HZ } from '../contracts'

export const v = (x:number, y:number, z:number):V => ({x,y,z})
export const orient = (angle:number, pitch=0):Quat => {
  const s=Math.sin(-angle/2), c=Math.cos(angle/2), a=Math.sin(pitch/2), b=Math.cos(pitch/2)
  return {x:c*a,y:s*b,z:-s*a,w:c*b}
}
export const point = (p:V, heading:number, right=0, ahead=0, up=0):V =>
  v(p.x+right*Math.cos(heading)+ahead*Math.sin(heading),p.y+up,p.z+right*Math.sin(heading)-ahead*Math.cos(heading))
export const distance = (a:V,b:V) => Math.hypot(a.x-b.x,a.z-b.z)
export const direction = (a:V,b:V) => Math.atan2(b.x-a.x, a.z-b.z)
export const mix = (a:V,b:V,d:number) => v(a.x+(b.x-a.x)*d,a.y+(b.y-a.y)*d,a.z+(b.z-a.z)*d)

export type Link = {
 id:string; a:V; b:V; h:number; grade:number; width:number; length:number; start:number;
 bend:number; deck:Solid
}
export type Sector = {name:string; at:number}
export type Streets = Track & {
 links:Link[]; sectors:Sector[]; finish:number
}
const names=['Upper Terraces','Turning Shelf','Residential Steps','Copper Row','Service Deck','Lowerworks','Kiln Market','Pump House Nine','Tideglass Terminal','Harbor Finish']
const W=17
const box=(id:string,kind:Solid['kind'],p:V,size:V,h=0,g=0):Solid=>({id,p,size,kind,q:orient(h,g)})
function road(t:Streets,id:string,a:V,b:V,width:number,bend=0,extension=0.035) {
  const h=direction(a,b), length=distance(a,b), grade=Math.atan2(b.y-a.y,length)
  const depth=id.startsWith('leap-receiver')?.2:id.startsWith('leap')?.26:.95
  const center=point(mix(a,b,.5),h,0,Math.sin(grade)*depth/2,-Math.cos(grade)*depth/2)
  const deck=box(id,'road',center,v(width,depth,length/Math.cos(grade)+extension),h,grade)
  const last=t.links.at(-1)
  const link={id,a,b,h,width,grade,length,bend,start:last?last.start+last.length:0,deck}
  t.links.push(link)
  t.solids.push(deck)
  return link
}
function guard(t:Streets,l:Link,side:number,offset=l.width/2,height=1.12) {
  const d=offset*side, g=l.grade, k=Math.tan(l.bend/2)
  const length=(l.length-2*d*k)/Math.cos(g)
  const midpoint=point(mix(l.a,l.b,.5),l.h,d,-.48*Math.sin(g),.48*Math.cos(g))
  t.solids.push(box('rail/'+l.id+'/'+side,'wall',midpoint,v(.5,height,length+.18),l.h,g))
}
function item(t:Streets,p:V,heading:number,family:'crate'|'sign'){
  const size=family==='crate'?v(1.1,.98,.95):v(1.6,1.12,.56)
  const id=family+'-'+t.solids.filter(s=>s.kind==='prop').length
  t.solids.push({...box(id,'prop',point(p,heading,0,0,size.y/2),size,heading),family})
}
export function at(t:Streets,s:number,lateral=0){
  const l=t.links.find(l=>l.start+l.length>=s)??t.links[t.links.length-1]
  return {p:point(mix(l.a,l.b,Math.max(0,Math.min(1,(s-l.start)/l.length))),l.h,lateral),h:l.h,g:l.grade,l}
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

// Quarter-circle corner pieces share a single horizontal deck height.
// Overlap follows the outer chord so neighboring collision strips never leave a hole.
function descent(t:Streets){
  const anchors=[v(0,90,18),v(0,75,-210),v(198,64,-210),v(198,50,-417),v(42,42,-417),
    v(42,21,-703),v(292,12,-703),v(292,5,-902),v(500,5,-902)]
  const radii=[0,44,50,40,34,56,48,44,0]
  let cursor=anchors[0]
  for(let i=1;i<anchors.length;i++){
    const c=anchors[i], r=radii[i], h=direction(anchors[i-1],c), b=point(c,h,0,-r)
    const n=distance(cursor,b), e=10, slope=(b.y-cursor.y)/(n-e)
    const pins=[cursor,point(cursor,h,0,e,slope*e*.5),point(b,h,0,-e,-slope*e*.5),b]
    for(let j=0;j<3;j++)road(t,'leg'+i+'.'+j,pins[j],pins[j+1],W)
    if(!r)break
    const out=direction(c,anchors[i+1]), turn=Math.sign(Math.sin(out-h)), pivot=point(b,h,r*turn)
    const bend=Math.PI/20*turn
    cursor=b
    for(let j=1;j<=10;j++){
      const end=point(pivot,h+bend*j,-turn*r)
      road(t,'arc'+i+'.'+j,cursor,end,W,bend,1.48)
      cursor=end
    }
  }
  for(const l of t.links){guard(t,l,1);guard(t,l,-1)}
  t.solids.push(box('buffer','wall',v(500,5.8,-902),v(.9,2,W)),box('stop','wall',v(0,90.8,18),v(W,2,.9)))
  const marker=(id:string)=>t.links.find(l=>l.id===id)!.start
  t.finish=marker('leg8.0')+88
  t.sectors=[18,marker('arc1.1'),marker('leg3.1'),marker('leg4.1'),marker('leg5.1'),marker('leg5.1')+53,
    marker('leg6.1'),marker('leg7.1'),marker('leg8.1'),t.finish].map((at,i)=>({name:names[i],at}))
  // A continuously supported fast lane remains open to the right.
  const ramp=at(t,marker('leg5.1')+73,-4.65)
  let lip=ramp.p
  for(const [i,slope] of [-.06,.035,.145,.21].entries()){
    const next=point(lip,ramp.h,0,6,6*slope)
    road(t,'leap-lowerworks.'+i,lip,next,5.5)
    lip=next
  }
  for(const [i,s,x,f] of [[1,75,6,0],[1,80,6,1],[2,28,-5.7,1],[3,66,4.4,0],[4,34,-6,0],[5,63,-4,1],[6,27,4,0],[6,31,4,0],[6,35,4,1],[7,58,-5.6,1],[8,38,-5,0]]) {
    const a=at(t,marker('leg'+i+'.1')+s,x)
    item(t,a.p,a.h,f?'sign':'crate')
  }
}

// Two distinct terraces and a central transfer deck, joined by powered avenues.
// All junctions are one flat collision patch each. Slots between decks are filled by grades.
export const levels=[[23,12],[-24,12],[-58,8],[-84,8],[-118,4],[-165,4]]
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
function district(t:Streets) {
  for(let i=0;i<5;i++){
    const [z,y]=levels[i],[b,u]=levels[i+1]
    if(i%2===0){
      const street=road(t,'plaza'+i,v(82,y,z),v(82,u,b),210)
      guard(t,street,-1);guard(t,street,1)
    }else{
      for(let k=0;k<3;k++){
        const x=k*82, street=road(t,'avenue'+k+'.'+i,v(x,y,z),v(x,u,b),k===1?21:46)
        guard(t,street,-1);guard(t,street,1)
      }
    }
  }
  // Low outer sea walls; high infill keeps service courtyards physically closed.
  t.solids.push(box('north','wall',v(82,4.56,-165),v(210,1.3,.5)),box('south','wall',v(82,12.56,23),v(210,1.3,.5)))
  for(const x of [47.25,116.75])for(const z of [-41,-101]){
    t.solids.push(box('block/'+x+'/'+z,'wall',v(x,height(z)+3,z),v(48.5,12,34)))
  }
  for(const [i,{p,h}] of shelters.entries()){
    t.solids.push(box('shelter/'+i,'wall',point(p,h,0,0,.65),v(3.45,1.3,6.75),h))
  }
  let lip=onRoad(-7.25,-32)
  for(const [i,slope] of [-.055,.045,.15,.25].entries()){
    const next=point(lip,0,0,6,slope*6)
    road(t,'leap-kiln.'+i,lip,next,7)
    lip=next
  }
  const crest=v(-7.25,10,-85)
  road(t,'leap-approach',onRoad(-7.25,-72),crest,8)
  road(t,'leap-receiver',crest,onRoad(-7.25,-103),8,0,.005)
  road(t,'leap-spillway',onRoad(82,-86),v(82,height(-86)+2.4,-100),8)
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
    -3.26+1.92*change(d,992,1072)-1.92*change(d,1130,1190)+3.51*(change(d,765,806)-change(d,886,937))
  const offset=(d:number)=>{
    const base=at(t,d)
    // Tangent smoothing avoids lateral snaps at arc chord boundaries.
    const yaw=direction(at(t,d-5).p,at(t,d+5).p)
    return point(base.p,yaw,lane(d))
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
