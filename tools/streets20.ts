/** Measure the inside line against a parallel line with the same start
 * and exit offsets. Report geometric distance, never inferred lap time. */
import {stage} from '../src/world/endless'
import {roads} from '../src/plateau/streets'
import {offset} from '../src/plateau/geo/ribbon'
import {writeFileSync,mkdirSync} from 'node:fs'
import type {V} from '../src/contracts'
const out=process.argv[2]??'scratch/r20/measure'
mkdirSync(out,{recursive:true})
const metres=(a:V,b:V)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const length=(a:V[])=>a.slice(1).reduce((s,p,i)=>s+metres(a[i],p),0)
const arcs:any[]=[]
const terrain=stage(0,0,'city',42)
for(const f of roads(terrain)){
 const a=f.sections
 for(let i=1;i<a.length-1;i++){
  if(!a[i].apex)continue
  const side=Math.sign(a[i].apex!)
  let j=i
  while(j<a.length-1&&(a[j].apex??0)*side>0)j++
  const rows=a.slice(i-1,j+1)
  i=j-1
  if(rows.length<7||rows.some(q=>!q.leftWall||!q.rightWall||q.median||q.width>24))continue
  const base=rows.map(q=>offset(q,side*(q.curb!-1.55)))
  const cut=rows.map(q=>offset(q,side*(q.curb!-1.55)+(q.apex??0)*.91))
  const saved=length(base)-length(cut)
  if(saved<.3)continue
  arcs.push({road:f.name,branch:f.branch,s:Math.round(rows[0].s),end:Math.round(rows.at(-1)!.s),
   corridor:rows.map(q=>q.curb!*2),base,cut,original:length(base),alternate:length(cut),saved,
   edges:[-1,1].map(k=>rows.map(q=>offset(q,k*q.curb!))),
   outside:rows.map(q=>offset(q,side*q.curb!+(q.apex??0)))})
 }
}
arcs.sort((a,b)=>b.saved-a.saved)
const fmt=(n:number)=>n.toFixed(1)
const title=(x:number,y:number,label:string,size:number,fill='#faead0')=>'<text font-size="'+size+'" fill="'+fill+'" x="'+x+'" y="'+y+'">'+label+'</text>'
const svg=[title(45,58,'TIDEBREAK   /   CITY 42      +      INSIDE LINES',30)]
const used=new Set()
let col=0
for(const a of arcs){
 if(used.has(a.branch)||a.branch==='shared')continue
 used.add(a.branch)
 const x=46+col*431
 const pts:V[]=[...a.edges.flat(),...a.outside]
 const X=pts.map(p=>p.x),Y=pts.map(p=>p.z)
 const w=Math.max(...X)-Math.min(...X),h=Math.max(...Y)-Math.min(...Y)
 const scale=Math.min(370/w,325/h)
 const xy=(p:V)=>[x+190+(p.x-Math.min(...X)-w/2)*scale,333+(Math.max(...Y)-p.z-h/2)*scale]
 const path=(ps:V[],color:string,weight:number,fill='none')=>svg.push('<polyline points="'+ps.map(p=>xy(p).map(fmt).join(',')).join(' ')+'" fill="'+fill+'" stroke="'+color+'" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round"/>')
 svg.push(title(x,116,a.road,25),title(x,143,'Street station '+a.s+'–'+a.end+' m',15,'#92bcbc'))
 const e=a.edges[a.branch&&a.edges[0].some((p:V,i:number)=>metres(p,a.outside[i])<.1)?0:1]
 path([...e,...a.outside.slice().reverse(),e[0]],'#f6c96c',2,'#9b693a')
 path([...a.edges[0],...a.edges[1].slice().reverse(),a.edges[0][0]],'#6c8689',2,'#2f454b')
 path(a.base,'#95b7b8',3);path(a.cut,'#ff904a',4)
 svg.push(title(x,551,'Regular    '+fmt(a.original)+' m',19,'#95b7b8'),title(x,581,'Inside       '+fmt(a.alternate)+' m',19,'#ff904a'),title(x,623,fmt(a.saved)+' m shorter',26))
 col++
}
svg.push(title(45,682,'Matched entry and exit. Distances follow the bank and slope. Actual speed depends on control and traffic.',18,'#afd2cd'))
writeFileSync(out+'/apex.svg','<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="722" style="font-family:Arial;font-weight:bold"><rect width="100%" height="100%" fill="#0b232c"/>'+svg.join('')+'</svg>')
writeFileSync(out+'/apex.json',JSON.stringify(arcs,null,1))
console.log(arcs.map(a=>[a.road,a.s,fmt(a.saved)]).slice(0,12))
