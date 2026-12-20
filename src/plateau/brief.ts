import type {V,RouteOption} from '../contracts'
import type {EndlessStage} from '../world/endless'
import type {PlateauRoad} from './geometry'

const dist=(a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z)
export type Brief={bends:number;pins:number;grade:number;cars:number;cut:number;jump:boolean;hazard:string}
/** Find sustained reversals along the entire route, including uphill-facing
 * streets. A difference of compass headings alone fails at due south. */
export function survey(path:V[]){
 let winding=0,pins=0,bends=0,grade=0,road=0
 let heading:number|undefined
 const km=[0]
 function count(){
  if(Math.abs(winding)>2.36)pins++
  else if(Math.abs(winding)>.56)bends++
  winding=0
 }
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],ds=dist(a,b)
  road+=ds;km.push(road)
  if(ds<.1)continue
  const h=Math.atan2(b.x-a.x,a.z-b.z)
  if(heading!==undefined){
   const d=Math.atan2(Math.sin(h-heading),Math.cos(h-heading))
   if(d*winding<0&&Math.abs(d)>.002)count()
   winding+=d
  }
  heading=h
  let j=i-1
  while(j&&road-km[j]<24)j--
  if(road-km[j]>20)grade=Math.max(grade,(path[j].y-b.y)/(road-km[j]))
 }
 count()
 return {bends,pins,grade:Math.round(100*grade)}
}
function nearest(path:V[],pt:V){
 let j=0,near=Infinity
 path.forEach((p,i)=>{const d=dist(p,pt);if(d<near){near=d;j=i}})
 return j
}
function length(path:V[]){
 let sum=0
 for(let i=1;i<path.length;i++)sum+=dist(path[i],path[i-1])
 return sum
}
export function brief(leg:EndlessStage,r:RouteOption):Brief{
 const {pins,bends,grade}=survey(r.via)
 const first=leg.seed===42&&!leg.index
 const n=((leg.seed??0)*19+leg.index*1559+r.distance*31)>>>0
 const cars=r.risk==='fast'?(first?5:3+n%4):r.risk==='safe'?(first?2:n%4):(first?1:n%3)
 let cut=0,jump=false
 for(const f of leg.features as PlateauRoad[]){
  if(f.type!=='cut'||f.from!==r.risk)continue
  const a=nearest(r.via,f.guide[0]),b=nearest(r.via,f.guide.at(-1)!)
  if(b>a)cut=Math.max(cut,Math.round(length(r.via.slice(a,b+1))-length(f.guide)))
  if(f.launch&&f.landing)jump=true
 }
 const turn=pins?pins+' hairpin'+(pins===1?'':'s'):bends>=4?'Chicanes':grade>=25?'Steep drop':'Sweeps'
 const hazard=jump?'Jump cut':pins?turn:r.risk==='fast'&&cars>=5?'Heavy traffic':turn
 return {bends,pins,grade,cars,cut,jump,hazard}
}
export function prepareBrief(leg:EndlessStage){
 for(const r of leg.routes){
  const b=r.brief=brief(leg,r)
  if(leg.seed===42&&!leg.index)continue
  // Reward technical execution and traffic exposure. The short line
  // counts as potential, so no route has a guaranteed clock advantage.
  const length=Math.max(0,r.distance-750)
  r.multiplier=Math.round((1.02+Math.min(.33,length/1200)+Math.min(.42,b.pins*.12+b.bends*.023)+
    b.cars*.056+Math.min(.12,b.grade*.003)+(b.jump?.12:b.cut>20?.08:0))*100)/100
 }
 return leg
}
