import type {StreetProp} from '../chaos/layout'
import type {V} from '../contracts'
import {stage,type EndlessStage} from '../world/endless'

type Gate='fence'|'hedge'|'shutter'
type Previous={index:number;x:number;id?:string}

/** A broken shortcut stays open for this district. Anchor each panel to the
 * road's own authored transverse section, including mirrored neighborhoods. */
export function gates(leg:EndlessStage,prev?:Previous):StreetProp[]{
 const rows:StreetProp[]=[]
 function span(id:string,kind:Gate,at:V,count:number,yaw=0,dz=0){
  for(let n=0;n<count;n++){
   const d=1.4*(n-(count-1)/2)
   rows.push({id:id+'/screen/'+n,kind,x:at.x+d*Math.cos(yaw),y:at.y,z:at.z-d*Math.sin(yaw),yaw,r:.72,dz})
  }
 }
 for(const f of leg.features??[]){
  if(f.kind!=='roof'&&f.kind!=='cut')continue
  const at=f.guide.find(p=>Math.abs(leg.pickup.z-p.z-(f.kind==='roof'?204:342))<.01)
  if(!at)continue
  const index=f.guide.indexOf(at),a=f.guide[index-1],b=f.guide[index+1]
  const slope=a&&b?(b.y-a.y)/(b.z-a.z):0
  if(f.kind==='roof'){
   // The 9.8 m grille spans the two clear lanes between parking bays.
   // Match the transverse frame from its two columns. A roof may be
   // hidden by the chase camera, but its bay tangent remains authoritative.
   const supports=(f.solids??[]).filter(p=>p.id.includes('/post/'))
   let yaw=a&&b?-Math.atan2(b.x-a.x,a.z-b.z):0
   for(let j=1;j<supports.length;j+=2){
    const left=supports[j-1].p,right=supports[j].p
    if(Math.abs((left.z+right.z)/2-at.z)<.05){
     yaw=Math.atan2(left.z-right.z,right.x-left.x)
     break
    }
   }
   span(f.id,'shutter',at,7,yaw,slope)
  }else span(f.id,'hedge',at,11,0,slope)
 }
 // Alighting advances the simulation before the empty alley drive. Use
 // the prior origin provided by that transition, never infer a new seed.
 if(prev&&prev.index===leg.index-1&&leg.theme==='city'){
  const from=stage(prev.index,prev.x,leg.theme)
  for(const route of from.routes){
   if(prev.id!==undefined&&route.id!==prev.id)continue
   if(Math.abs(route.nextPickup.x-leg.pickup.x)>.05)continue
   const j=route.shortcut?.findIndex(p=>Math.abs(from.pickup.z-p.z-828)<.01)??-1
   if(!route.shortcut||j<0)continue
   const p=route.shortcut[j]
   if(Math.abs(p.x-route.connector[j].x)<18)continue
   span('endless/'+from.index+'/alley/'+route.id,'fence',p,5,0,(route.shortcut[j-1].y-route.shortcut[j+1].y)/12)
  }
 }
 return rows
}
