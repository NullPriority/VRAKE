import type {RouteOption,Solid,V} from '../contracts'
import {moduleAt,type Risk,type StreetModule,type Zone,type Connection} from './kit'

export type Branch=Risk|'shared'
/** The end cuts face downhill (-Z). Widths are measured along world X,
 * including the projection needed to give a turning vehicle room. */
export type EndlessPiece=StreetModule & {
  widthA:number; widthB:number; station:number; endStation:number
  bankA:number; bankB:number; branch:Branch; leftWall:boolean; rightWall:boolean; h:number
}
export type EndlessStage={
  index:number; pickup:V; curb:V; heading:number; drop:V; routes:RouteOption[]
  rideSeconds:number; nextSeconds:number; base:number; title:string; solids:Solid[]; pieces:EndlessPiece[]
  connections:Connection[]
}
export const spacing=336
const pi=Math.PI
const v=(x:number,y:number,z:number):V=>({x,y,z})
function ease(u:number){u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function streetPoint(m:EndlessPiece,fraction:number,offset=0,up=0):V{
  const slope=mix(Math.tan(m.bankA),Math.tan(m.bankB),fraction)
  return v(mix(m.a.x,m.b.x,fraction)+offset,mix(m.a.y,m.b.y,fraction)+slope*offset+up,mix(m.a.z,m.b.z,fraction))
}

function hash(i:number,salt:number){
  let h=Math.imul((i^(i/4294967296))^salt,0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)/4294967296
}
const quarters=['Tangerine Row','Bellfoundry','Shell Steps','Canal Exchange','Lantern Market','Pearl Wharf','Cliffside','Signal Hill']
const names={
  safe:['Coast Road','Tram Loop','Sea Wall','Viaduct'],
  fast:['Kiln Cut','Freight Alley','Gate Slalom','Tannery Cut'],
  stunt:['Dry Dock Leap','Sky Ramp','Tram Jump','Rooftop Run']
}
const routes:Risk[]=['safe','fast','stunt']
function orientation(h:number,g:number){
  const s=Math.sin(-h*.5),c=Math.cos(h*.5),a=Math.sin(g*.5),b=Math.cos(g*.5)
  return {x:c*a,y:s*b,z:-s*a,w:c*b}
}
/** The junction apron fans out into three non-overlapping sockets. We
 * address peers by construction instead of trying every pair each frame. */
function connect(pieces:EndlessPiece[]){
  const result:Connection[]=[]
  const edge=(a:EndlessPiece,b:EndlessPiece)=>result.push({from:a.ports[1].id,to:b.ports[0].id})
  const departure=pieces.filter(m=>m.branch==='shared'&&m.endStation<=22)
  const arrival=pieces.filter(m=>m.branch==='shared'&&m.station>=266)
  const link=(chain:EndlessPiece[])=>chain.slice(1).forEach((m,i)=>edge(chain[i],m))
  link(departure);link(arrival)
  const exit=departure.at(-1)!,entry=arrival[0]
  for(const risk of routes){
    const lane=pieces.filter(m=>m.branch===risk&&m.kind!=='launch')
    link(lane)
    const start={id:exit.id+'/'+risk,p:lane[0].a,width:6,heading:0}
    const end={id:entry.id+'/'+risk,p:lane.at(-1)!.b,width:6,heading:pi}
    exit.ports.push(start);entry.ports.push(end)
    result.push({from:start.id,to:lane[0].ports[0].id},{from:lane.at(-1)!.ports[1].id,to:end.id})
  }
  const jump=pieces.filter(m=>m.kind==='launch')
  link(jump)
  const runUp=pieces.find(m=>m.branch==='stunt'&&m.endStation===jump[0].station)!
  const lip={...runUp.ports[1],id:runUp.id+'/ramp'}
  runUp.ports.push(lip)
  result.push({from:lip.id,to:jump[0].ports[0].id})
  return result
}
// Every stage can be built directly, independently of the number of jobs
// already completed. Both terminal cuts are 24 m beyond the service centers.
function build(index:number):EndlessStage{
  if(!Number.isSafeInteger(index)||index<0)throw Error('Invalid downhill stage')
  const root='endless/'+index+'/'
  const pickup=v(0,90-26*index,-spacing*index),drop=v(0,pickup.y-24,pickup.z-288)
  const curb=v(4.65,pickup.y+.14,pickup.z+.7)
  const pieces:EndlessPiece[]=[],solids:Solid[]=[]
  const deck:V[]=[]
  const side=(index+Math.floor(index/3))%2===0?-1:1
  const zone:Zone=(['market','canal','harbor'] as const)[index%3]
  const spread=35+hash(index,7)*13,offset=hash(index,45)*10-5
  const launch=15+hash(index,13)*5
  const bend=hash(index,19)*2+5
  const sweep=([3,4,3.5,4.5] as const)[index%4]
  const sign=hash(index,5)>.5?1:-1
  // Keep the opening run intact. Subsequent jobs mix long sweepers,
  // repeated reversals and a launch aligned with the final avenue.
  const variant=index<4?3:index%4
  const late=variant===0||variant===2
  function chute(s:number){
    // Constant bearing from 144 to 204. Ease onto this line before the
    // ramp, then flare into the receiving apron without changing its cut.
    const d=Math.max(0,Math.min(96,222-s))
    const t=d<18?d*d/36:d<=78?d-9:78-(96-d)**2/36
    return (launch+2)*ease((s-66)/54)*t/78
  }
  function center(s:number,branch:Branch){
    if(branch==='shared')return 0
    const u=Math.max(0,Math.min(1,(s-66)/156))
    if(branch==='stunt'&&late)return -side*(13+chute(s))
    if(branch==='safe'&&variant===0){
      return side*(13+(spread*.54)*Math.sin(pi*u)**2+(14+.25*offset)*Math.sin(2*pi*u)**2)
    }
    if(branch==='safe'&&variant===2){
      const weighted=u+.15*Math.sin(pi*u)
      return side*(13+spread*Math.sin(pi*weighted)**2)
    }
    if(branch==='fast'&&variant===1)return sign*(10+(.5*bend))*Math.sin(pi*u)**2*Math.sin(2*pi*u)
    if(branch==='fast'&&late)return sign*(bend+1.15)*Math.sin(pi*u)**2*Math.sin(4*pi*u+variant*.64)
    if(branch==='safe')return side*(13+(spread+offset*Math.sin(2*pi*u))*Math.sin(pi*u)**2)
    if(branch==='fast')return sign*bend*Math.sin(pi*u)**2*Math.sin(sweep*pi*u)
    return -side*(13+launch*ease((s-66)/48)*ease((222-s)/42))
  }
  function altitude(s:number){
    if(s<=8)return pickup.y+Math.max(0,(-s-12)/12)
    if(s>=280)return drop.y-Math.max(0,(s-300)/12)
    const d=Math.min(s-8,280-s)
    const y=(d<12?d*d/24:d-6)*(24/260)
    const u=(s-8)/272
    return pickup.y-(s<144?y:24-y)+(.7+hash(index,8))*Math.sin(2*pi*u)**3
  }
  function point(s:number,x:number){return v(x,altitude(s),pickup.z-s)}
  function width(branch:Branch,s:number){
    if(branch==='shared')return 18
    const flare=ease((s-22)/44)*ease((266-s)/44)
    return 6+flare*(branch==='fast'?4:10)
  }
  function bank(s:number,branch:Branch){
    if(s<=66||s>=222||branch==='shared'||branch==='stunt')return 0
    const k=(center(s+2,branch)-2*center(s,branch)+center(s-2,branch))/4
    return Math.max(-.09,Math.min(.09,-k*3))*ease((s-66)/18)*ease((222-s)/18)
  }
  function block(id:string,family:string,kind:'wall'|'prop',p:V,size:V,h=0,g=0){
    solids.push({id,kind,p,size,q:orientation(h,g),family})
  }
  function rail(m:EndlessPiece,side:number){
    const a=streetPoint(m,0,side*m.widthA/2,.55)
    const b=streetPoint(m,1,side*m.widthB/2,.55)
    const dx=b.x-a.x,dz=a.z-b.z,dy=b.y-a.y
    block(m.id+'/edge/'+side,'rail','wall',v((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2),
      v(.34,1.32,Math.hypot(dx,dy,dz)+.13),Math.atan2(dx,dz),Math.atan2(dy,Math.hypot(dx,dz)))
  }
  function piece(s:number,end:number,branch:Branch,shift=0,finish=0,jump=false){
    const split=s>=66&&end<=222
    const outside=branch==='safe'?side:branch==='stunt'?-side:0
    const x=(d:number)=>split?center(d,branch):outside*(width(branch,d)+width('fast',d))/2
    const a=point(s,x(s)),b=point(end,x(end))
    a.y+=shift;b.y+=finish
    const h=Math.atan2(b.x-a.x,end-s)
    const widthA=width(branch,s),widthB=width(branch,end)
    const id=root+(jump?'jump/':branch+'/')+s
    const base=moduleAt(id,a,h,{width:(widthA+widthB)/2,kind:jump?'launch':a.y===b.y?'straight':'grade',
      length:Math.hypot(b.x-a.x,b.z-a.z),rise:b.y-a.y,risk:branch==='shared'?'safe':branch,zone})
    // Assign the exact common cuts instead of reconstructing them by trig.
    base.b=b
    base.ports[0]={id:id+'/entry',p:a,heading:pi,width:widthA}
    base.ports[1]={id:id+'/exit',p:b,heading:0,width:widthB}
    const common=branch==='shared'
    const m:EndlessPiece={...base,widthA,widthB,station:s,endStation:end,h,branch,bankA:bank(s,branch),bankB:bank(end,branch),
      leftWall:!jump&&(common||split||outside<0),rightWall:!jump&&(common||split||outside>0)}
    pieces.push(m)
    const l=streetPoint(m,0,-widthA/2),r=streetPoint(m,0,widthA/2)
    const left=streetPoint(m,1,-widthB/2),right=streetPoint(m,1,widthB/2)
    deck.push(l,a,b,l,b,left,a,r,right,a,right,b)
    if(m.leftWall)rail(m,-1)
    if(m.rightWall)rail(m,1)
    return m
  }
  for(const shared of [[-24,-12,0,12,22],[266,276,288,300,312]]){
    for(let i=1;i<shared.length;i++)piece(shared[i-1],shared[i],'shared')
  }
  const options=routes.map((risk,i)=>{
    const via=[pickup,point(12,0)]
    for(let s=22;s<266;){
      const end=s+(s<66||s>=222?4:6)
      const m=piece(s,end,risk)
      const d=Math.min(s,288-s)
      via.push(point(s,center(s,risk)*ease((d-12)/54)))
      if(s===150&&risk!=='stunt')block(root+risk+'/crate','crate','prop',streetPoint(m,.5,m.width/2-1,.49),v(1,.98,1),m.h)
      s=end
    }
    via.push(point(266,center(266,risk)*ease(10/54)),point(276,0),drop)
    const distance=via.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-via[i].x,p.z-via[i].z,p.y-via[i].y),0)
    let name=names[risk][(index+i)%4]
    if(risk==='stunt'&&late)name=variant===0?'Quay Plunge':'Bell Tower Drop'
    if(risk==='safe'&&late)name=variant===0?'Twin Bluffs':'Cliff Bend'
    if(risk==='fast'&&variant===1)name='Fishhook Cut'
    return {id:risk,name,risk,distance:Math.round(distance),seconds:[19,16,17][i],via}
  })
  let height=0
  // The earlier jump has a bend after the landing. Use a shallower lip
  // on later jobs so the suspension can settle before turn-in.
  const grades=late?[-.025,.035,.115,.17]:index>3?[-.045,.025,.089,.105]:[-.045,.04,.135,.20]
  for(const [i,g] of grades.entries()){
    const s=(late?162:114)+i*6
    const rise=height+altitude(s)-altitude(s+6)+6*g
    piece(s,s+6,'stunt',height,rise,true)
    height=rise
  }
  block('waiting/'+index,'waiting','wall',v(curb.x,curb.y+.25,curb.z),v(1.3,.86,1.75))
  solids.unshift({id:root+'deck',family:'ribbon',kind:'road',surface:'asphalt',p:v(0,0,0),size:v(1,1,1),q:orientation(0,0),points:deck})
  return {index,pickup,curb,heading:0,drop,routes:options,rideSeconds:20,nextSeconds:5.5,
    base:index%4===3?1200:900,title:quarters[index%quarters.length],solids,pieces,connections:connect(pieces)}
}

const recent=new Map<number,EndlessStage>()
export function stage(index:number):EndlessStage{
  const found=recent.get(index)
  if(found)return found
  const value=build(index)
  if(recent.size===6)recent.delete(recent.keys().next().value!)
  recent.set(index,value)
  return value
}
