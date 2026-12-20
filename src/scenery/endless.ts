import {Group,MeshStandardNodeMaterial,Mesh} from 'three/webgpu'
import type {EndlessStage,EndlessPiece} from '../world/endless'
import {spacing,stageFall,streetPoint,dropStation} from '../world/endless'
import {v} from '../world/streets'
import {generator} from '../art/world/kit'
import {stageWater} from './marina'
import {villa} from './architecture'
import {basis,type RNG} from './mesh'
import {Quarter,Lot,storefront,type QuarterId} from './quarter'
import {rock} from './relief/lava'
import {ridge,summit,mix} from './relief/field'
import {Formation} from './relief/stone'
import {reservations} from '../urban/art/parcels'

export const coastWidth=300
const half=Math.PI/2
type Span={a:number;b:number}
const frac=(m:EndlessPiece,s:number)=>Math.min(1,Math.max(0,(s-m.station)/(m.endStation-m.station)))
/** Test each corner of the strip against the actual variable-width roads.
 * Road edges are affine inside each piece so the extrema occur at the two
 * clipped ends. This catches the merges and the banked return to the curb. */
export function lotsAt(stage:EndlessStage,s:number,length=15.5){
 const occupied:Span[]=reservations(stage,stage.pickup.z-s,length*.5+1.25)
 for(const wall of stage.solids)if(wall.family==='facade'){
  const c=Math.abs(1-2*wall.q.y**2),sin=Math.abs(2*wall.q.y*wall.q.w)
  const x=(wall.size.x*c+wall.size.z*sin)/2,z=(wall.size.z*c+wall.size.x*sin)/2
  if(Math.abs(stage.pickup.z-wall.p.z-s)<z+length*.5+1)
   occupied.push({a:wall.p.x-x-1.2,b:wall.p.x+x+1.2})
 }
 for(const m of stage.pieces){
  if(m.endStation<s-length*.5||m.station>s+length*.5)continue
  const edge=(u:number,side:number)=>mix(m.a.x,m.b.x,u)+side*mix(m.widthA,m.widthB,u)*.5
  const a=frac(m,s-length*.5),b=frac(m,s+length*.5)
  occupied.push({a:Math.min(edge(a,-1),edge(b,-1))-1.93,b:Math.max(edge(a,1),edge(b,1))+1.93})
 }
 occupied.sort((a,b)=>a.a-b.a)
 let x=stage.pickup.x-coastWidth+10
 const free:Span[]=[]
 for(const p of occupied){
  if(p.a>x+10)free.push({a:x,b:p.a})
  x=Math.max(x,p.b)
 }
 const right=stage.pickup.x+coastWidth-10
 if(x+10<right)free.push({a:x,b:right})
 return free
}

// The closest road owns the podium height. Adjacent branches now climb
// and fall independently and can differ by tens of metres at one cut.
function deckY(stage:EndlessStage,s:number,x:number){
 let y=stage.pickup.y-stageFall*s/spacing,near=Infinity
 for(const m of stage.pieces){
  if(s<m.station||s>m.endStation||m.kind==='launch')continue
  const f=frac(m,s),dx=x-mix(m.a.x,m.b.x,f)
  const edge=Math.sign(dx)*mix(m.widthA,m.widthB,f)*.5
  if(Math.abs(dx-edge)>=near)continue
  near=Math.abs(dx-edge)
  y=streetPoint(m,f,edge).y
 }
 return y
}

