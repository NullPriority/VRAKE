import type {EndlessStage} from '../world/endless'
import type {Snapshot,V} from '../contracts'
import {roads} from './streets'
const ink='#061925',paper='#fff5d7',mint='#82ffe0'
const colors={safe:'#47b1ff',fast:'#ff5559',stunt:'#ffcc35'}

/** Fit this leg's entire geometry, including returns behind the rider.
 * Each route has a single continuous stroke and a lighter dotted bypass. */
export function decisionChart(ctx:CanvasRenderingContext2D,s:Snapshot,leg:EndlessStage,face:number){
 const all=roads(leg).filter(f=>f.type!=='out')
 const xs=all.flatMap(f=>f.guide.map(p=>p.x))
 const left=Math.min(...xs),span=Math.max(1,Math.max(...xs)-left)
 const X=(p:V)=>19+(p.x-left)/span*202,Y=(p:V)=>166-(leg.pickup.z-p.z)*.199
 ctx.setTransform(3,0,0,3,0,0)
 ctx.save()
 ctx.fillStyle='#092332';ctx.fillRect(0,0,240,188)
 ctx.lineCap='round';ctx.lineJoin='round'
 ctx.strokeStyle='#83b3c326';ctx.lineWidth=.65
 for(let z=0;z<188;z+=16){ctx.beginPath();ctx.moveTo(0,z);ctx.lineTo(240,z);ctx.stroke()}
 for(let x=0;x<240;x+=16){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,188);ctx.stroke()}
 function line(path:V[],color:string,width:number){
  ctx.beginPath()
  for(const p of path)ctx.lineTo(X(p),Y(p))
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 for(const f of all.filter(f=>f.type==='cross'))line(f.guide,'#7394a1',2)
 const ordered=[...leg.routes].sort((a,b)=>Number(a.id===s.hud.choice)-Number(b.id===s.hud.choice))
 for(const r of ordered){
  const active=r.id===s.hud.choice
  const wide=active?5.6:3.2
  line(r.via,ink,wide+3)
  line(r.via,colors[r.risk],wide)
 }
 for(const f of all.filter(f=>f.type==='cut')){
  const r=leg.routes.find(r=>r.risk===f.from)!
  const attach=(p:V)=>r.via.reduce((a,b)=>(a.x-p.x)**2+(a.z-p.z)**2<(b.x-p.x)**2+(b.z-p.z)**2?a:b)
  const via=[attach(f.guide[0]),...f.guide,attach(f.guide.at(-1)!)]
  line(via,ink,3.8)
  ctx.setLineDash([2,4]);line(via,'#a3ccc2',1.65);ctx.setLineDash([])
  if(f.launch){
   const x=X(f.launch),y=Y(f.launch)
   ctx.beginPath();ctx.moveTo(x-5,y+2);ctx.lineTo(x,y-3);ctx.lineTo(x+5,y+2)
   ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.stroke()
   ctx.strokeStyle=mint;ctx.lineWidth=2.6;ctx.stroke()
  }
 }
 const dot=(p:V,r:number,color:string)=>{
  ctx.beginPath();ctx.arc(X(p),Y(p),r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
  ctx.strokeStyle=ink;ctx.lineWidth=1.2;ctx.stroke()
 }
 for(const t of s.traffic)dot(t.p,2.4,paper)
 dot(leg.drop,6,paper);dot(leg.drop,2,'#9d55fa')
 ctx.textAlign='center';ctx.font='bold 10px Barlow, sans-serif'
 ctx.fillStyle=mint;ctx.fillText('··· ALLEY',31,16)
 ctx.fillStyle=paper;ctx.fillText('DROP',X(leg.drop),11)
 ctx.translate(X(s.car.p),Y(s.car.p));ctx.rotate(face)
 ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(6,7);ctx.lineTo(0,4);ctx.lineTo(-6,7);ctx.closePath()
 ctx.fillStyle='#ff7d28';ctx.strokeStyle=paper;ctx.lineWidth=1.6;ctx.fill();ctx.stroke()
 ctx.restore()
 return 'Fork · '+Math.max(0,Math.ceil((90-leg.pickup.z+s.car.p.z)/.9144))+' yd'
}
