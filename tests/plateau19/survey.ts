/** Top-down proof drawn directly from two successive generated districts. */
import {stage} from '../../src/world/endless'
import {roads} from '../../src/plateau/streets'
import {writeFileSync,mkdirSync} from 'node:fs'
import type {V} from '../../src/contracts'
const out=process.argv[2]||'docs/work/evidence/city19'
mkdirSync(out,{recursive:true})
let x=0
const palettes={stunt:'#ffbd45',fast:'#ff6959',safe:'#49c0fa',shared:'#829ea1'}
let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1320 1120" width="1320" height="1120"><rect width="1320" height="1120" fill="#102531"/><g font-family="Arial" fill="#fff0d8">'
svg+='<text x="30" y="47" font-size="28" font-weight="bold">VRAKE  /  Seed 42</text><text x="30" y="81" font-size="18">Surveyed ribbons • dashed alleys • white delivery zones • vermilion work sites</text>'
const summary=[]
for(let id=0;id<2;id++){
 const s=stage(id,x,'city',42)
 const fs=roads(s),to=(p:V)=>[p.x-x+335,862+p.z-s.pickup.z],p=(q:V)=>to(q).join(',')
 svg+='<g transform="translate('+id*647+' 0)"><rect x="20" y="101" width="625" height="990" rx="12" fill="#183544"/>'
 svg+='<text x="42" y="136" font-size="21" font-weight="bold">'+(id+1)+'  /  '+s.title+'</text>'
 for(const f of fs.filter(f=>f.type!=='out')){
  const d='M'+f.guide.map(p).join(' L'),color=palettes[f.branch]
  svg+='<path d="'+d+'" fill="none" stroke="#304e57" stroke-width="'+f.width+'"/>'
  svg+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+(f.type==='main'?7:4)+'" '+(f.type==='cut'?'stroke-dasharray="6 4"':'')+'/>'
 }
 for(const f of fs){
  const site=f.sections.find(q=>q.median)
  if(site)svg+='<circle cx="'+to(site.p)[0]+'" cy="'+to(site.p)[1]+'" r="6" fill="#ff661d" stroke="white" stroke-width="2"/>'
  if(f.landing)svg+='<rect x="'+(to(f.landing)[0]-6)+'" y="'+(to(f.landing)[1]-6)+'" width="12" height="12" stroke="#85ffe9" stroke-width="3" fill="none"/>'
 }
 for(const q of [s.pickup,s.drop])svg+='<circle cx="'+to(q)[0]+'" cy="'+to(q)[1]+'" r="10" fill="#fff"/>'
 const routes=s.routes.map((r,j)=>{
  const b=r.brief!
  const label=r.name+' • '+r.distance+' m  /  '+b.pins+' hairpins  /  '+b.cars+' cars  /  '+b.cut+' m cut'
  svg+='<text x="43" y="'+(975+35*j)+'" font-size="19" fill="'+palettes[r.risk]+'">'+label+'</text>'
  return {route:r.risk,street:r.name,metres:r.distance,...b}
 })
 summary.push({id,x,routes,approaches:fs.filter(f=>f.type==='cut').map(f=>({name:f.name,first:f.guide[0],last:f.guide.at(-1),landing:f.landing}))})
 x=s.routes[0].nextPickup.x
 svg+='</g>'
}
writeFileSync(out+'/survey.svg',svg+'</g></svg>')
writeFileSync(out+'/survey.json',JSON.stringify(summary,null,2)+'\n')
