import {stage} from '../world/endless'
import type {PlateauRoad,Section} from './geometry'
import {trafficFamilies} from '../traffic/catalog'
import type {DistrictTheme} from '../contracts'
import {actor,schedule} from '../flow/path'

/** Through traffic stays on its own surveyed carriageway. Never follow
 * world Z on a switchback or cross the common pedestrian loading area. */
export function plateauTraffic(index:number,seed:number,x:number,theme:DistrictTheme){
 const leg=stage(index,x,theme,seed)
 const cars:ReturnType<typeof actor>[]=[]
 const salt=(Math.imul(index+17,337)^seed)>>>0
 for(const way of (leg.features??[]) as PlateauRoad[]){
  if(way.type!=='main'||way.sections.length<32)continue
  if(way.branch==='safe'&&way.id.split('/').at(-1)!=='blue')continue
  const busy=way.branch==='fast'
  const count=leg.routes.find(r=>r.risk===way.branch)?.brief?.cars??1
  for(let i=0;i<count;i++){
   const reverse=i%2===0
   const sections=reverse?way.sections.slice().reverse():way.sections
   const start=Math.floor(sections.length*(.03+.083*Math.floor(i/2))),stop=sections.length-1-Math.floor(sections.length*.04)-Math.floor(i/2)*5
   const path=sections.slice(start,stop).map(({p,right,drive}:Section,j)=>{
    const side=reverse?-1:1
    const pull=Math.max(0,Math.min(1,(j-(stop-start-15))/12))
    const offset=side*(Math.min(3.4,drive*.28)*(1-pull)+pull*(drive*.5+.1))
    return {p:{x:p.x+offset*right.x,y:p.y+offset*right.y,z:p.z+offset*right.z},bank:side*Math.atan(right.y),room:.48}
   })
   const k=cars.length,family=trafficFamilies[(salt+k*3)%trafficFamilies.length]
   const speed=(busy?17.5:12)+(salt%7)*.31-i*.85
   cars.push(actor('traffic/'+index+'/'+k,family,schedule(path,speed),0))
  }
 }
 return cars
}