function bays(stage:EndlessStage,q:Quarter,r:RNG,from:number,to:number){
 const d=q.walls, pick=stage.pickup
 const waterSide=(stage.index+Math.floor(stage.index/3))%2===0?-1:1
 const snow=stage.theme==='snow'
 const id=(stage.index%4) as QuarterId
 const regionStyle=[[4,0,6],[1,5,3],[7,3,2],[2,5,6]][id]
 for(let row=from;row<to;row++){
  const s=-14+16.56*row,z=pick.z-s
  for(const {a,b} of lotsAt(stage,s)){
   const left=a===pick.x-coastWidth+10
   const exterior=left||b===pick.x+coastWidth-10
   const direction=left?1:-1
   const heading=direction*half
   const waterside=(left?-1:1)===waterSide
   const visible=s<54||Math.abs(s-dropStation)<57||s>spacing-70
   if(exterior&&waterside&&!visible&&r()<.87)continue
   if(!exterior&&b-a<11.6)continue
   if(exterior&&!visible&&r()<.12)continue
   const x=left?b-5.34:a+5.34
   const y=deckY(stage,s,x)
   const base=v(x,y+.31,z)
   const trade=1+(stage.index+row+(left?0:1))%3
   const district=(id+(left?0:1)+(row%5===1?2:0))%4 as QuarterId
   const l=new Lot(q,base,heading,district,5539*(stage.index+2)+row)
   // A low stepped masonry podium resolves the difference in elevation
   // between a level floor and adjacent sloping side streets.
   l.box(0,-1.82,0,15.31,3.65,10.2,0xb8a699,10)
   if(visible&&(row+(left?1:0))%3!==0||row%7===2){
    storefront(l,trade,snow)
   }else{
    villa(d,base,heading,r,13.84,5.8,2+(row+stage.index)%2,0,regionStyle[row%3],snow)
   }
   if(!exterior&&b-a>=25){
    const side=new Lot(q,v(b-5.34,deckY(stage,s,b-5.34)+.31,z),half,((id+1)%4) as QuarterId,stage.index*8863+row)
    side.box(0,-1.83,0,15.31,3.66,10.25,0xb6a598,10)
    if(visible||(stage.index+row)%8===0)storefront(side,1+(row+1)%3,snow)
    else villa(d,side.p,half,r,13.64,5.7,2,0,regionStyle[(row+2)%3],snow)
   }
   if(!exterior||b-a<30)continue
   // Distant terraced rows face the three branches. The rail road keeps
   // a clear view of the ocean, punctuated by a few low tiled structures.
   const deep=x-direction*16
   villa(d,v(deep,y+2,z),heading,r,14.61,12,2+2*r(),0,regionStyle[(row+1)%3],snow)
   if(b-a<54)continue
   const tall=v(deep-direction*22,y+2,z)
   villa(d,tall,heading,r,15.31,12,3+2*r(),0,regionStyle[(row+2)%3],snow)
   if(row%4===2){
    const at=basis(tall,heading)
    const top=16
    d.cylinder(at,0,top-6,0,4.5,3.91,9,l.theme.wall,12)
    d.cylinder(at,0,top+3,0,4.91,4.91,.9,l.theme.dark,12)
    d.cylinder(at,0,top+3.9,0,5.81,0,3.29,snow?0xe2f3ff:l.theme.accent,12)
    d.cylinder(at,0,top+7,0,.128,.128,2.81,l.theme.dark,6)
   }
  }
 }
}

/** A stage owns only its own coast. Scale the water geometry itself,
 * preserving the height of wind-driven waves in the material. */
function headland(stage:EndlessStage,root:Group){
 const {pickup}=stage
 const mid=v(pickup.x,pickup.y-47-stageFall*(.5-24/spacing),pickup.z+24-spacing/2)
 const r=generator(17491+stage.index*179723)
 const cliffs=new Formation([])
 for(const side of [-1,1]){
  const width=93+r()*71
  const island=ridge(mid.x+side*(451+width*r()),mid.z-232,width,92+132*r(),158,stage.index*8+side+2)
  const needle=ridge(mid.x+side*(416+31*r()),mid.z+241,92,stage.index%2===Number(side>0)?187:103,172,stage.index*8+side+9)
  const back=ridge(mid.x+side*(610+r()*64),mid.z,211,196+r()*113,247,stage.index*8+side+5)
  cliffs.grid(mid.x+(side===1?305:-880),mid.z-spacing*.5+1,575,spacing-2,15,(x,z)=>
   Math.max(summit(needle,x,z),summit(island,x,z),summit(back,x,z)), 'distant')
 }
 const geo=cliffs.mesh(rock(),root,'open sea / '+stage.index)
 const pos=geo.getAttribute('position')
 for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+mid.y+(pos.getZ(i)-mid.z)*stageFall/spacing)
 geo.computeBoundingSphere()
 const sea=new Group()
 stageWater(sea,v(0,0,0))
 sea.traverse(o=>{
  if(o instanceof Mesh)o.geometry.scale(1,stageFall/26,spacing/336).translate(mid.x,mid.y,mid.z)
 })
 root.add(sea)
}

/** Distant silhouette, beyond the visible streets. Follow the long-term
 * grade rather than the vehicle so jumps don't move the horizon. */
export function skyline(){
 const root=new Group()
 const mountains=new Formation([])
 const peaks=[
  [-642,-742,193,217],[-395,-883,274,265],[-243,-730,169,195],
  [-54,-810,221,228],[113,-864,198,300],[283,-734,162,181],
  [417,-780,235,269],[653,-710,226,193]
 ].map(([x,z,w,h],i)=>ridge(x,z,w,h,144,93+i,true))
 mountains.grid(-845,-1032,1690,483,17,(x,z)=>{
  let high=0
  for(const p of peaks)high=Math.max(high,summit(p,x,z))
  return high
 },'distant')
 mountains.mesh(new MeshStandardNodeMaterial({vertexColors:true,roughness:1}),root,'eastern cordillera')
 return root
}

export function sceneryJobs(stage:EndlessStage,root:Group){
 const jobs=[()=>headland(stage,root)]
 const r=generator(17491+stage.index*179723)
 for(let i=0;i<56;i+=8){
  const q=new Quarter()
  for(let j=i;j<i+8;j+=2)jobs.push(()=>bays(stage,q,r,j,j+2))
  jobs.push(()=>{
   const from=root.children.length
   q.add(root)
   for(const row of root.children.slice(from)){
    row.userData.station=-22+i*16.56
    row.userData.length=8*16.56
   }
  })
 }
 return jobs
}
