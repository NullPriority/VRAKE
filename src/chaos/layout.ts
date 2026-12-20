import type {DistrictTheme} from '../contracts'
import {stage,dropStation,spacing,streetPoint} from '../world/endless'

export type PropKind='hotdog'|'fruit'|'pole'|'meter'|'bench'|'tree'|'news'|'sign'|'bin'|'planter'
export interface StreetProp {id:string;kind:PropKind;x:number;y:number;z:number;yaw:number;r:number}

// Half length along the curb, half depth, and collision radius in metres.
// The stall umbrella and tree crown need extra clearance at head height.
const sizes:Record<PropKind,[number,number,number]>={
 hotdog:[.91,.47,.78],fruit:[1,.5,.88],pole:[.18,.18,.18],meter:[.16,.12,.18],
 bench:[.925,.3,.78],tree:[1.18,.16,.24],news:[.8,.425,.69],sign:[.35,.305,.34],
 bin:[.32,.32,.33],planter:[.6,.29,.53]
}
const groups:PropKind[][]=[
 ['fruit','bin','sign'],['hotdog','sign','bin'],['news','bin','meter'],
 ['bench','planter','bin'],['tree','meter','bin'],['planter','sign','meter'],
 ['pole','bin','meter'],['bench','pole','sign'],['meter','meter','planter']
]
function hash(seed:number,n:number){
 let h=Math.imul(seed^n,0x7feb352d)
 h=Math.imul(h^(h>>>16),0x846ca68b)
 return (h^(h>>>16))>>>0
}
const recent=new Map<string,StreetProp[]>()

/** Shared, immutable stage layout for rendering and breakage. No renderer,
 * traffic state or mutable random stream is needed to reproduce a lot. */
export function streetProps(index:number,x:number,theme:DistrictTheme,seed:number):StreetProp[]{
 const key=theme+'/'+index+'/'+x+'/'+seed
 const cached=recent.get(key)
 if(cached)return cached
 const leg=stage(index,x,theme),placed:StreetProp[]=[]
 const walls=new Set(leg.solids.filter(s=>s.family==='facade').map(s=>s.id))
 const jumps=leg.pieces.filter(m=>m.kind==='launch')
 const salt=hash(seed,hash(index,theme==='city'?13:theme==='snow'?17:23))
 for(const m of leg.pieces){
  const side=m.plaza,s=m.station
  if(!side||!walls.has(m.id+'/facade')||m.alley)continue
  if(s<54||s+6>spacing-54||s<dropStation+30&&s+6>dropStation-30)continue
  if(jumps.some(j=>j.branch===m.branch&&s<j.endStation+24&&s+6>j.station-12))continue
  if(leg.crossings.some(c=>(m.branch==='fast'||m.branch===c.branch)&&s<c.end+6&&s+6>c.start-6))continue
  if(Math.min(m.widthA,m.widthB)<3.6)continue
  // Exposed corner shops have a second entrance on their return.
  const neighbor=(n:number)=>walls.has('endless/'+index+'/'+m.branch+'/'+n+'/plaza/'+side+'/facade')
  if(!neighbor(s-6)||!neighbor(s+6))continue
  const branch=m.branch==='safe'?0:m.branch==='fast'?1:2
  const lot=hash(salt,s*8+branch*2+(side>0?1:0))
  if(lot%11===0)continue
  const kinds=groups[hash(lot,1)%groups.length]
  const a=streetPoint(m,0,side*m.widthA*.5),b=streetPoint(m,1,side*m.widthB*.5)
  const dx=b.x-a.x,dz=a.z-b.z,span=Math.hypot(dx,dz)
  const yaw=-side*Math.PI/2-Math.atan2(dx,dz)
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  // Same local axis and stoop handedness as the six-metre shop modules.
  const house=Math.abs(Math.floor(s/6)+index*19+(side>0?5:0)+(m.branch==='stunt'?2:0))
  const shop=house%3===0||house%8===4
  const door=shop?.11*span:(house%2?1:-1)*(span/2-1.26)
  const free=door>0?-1:1
  const used:{center:number;half:number}[]=[]
  for(let i=0;i<kinds.length;i++){
   const kind=kinds[i], [half,depth,r]=sizes[kind]
   const inset=kind==='tree'?1.38:kind==='hotdog'?1.12:kind==='pole'?1.21:.77+depth*.47
   const jitter=(hash(lot,i+2)/4294967296-.5)*.19
   const positions=i===0?[1.53,1.12,1.81,.67]:[.04,2.28,-2.16,.53,-.42,1.11]
   for(const along of positions){
    const center=free*along+jitter
    if(Math.abs(door-center)<half+(shop?.68:1.02))continue
    if(used.some(u=>Math.abs(u.center-center)<u.half+half+.31))continue
    const px=(a.x+b.x)/2+center*cos+inset*sin
    const pz=(a.z+b.z)/2-center*sin+inset*cos
    const f=(a.z-pz)/dz
    const reach=(Math.abs(sin)*half+Math.abs(cos)*depth)/dz
    if(f-reach<.015||f+reach>.985)continue
    const width=m.widthA+(m.widthB-m.widthA)*f
    const minWidth=width-Math.abs(m.widthB-m.widthA)*reach
    if((inset+depth+.015)*span/dz>Math.min(minWidth*.31,1.85))continue
    const offset=px-(m.a.x+(m.b.x-m.a.x)*f)
    const y=streetPoint(m,f,offset,.101).y
    used.push({center,half})
    placed.push({id:m.id+'/prop/'+i,kind,x:px,y,z:pz,yaw,r})
    break
   }
  }
 }
 if(recent.size>=6)recent.delete(recent.keys().next().value!)
 for(const p of placed)Object.freeze(p)
 Object.freeze(placed)
 recent.set(key,placed)
 return placed
}
