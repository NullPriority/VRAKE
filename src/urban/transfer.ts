import type {V,Solid} from '../contracts'
import {streetPoint,type EndlessStage} from '../world/endless'
import type {Feature,Deck} from './types'

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function between(a:V,b:V,t:number):V{
 return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)}
}

/** A hillside boulevard folds off the inside apron of the upper road.
 * The existing lower cross street is a broad receiver, with Red traveling
 * underneath the free flight. No deck or invisible velocity change in the gap. */
export function transfer(s:EndlessStage):Feature[]{
 const receiving=s.crossings.find(c=>c.branch==='stunt')
 if(!receiving)return []
 const dir=receiving.side
 const at=(station:number)=>s.pieces.find(m=>m.branch==='safe'&&m.plaza===dir&&m.station===station)!
 const edge=(station:number)=>{
  const m=at(station)
  return streetPoint(m,0,dir*m.widthA/2)
 }
 const start=edge(372),red=s.pieces.find(m=>m.branch==='fast'&&!m.plaza&&!m.crossing&&m.station===414)!
 const launch={x:red.a.x-dir*22.78,y:red.a.y+11.5,z:s.pickup.z-413}
 const dx=launch.x-start.x,dz=launch.z-start.z,span=Math.hypot(dx,dz)
 const landingX=launch.x+dir*54
 const landingStation=413-54*dz/Math.abs(dx)
 const landingCut=receiving.pieces.find(m=>m.station<=landingStation&&m.endStation>=landingStation)??receiving.pieces.at(-1)!
 const t=(landingStation-landingCut.station)/6
 const landing=streetPoint(landingCut,t,landingX-mix(landingCut.a.x,landingCut.b.x,t))
 const raw:V[]=[],paint:V[]=[],cornice:V[]=[],catchment:V[]=[]
 const solids:Solid[]=[],boxes:NonNullable<Feature['boxes']>=[]
 const clear:NonNullable<Feature['clear']>=[]
 const steps=32
 function rail(station:number){
  const a=edge(station)
  clear.push({p:a,r:5})
  const offset=(station-372)/18*11
  const b={x:launch.x+offset*dir*dz/span,y:launch.y,z:launch.z-offset*dir*dx/span}
  const run=Math.hypot(b.x-a.x,b.z-a.z)
  const row:V[]=[]
  for(let i=0;i<=steps;i++){
   const u=i/steps,p=between(a,b,u)
   const ease=u*u*(3-2*u)
   p.y=mix(a.y,b.y,ease)+u*(1-u)*run*(.046*(1-u)-.065*u)
   row.push(p)
  }
  return row
 }
 const high=rail(354)
 const rails=[high]
 let prior=high
 let mid=prior
 for(let station=360;station<=390;station+=6){
  const next=rail(station)
  rails.push(next)
  if(station===372)mid=next
  const a=dir===1?prior:next,b=dir===1?next:prior
  for(let i=0;i<steps;i++)raw.push(a[i],a[i+1],b[i+1],a[i],b[i+1],b[i])
  prior=next
 }
 for(let station=402;station<=438;station+=6){
  const m=s.pieces.find(p=>p.branch==='fast'&&!p.crossing&&!p.plaza&&p.station===station)!
  clear.push({p:streetPoint(m,0,-dir*m.widthA/2),r:9})
 }
 const guide=[...mid.filter((_,i)=>i%4===0),landing]
 // Beams run along local -Z. Their top edge follows the grade, including
 // the curved transition at the lip. The collision rail follows the same chord.
 function beam(a:V,b:V,width:number,height:number,rise:number,color:number,barrier=false){
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
  const yaw=Math.atan2(-x,-z),pitch=Math.atan2(y,Math.hypot(x,z))
  const p=between(a,b,.5),size={x:width,y:height,z:Math.hypot(x,y,z)+.035}
  p.y+=rise
  boxes.push({p,size,yaw,pitch,color})
  if(barrier){
   const u=Math.sin(yaw/2),v=Math.cos(yaw/2),r=Math.sin(pitch/2),t=Math.cos(pitch/2)
   solids.push({id:'city/'+s.index+'/transfer/guard/'+solids.length,family:'rail',kind:'wall',
    p,size,q:{x:v*r,y:u*t,z:-u*r,w:v*t}})
  }
 }
 const quad=(points:V[],a:V,b:V,c:V,d:V)=>points.push(a,b,c,a,c,d)
 const up=(p:V,y:number)=>({...p,y:p.y+y})
 for(const edge of [high,prior]){
  const inward=edge===high?rails[1]:rails[5]
  for(let i=0;i<steps;i+=4){
   const a=edge[i],b=edge[i+4]
   beam(a,b,.52,1.2,.49,0xc3b69f,true)
   beam(a,b,.57,.12,1.09,0xf4deba)
   beam(a,b,.64,.48,-.33,0x596678)
   beam(a,b,.71,.16,-.54,0x304051)
   beam(a,b,.555,.086,.23,0x817765)
   beam(a,b,.55,.086,.37,0xf6e7c8)
   beam(a,b,.61,.097,1.16,0x586674)
   beam(a,b,.64,.05,1.216,0x2a4150)
   for(const u of [.13,.58]){
    beam(between(a,b,u),between(a,b,u+.15),.56,.29,.8,i<24?0x147980:0xdb6d23)
   }
   for(let j=i;j<i+4;j++){
    const stripe=(n:number,u:number)=>up(between(edge[n],inward[n],u),.035)
    quad(paint,stripe(j,.188),stripe(j+1,.188),stripe(j+1,.236),stripe(j,.236))
    beam(edge[j],edge[j+1],.39,.38,-.77,0x155262)
    beam(edge[j],edge[j+1],.44,.12,-.96,0x18333b)
    if(j%2===0)beam(up(edge[j],-.43),up(edge[j+1],-.96),.47,.13,0,0x648184)
   }
   const base=between(a,b,.5)
   beam(up(base,.19),up(base,1.19),.64,.19,0,0x7e7867)
   beam(up(base,1.19),up(base,1.38),.32,.26,0,0xf7cd66)
  }
  // Fluted hillside viaduct pylons and lamp arms leave an open skyline.
  for(const i of [5,16,27,32]){
   const position=edge[i],h=i===32?3.35:5.74
   const aim=between(position,inward[i],.54)
   beam(position,up(position,1.58),.77,.74,0,0xb2a289)
   beam(up(position,1.57),up(position,1.73),.82,.83,0,0x183d48)
   beam(up(position,1.71),up(position,h),.26,.26,0,0x184554)
   beam(up(position,h-.29),up(position,h-.11),.39,.39,0,0xb89750)
   if(i!==32){
    beam(up(position,h),up(aim,h+.33),.115,.155,0,0x184554)
    beam(up(position,h-.73),up(between(position,aim,.6),h+.156),.075,.09,0,0x184554)
    beam(up(aim,h+.21),up(aim,h+.39),.43,.79,0,0x43535a)
    beam(up(aim,h+.14),up(aim,h+.218),.31,.66,0,0xffefb4)
   }else{
    beam(up(position,h-.1),up(position,h+.16),.58,.48,0,0xee6126)
    beam(up(position,h+.17),up(position,h+.265),.66,.59,0,0x18333b)
   }
  }
 }
 // Build a concrete fascia and underside, with a double colonnade
 // stopping short of the lower road. Keep pedestals off the recovery bay.
 for(let i=0;i<raw.length;i+=3)cornice.push(up(raw[i+2],-.44),up(raw[i+1],-.44),up(raw[i],-.44))
 for(let i=0;i<steps;i++){
  for(const sign of [-1,1]){
   const a=between(mid[i],rails[3+sign][i],.05),b=between(mid[i+1],rails[3+sign][i+1],.05)
   beam(a,b,.146,.012,.027,0xe3ae3a)
   if(i%2===0)beam(rails[3+sign][i],rails[3+sign][i+1],.135,.012,.026,0xf0efdc)
  }
  if(i%2===0)boxes.push({p:up(mid[i],.043),size:{x:.138,y:.054,z:.142},color:0xf0cb67})
  if(i%8===7)for(let row=0;row<6;row++){
   const a=rails[row][i],b=rails[row+1][i]
   beam(a,b,.118,.017,.015,0x29363c)
  }
 }
 quad(cornice,high[steps],prior[steps],up(prior[steps],-.44),up(high[steps],-.44))
 for(const i of [8,15,21]){
  const a=high[i],b=prior[i]
  for(let j=0;j<6;j++)beam(rails[j][i],rails[j+1][i],1.8,1.26,-1.05,0xafaa96)
  for(const t of [.18,.82]){
   const p=between(a,b,t)
   boxes.push({p:up(p,-18),size:{x:2.4,y:34,z:2.4},color:0x968f83},
    {p:up(p,-2),size:{x:3.8,y:1.2,z:3.8},color:0xc4bba7})
  }
 }
 for(const n of [1,2,3,4,5]){
  for(let i=20;i<steps;i++)beam(rails[n][i],rails[n][i+1],.48,.84,-.87,0x465f69)
 }
 beam(high[steps],prior[steps],.43,.69,-.478,0x244354)
 beam(high[steps],prior[steps],.46,.126,-.226,0xeba049)
 for(const v of [-8,-4,0,4,8]){
  const a={x:launch.x+dz/span*v,y:launch.y,z:launch.z-dx/span*v}
  beam(a,{x:a.x-dx/span*.88,z:a.z-dz/span*.88,y:a.y-.05},1.87,.014,.029,0xf5d169)
 }

 // A failed jump drops to a paved turnout continuous with Red. Open the
 // barrier and replace it on the far edge, including wall returns.
 const remove=new Set<string>()
 let prev:V|undefined
 for(let station=396;station<444;station+=6){
  const parts=s.pieces.filter(m=>m.branch==='fast'&&m.station===station&&!m.crossing)
  const side=-dir
  const lane=parts.find(m=>m.plaza===side)??parts.find(m=>!m.plaza)!
  remove.add(lane.id+(lane.plaza?'/facade':'/edge/'+side))
  if(side<0)lane.leftWall=false
  else lane.rightWall=false
  const a=streetPoint(lane,0,side*lane.widthA/2),b=streetPoint(lane,1,side*lane.widthB/2)
  const x=launch.x-dir*14
  const l:V=prev??{...a,x},r={...b,x}
  if(dir===1)quad(catchment,l,a,b,r)
  else quad(catchment,a,l,r,b)
  if(!prev)beam(l,a,.45,1.08,.5,0x8c918a,true)
  if(station===438)beam(r,b,.45,1.08,.5,0x8c918a,true)
  beam(l,r,.45,1.08,.5,0x8c918a,true)
  // Empty loading bays and a drainage grate along the retaining wall.
  // Every marking is flat and leaves the taxi's recovery line open.
  const inset=(p:V,w:number)=>({...p,x:p.x+dir*w})
  beam(inset(l,.52),inset(r,.52),.37,.02,.018,0x475359)
  beam(inset(l,1.06),inset(r,1.06),.121,.018,.023,0xe2cba0)
  for(const u of [.075,.575]){
   const p=between(l,r,u)
   beam(inset(p,1.08),inset(p,6.81),.122,.015,.03,0xebe0bd)
   beam(inset(p,6.81),inset(between(l,r,u+.17),6.81),.119,.013,.027,0xe2cba0)
  }
  for(let j=1;j<8;j++){
   const p=between(l,r,j*.042)
   beam(inset(p,.34),inset(p,.76),.097,.02,.039,0x161f29)
  }
  prev=r
 }
 s.solids=s.solids.filter(o=>!remove.has(o.id))
 const decks:Deck[]=[
  {points:raw,role:'paving'},{points:catchment,role:'paving'},
  {points:cornice,role:'wall',visualOnly:true,color:0x687280},
  {points:paint,role:'paint',visualOnly:true,color:0xffedc0}
 ]
 return [{id:'transfer',kind:'transfer',name:'Skyline Flyover',from:'safe',to:'stunt',points:660,width:22,guide,
   launch,landing,clear,decks,solids,boxes}]
}
