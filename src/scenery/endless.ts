import type {Group} from 'three/webgpu'
import type {EndlessStage,EndlessPiece} from '../world/endless'
import {spacing} from '../world/endless'
import {v} from '../world/streets'
import {generator} from '../art/world/kit'
import {stageWater} from './marina'
import {villa} from './architecture'
import {basis,type RNG} from './mesh'
import {Quarter,Lot,storefront,type QuarterId} from './quarter'
import {rock} from './relief/lava'
import {ridge,summit,mix} from './relief/field'
import {Formation} from './relief/stone'

const half=Math.PI/2
type Span={a:number;b:number}
const frac=(m:EndlessPiece,s:number)=>Math.min(1,Math.max(0,(s-m.station)/(m.endStation-m.station)))
/** Test each corner of the strip against the actual variable-width roads.
 * Road edges are affine inside each piece so the extrema occur at the two
 * clipped ends. This catches the merges and the banked return to the curb. */
export function lotsAt(stage:EndlessStage,s:number,length=15.5){
 const occupied:Span[]=[]
 for(const m of stage.pieces){
  if(m.endStation<s-length*.5||m.station>s+length*.5)continue
  const edge=(u:number,side:number)=>mix(m.a.x,m.b.x,u)+side*mix(m.widthA,m.widthB,u)*.5
  const a=frac(m,s-length*.5),b=frac(m,s+length*.5)
  occupied.push({a:Math.min(edge(a,-1),edge(b,-1))-1.93,b:Math.max(edge(a,1),edge(b,1))+1.93})
 }
 occupied.sort((a,b)=>a.a-b.a)
 let x=-88
 const free:Span[]=[]
 for(const p of occupied){
  if(p.a>x+10)free.push({a:x,b:p.a})
  x=Math.max(x,p.b)
 }
 if(x+10<88)free.push({a:x,b:88})
 return free
}

function deckY(stage:EndlessStage,s:number){
 const m=stage.pieces.find(p=>s>=p.station&&s<=p.endStation&&p.kind!=='launch')
 return m?mix(m.a.y,m.b.y,frac(m,s)):stage.pickup.y-26*s/spacing
}

function bays(stage:EndlessStage,q:Quarter,r:RNG){
 const d=q.walls, pick=stage.pickup
 const waterSide=(stage.index+Math.floor(stage.index/3))%2===0?-1:1
 const id=(stage.index%4) as QuarterId
 const regionStyle=[[4,0,6],[1,5,3],[7,3,2],[2,5,6]][id]
 for(let row=0;row<20;row++){
  const s=-14+16.56*row,z=pick.z-s
  const y=deckY(stage,s)
  for(const {a,b} of lotsAt(stage,s)){
   const exterior=Math.abs(a)===88||b===88
   const left=a===-88
   const direction=left?1:-1
   const heading=direction*half
   const waterside=(left?-1:1)===waterSide
   const visible=s<38||s>238
   if(exterior&&waterside&&!visible&&r()<.87)continue
   if(!exterior&&b-a<11.6)continue
   if(exterior&&!visible&&r()<.12)continue
   const x=left?b-5.34:a+5.34
   const base=v(x,y+.31,z)
   const trade=1+(stage.index+row+(left?0:1))%3
   const district=(id+(left?0:1)+(row%5===1?2:0))%4 as QuarterId
   const l=new Lot(q,base,heading,district,5539*(stage.index+2)+row)
   // A low stepped masonry podium resolves the difference in elevation
   // between a level floor and adjacent sloping side streets.
   l.box(0,-1.82,0,15.31,3.65,10.2,0xb8a699,10)
   if(visible&&(row+(left?1:0))%3!==0||!exterior||(row+stage.index)%4===0){
    storefront(l,trade)
   }else{
    villa(d,base,heading,r,13.84,5.8,2+(row+stage.index)%2,1,regionStyle[row%3])
   }
   if(!exterior&&b-a>=25){
    const side=new Lot(q,v(b-5.34,y+.31,z),half,((id+1)%4) as QuarterId,stage.index*8863+row)
    side.box(0,-1.83,0,15.31,3.66,10.25,0xb6a598,10)
    if((stage.index+row)%3===0)storefront(side,1+(row+1)%3)
    else villa(d,side.p,half,r,13.64,5.7,2,1,regionStyle[(row+2)%3])
   }
   if(!exterior||b-a<28)continue
   // Distant terraced rows face the three branches. The rail road keeps
   // a clear view of the ocean, punctuated by a few low tiled structures.
   const deep=x-direction*16
   villa(d,v(deep,y+2,z),heading,r,14.61,12,2+2*r(),0,regionStyle[(row+1)%3])
   if(b-a<54)continue
   const tall=v(deep-direction*22,y+2,z)
   villa(d,tall,heading,r,15.31,12,3+2*r(),0,regionStyle[(row+2)%3])
   if(row%4===2){
    const at=basis(tall,heading)
    const top=16
    d.cylinder(at,0,top-6,0,4.5,3.91,9,l.theme.wall,12)
    d.cylinder(at,0,top+3,0,4.91,4.91,.9,l.theme.dark,12)
    d.cylinder(at,0,top+3.9,0,5.81,0,3.29,l.theme.accent,12)
    d.cylinder(at,0,top+7,0,.128,.128,2.81,l.theme.dark,6)
   }
  }
 }
}

/** One addressable chunk, with no references to preceding or following scenes.
 * Its sea plane follows the same 26 m drop as the service-to-service interval.
 * All land heights are authored relative to that plane before translation. */
export function dressStage(stage:EndlessStage,root:Group){
 const {pickup}=stage
 const mid=v(0,pickup.y-50,pickup.z-144)
 const r=generator(17491+stage.index*179723)
 const q=new Quarter()
 bays(stage,q,r)
 q.add(root)
 const cliffs=new Formation([])
 for(const side of [-1,1]){
  const width=66+r()*69
  const island=ridge(side*(208+width*r()),mid.z,width,92+132*r(),115,stage.index*8+side+2)
  const needle=ridge(side*(179+31*r()),mid.z-29,66,stage.index%2===Number(side>0)?187:103,102,stage.index*8+side+9)
  const back=ridge(side*(526+r()*84),mid.z,219,196+r()*113,133,stage.index*8+side+5)
  // The northern and southern edges are under water and do not overlap.
  cliffs.grid(side===1?101:-858,mid.z-166,757,332,10.8,(x,z)=>
   Math.max(summit(needle,x,z),summit(island,x,z),summit(back,x,z)), 'distant')
 }
 const geo=cliffs.mesh(rock(),root,'open sea / '+stage.index)
 const pos=geo.getAttribute('position')
 for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+mid.y+(pos.getZ(i)-mid.z)*26/spacing)
 geo.computeBoundingSphere()
 stageWater(root,mid)
}
