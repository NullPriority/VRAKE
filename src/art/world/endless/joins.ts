import type {V} from '../../../contracts'
import {streetPoint,type EndlessPiece,type EndlessStage} from '../../../world/endless'
import {lerp} from '../ribbon'

const limit=(d:number,max:number)=>max*Math.tanh(d/max)

// Each cross-cut has one slope shared by the two spans meeting there.
// Sampling the actual edge positions accounts for both changing width
// and bank. The driving mesh itself retains its original four triangles.
type Slope={dx:number,dy:number,dw:number,db:number}
function between(a:EndlessPiece,b:EndlessPiece):Slope{
 const d=a.a.z-b.b.z
 return {dx:(b.b.x-a.a.x)/d,dy:(b.b.y-a.a.y)/d,
  dw:(b.widthB-a.widthA)/d,db:(Math.tan(b.bankB)-Math.tan(a.bankA))/d}
}
export function joins(stage:EndlessStage){
 const runs=new Map<string,EndlessPiece[]>()
 for(const m of stage.pieces){
  const role=m.branch+(m.crossing?'/cross/'+m.crossing:m.plaza?'/plaza/'+m.plaza:m.shortcut?'/grass':m.kind==='launch'?'/ramp':'')
  if(!runs.has(role))runs.set(role,[])
  runs.get(role)!.push(m)
 }
 const out=new Map<EndlessPiece,ReturnType<typeof profile>>()
 for(const pieces of runs.values())for(const [i,m] of pieces.entries()){
  const a=pieces[i-1],b=pieces[i+1]
  const start=a?.endStation===m.station?a:m
  const end=b?.station===m.endStation?b:m
  out.set(m,profile(m,between(start,m),between(m,end)))
 }
 return out
}

function profile(m:EndlessPiece,a:Slope,b:Slope){
 const len=m.endStation-m.station
 const slopeA=Math.tan(m.bankA),slopeB=Math.tan(m.bankB)
 const riseA=slopeA*a.dw+m.widthA*a.db
 const riseB=slopeB*b.dw+m.widthB*b.db
 const normal=(u:number,f:number,buffer:number[])=>{
  const r=u-.5,slope=lerp(slopeA,slopeB,f)
  const dx=lerp(a.dx+r*a.dw,b.dx+r*b.dw,f)
  const dy=lerp(a.dy+r*riseA,b.dy+r*riseB,f)
  const nz=dy-dx*slope,mag=Math.hypot(slope,1,nz)
  buffer.push(-slope/mag,1/mag,nz/mag)
 }
 // Hermite residual relative to the chord. Cosmetic trim remains within
 // half the guard's width. Project stripes back onto the physical surface.
 const bend=(u:number,f:number)=>{
  const r=u-.5,dx=m.b.x-m.a.x+r*(m.widthB-m.widthA)
  return limit(f*(1-f)*((1-f)*(len*(a.dx+a.dw*r)-dx)-f*(len*(b.dx+b.dw*r)-dx)),.095)
 }
 function trim(u:number,f:number,offset:number,lift:number):V{
  const w=lerp(m.widthA,m.widthB,f)
  const x=(u-.5)*w+bend(u,f)+offset
  return streetPoint(m,f,x,lift)
 }
 function edge(side:number){
  const r=.5*side,u=.5+r
  const p=streetPoint(m,0,r*m.widthA),q=streetPoint(m,1,r*m.widthB)
  const dy=q.y-p.y,da=len*(a.dy+r*riseA)-dy,db=len*(b.dy+r*riseB)-dy
  const deviation=Math.max(Math.abs(da),Math.abs(db),Math.abs(bend(u,.5))*8)
  const steps=deviation<.057?1:deviation<.26?2:4
  const points=(f:number)=>{
   const dx=lerp(a.dx+r*a.dw,b.dx+r*b.dw,f)
   const x=lerp(p.x,q.x,f)+bend(u,f)
   const y=lerp(p.y,q.y,f)+limit(f*(1-f)*((1-f)*da-f*db),.091)
   const z=lerp(p.z,q.z,f),width=Math.hypot(1,dx)
   return (offset:number,h:number)=>({x:x+width*offset,y:y+h,z})
  }
  return {points,steps}
 }
 return {normal,trim,edge}
}
export type Profile=ReturnType<typeof profile>
