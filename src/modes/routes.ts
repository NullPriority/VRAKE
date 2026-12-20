import type {Car,RouteOption,V} from '../contracts'
import {bays,stops,streetHeight,v,distance,direction} from '../world/streets'
import {forward} from './style'

type Risk=RouteOption['risk']
type Path=[risk:Risk,name:string,seconds:number,intermediate:[number,number][]]

// Distinct corridors are suggestions. There are no fare checkpoints, scripted
// vehicle motion, route locks or points for following a particular suggestion.
const paths:Path[][]=[
  [
    ['safe','Port Avenue',13,[[7,-8],[17,-20],[17,-55],[17,-85],[16,-104],[9,-116]]],
    ['fast','Valve Alley',10,[[0,-20],[0,-50],[0,-84],[0,-108]]],
    ['stunt','Kiln Jump',9,[[-6,-13],[-7.25,-31],[-7.25,-56],[-7.25,-84],[-7.25,-105],[-5,-115]]]
  ],[
    ['safe','Old Tram Road',14,[[32,-136],[41,-126],[113,-126],[129,-130],[137,-138]]],
    ['fast','Freight Cut',10,[[42,-147],[70,-145],[96,-145],[114,-147]]],
    ['stunt','Quay Flight',11,[[35,-153],[47,-157],[70,-157],[105,-157],[126,-154]]]
  ],[
    ['safe','East Promenade',23,[[169,-94],[168,-56],[168,-21],[162,-3],[151,5],[88,5],[48,5]]],
    ['fast','Canal Cut',22,[[155,-113],[147,-98],[146,-82],[135,-75],[102,-73],[89,-68],[86,-55],[86,-22],[75,-5],[57,3]]],
    ['stunt','Cinema Rise',21,[[177,-105],[177,-82],[177,-54],[173,-18],[161,-1],[131,4],[88,5],[50,5]]]
  ],[
    ['safe','Ferry Loop',28,[[156,4],[166,-5],[169,-19],[169,-111],[161,-138],[149,-145],[37,-145],[15,-143],[5,-137]]],
    ['fast','Market Lane',20,[[112,5],[62,5],[25,3],[9,-4],[1,-16],[0,-58],[0,-108]]],
    ['stunt','Spillway',25,[[118,5],[95,4],[83,-7],[82,-35],[82,-86],[82,-100],[82,-131],[77,-140],[65,-146],[17,-146],[6,-141]]]
  ]
]
export function options(from:number,to:number,id:string):RouteOption[]{
  return paths[from].map(([risk,name,seconds,mid])=>{
    const via=[bays[from],...mid.map(([x,z])=>v(x,streetHeight(x,z),z)),stops[to]]
    const length=via.slice(1).reduce((sum,p,i)=>sum+Math.hypot(distance(p,via[i]),p.y-via[i].y),0)
    return {id:id+'/'+risk,name,risk,via,seconds,distance:Math.round(length)}
  })
}

function project(option:RouteOption,p:V){
  let nearest=Infinity,index=1
  const path=option.via
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    const dx=b.x-a.x,dz=b.z-a.z
    const f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)))
    const d=(p.x-a.x-f*dx)**2+(p.z-a.z-f*dz)**2
    if(d<nearest){nearest=d;index=i}
  }
  return {option,index,offset:Math.sqrt(nearest)}
}
const normalize=(h:number)=>Math.atan2(Math.sin(h),Math.cos(h))
const cue=(from:V,p:V,heading:number)=>normalize(direction(from,p)-heading)
const zero=v(0,0,0)

/** Keep the player's inferred corridor through common ends. Switch at a
 * real divergence, with 1.65 m hysteresis so neighboring lane markings don't
 * alternate as the suspension settles or a slide crosses the dotted line. */
export class Guidance {
  readonly routes:RouteOption[]
  choice:string
  hint='Choose a road'
  guide:V
  constructor(from:number,to:number,id:string){
    this.routes=options(from,to,id)
    const first=this.routes.find(r=>r.risk==='fast')!
    this.choice=first.id
    this.guide=first.via[1]
  }
  read(c:Car,rejoin:(p:V,q:V)=>V) {
    const p=c.p
    const projections=this.routes.map(r=>project(r,p))
    const old=projections.find(f=>f.option.id===this.choice)!
    let selected=old
    for(const candidate of projections){
      if(candidate.offset+1.65<old.offset&&candidate.offset<selected.offset)selected=candidate
    }
    this.choice=selected.option.id
    const path=selected.option.via,end=path.at(-1)!
    let i=selected.index
    const radius=Math.max(8,Math.min(16,.65*c.speed))
    while(i<path.length-1&&distance(p,path[i])<radius)i++
    this.guide=path[i]
    if(distance(p,end)<16){
      this.guide=end
      this.hint='Brake and hold inside the bay'
      return
    }
    if(selected.offset>16){
      this.guide=rejoin(p,end)
      this.hint='Rejoin the route or take a shortcut'
      return
    }
    const heading=direction(zero,forward(c.q))
    const turn=cue(p,this.guide,heading)
    if(Math.abs(turn)>2.26)this.hint='Turn around when clear'
    else if(Math.abs(turn)>.46)this.hint=turn>0?'Turn right':'Turn left'
    else if(selected.option.risk==='stunt'&&path.slice(i).some(q=>q.y>streetHeight(q.x+5,q.z)+.6||q.y>streetHeight(q.x,q.z+5)+1.2))
      this.hint='Line up with the launch arrows'
    else if(i===path.length-1)this.hint='Follow the drop-off marker'
    else{
      const change=normalize(direction(path[i],path[i+1])-direction(path[i-1],path[i]))
      this.hint=Math.abs(change)>.49?(change>0?'Right at the next turn':'Left at the next turn'):'Continue straight'
    }
  }
}
