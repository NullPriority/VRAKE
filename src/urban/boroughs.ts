import * as T from 'three/webgpu'
import type {EndlessStage} from '../world/endless'
import {District} from '../scenery/mesh'
import {plan,type Parcel} from './art/parcels'
import {Shop,workshop,trim,shade,steel,brass,brick,type Pt} from './art/detail'
import {panels} from './art/painting'
import {mansion,market,hotel,cable} from './art/terraces'
import {exchange,observatory,wheel,freight} from './art/landmarks'
import {terraces,access} from './art/plinth'

const names={villa:'Crest Drive',market:'Hillside Arcade',resort:'Snowcap Lodge',freight:'Port Authority',clock:'Bell Exchange',wheel:'Coast Wheel',dome:'Cape Observatory'}
function monument(d:District,p:Parcel,alpine:boolean){
 const {use}=p
 const a=workshop(d,p.p)
 terraces(a,p,alpine)
 const scale=use==='wheel'?.76:1
 const b=new Shop(d,(x,y,z)=>a.at(x*scale,1.82+y*scale,z*scale))
 switch(use){
  case 'clock':exchange(b,alpine);break
  case 'market':market(b);break
  case 'resort':hotel(b);break
  case 'villa':mansion(b,p.s);break
  case 'wheel':wheel(b);break
  case 'freight':freight(b);break
  case 'dome':observatory(b,alpine);break
 }
}

function festoons(s:EndlessStage,d:District){
 const alpine=s.theme==='snow'
 const a=new Shop(d,(x,y,z)=>({x,y,z}))
 if(alpine){
  const tops=([-1,1] as const).map((side):Pt=>{
   const x=s.pickup.x+side*66,z=s.pickup.z-61,y=s.pickup.y+17.3+side*5.6
   a.box(x,y-22,z,2.41,45,2.5,steel)
   a.box(x,y,z,1.71,1.15,6.6,shade)
   for(const s of [-1,1]){
    a.beam([x,y-5,z],[x,y,z+3*s],.5,shade)
    a.box(x,y+.53,z+2.6*s,3.12,.61,1.22,brass)
   }
   return [x,y+.88,z+2.6]
  })
  cable(a,tops[0],tops[1],true)
  a.beam([tops[0][0],tops[0][1],tops[0][2]-5.2],[tops[1][0],tops[1][1],tops[1][2]-5.2],.16,shade)
  return
 }
 const candidates=s.solids.filter(f=>f.family==='facade')
 const wires=[48,60,78,198,216,234,672,690,708]
 for(const station of wires){
  const walls=candidates.filter(f=>f.id.includes('/'+station+'/plaza/')&&(station<90||f.id.includes('/fast/'))).sort((u,v)=>u.p.x-v.p.x)
  if(walls.length!==2)continue
  if(station>=90&&walls[1].p.x-walls[0].p.x>60)continue
  const posts=walls.map((f,i):Pt=>{
   const y=f.p.y+.5*f.size.y
   const x=f.p.x+(i===0?1:-1)*2
   const z=f.p.z
   return [x,Math.min(y-.75,s.pickup.y-station*.127+12.7),z]
  })
  cable(a,posts[0],posts[1],alpine)
  if(station>=90){
   for(const [i,pt] of posts.entries()){
    const k=i===0?1:-1
    const [x,y,z]=pt
    a.box(x+k*3,y-1.54,z,2.43,4.6,.13,shade)
    a.box(x+k*3,y-1.49,z+.13,2.24,4.3,.14,station%36?brick:0x1e8587)
    a.plate(x+k*3,y-1.02,z+.29,.85,trim,12)
    a.plate(x+k*3,y-1.02,z+.46,.66,brass,12)
    for(let j=0;j<3;j++)a.box(x+k*3,y-2.31-j*.35,z+.25,1.5-j*.19,.15,.1,trim)
   }
  }
 }
}

/** One opaque batch per dedicated lot, one shared material. Each render
 * chunk has the same station metadata as the baked neighborhood pieces. */
export function boroughJobs(s:EndlessStage,parent:T.Group){
 const paint=new T.MeshStandardNodeMaterial({map:panels(),vertexColors:true,side:T.DoubleSide,roughness:.73,metalness:.08})
 paint.name='Borough masonry · '+s.index
 const jobs=Array.from({length:7},(_,i)=>()=>{
  const p=plan(s).places[i]
  if(!p)return
  const d=new District()
  monument(d,p,s.theme==='snow')
  d.add(parent,paint,names[p.use],true)
  const m=parent.children.at(-1)!
  Object.assign(m.userData,{station:p.s-p.size,length:p.size*2,use:p.use})
 })
 jobs.push(()=>{
  const lines=new District()
  for(const p of plan(s).places)access(workshop(lines,p.p),p,s.theme==='snow')
  festoons(s,lines)
  lines.add(parent,paint,s.theme==='snow'?'Upper cable cars':'Market pennants',true)
 })
 return jobs
}

export function dressBorough(s:EndlessStage,parent:T.Group){
 for(const job of boroughJobs(s,parent))job()
}
