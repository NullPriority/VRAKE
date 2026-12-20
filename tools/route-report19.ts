import {stage} from '../src/world/endless'
import {roads} from '../src/plateau/streets'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import type {V} from '../src/contracts'

const out=process.argv[2]??'scratch/r19/map'
const take=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):null
mkdirSync(out,{recursive:true})
let x=0
const summary=[]
const color={safe:'#4cc5ff',fast:'#ff6656',stunt:'#ffc655',shared:'#94a5a9'}
const paths:string[]=[]
const label=(x:number,y:number,s:string,size=18,fill='#e9efea')=>paths.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'">'+s+'</text>')
label(42,51,'VRAKE   /   TIDEBREAK CITY     +     SEED 42',21,'#ff9554')
label(42,90,'Two fares downhill',32)
for(let i=0;i<2;i++){
 const s=stage(i,x,'city',42),network=roads(s),left=42+i*585
 const cuts=network.filter(r=>r.type==='cut')
 const cx=left+277
 const pos=(p:V)=>[cx+(p.x-x)*1.10,204+(s.pickup.z-p.z)*.88]
 function route(v:V[],c:string,width:number,dash=''){
  const pts=v.map(p=>pos(p).map(x=>x.toFixed(1)).join(',')).join(' ')
  paths.push('<polyline fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="'+c+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'" points="'+pts+'"/>')
 }
 label(left,135,'0'+(i+1)+'    '+s.title.toUpperCase(),20)
 for(const [j,kind] of (['safe','fast','stunt'] as const).entries()){
  const r=s.routes.find(r=>r.risk===kind)!
  label(left+j*182,164,r.name+'  '+r.distance+'m',13,color[kind])
 }
 for(const road of network.filter(r=>r.type!=='cut'&&r.type!=='out')){
  route(road.guide,'#253f4a',road.width)
  route(road.guide,color[road.branch],road.type==='cross'?2.5:5)
 }
 for(const road of cuts)route(road.guide,color[road.branch],3,'4 6')
 for(const [j,c] of cuts.entries()){
  const [a,b]=pos(c.launch??c.guide[Math.floor(c.guide.length*.45)])
  paths.push('<circle cx="'+a+'" cy="'+b+'" r="12" fill="#0e2832" stroke="'+color[c.branch]+'"/>')
  label(a-4,b+5,''+(j+1),14)
  label(left,900+j*25,(j+1)+'   '+c.name+(c.launch?'   /   aerial':'   /   street'),16,color[c.branch])
 }
 for(const p of [s.pickup,s.drop]){
  const [a,b]=pos(p)
  paths.push('<circle cx="'+a+'" cy="'+b+'" r="8" fill="#fff2db"/>')
 }
 if(take){
  const points=take.trace.filter((r:any[])=>r[1]===i&&r[3]).map((r:any[])=>({x:r[5],y:r[6],z:r[7]}))
  route(points,'#fff6dd',2.1)
 }
 summary.push({i,start:s.pickup,drop:s.drop,routes:s.routes.map(r=>({name:r.name,color:r.risk,distance:r.distance,multiplier:r.multiplier})),cuts:cuts.map(c=>({name:c.name,branch:c.branch,launch:c.launch,landing:c.landing,width:c.width})),medians:network.filter(r=>r.sections.some(q=>q.median)).map(r=>r.id)})
 x=s.routes[0].nextPickup.x
}
label(42,1001,'Solid lines show main streets. Dotted lines show cuts.'+(take?' The ivory trace follows the recorded taxi.':''),16,'#a7b9c2')
writeFileSync(out+'/roads.json',JSON.stringify(summary,null,2))
writeFileSync(out+'/roads.svg','<svg xmlns="http://www.w3.org/2000/svg" width="1230" height="1034" style="font-family:Arial;font-weight:bold"><rect width="100%" height="100%" fill="#0c202a"/>'+paths.join('')+'</svg>')
