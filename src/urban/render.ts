import * as T from 'three/webgpu'
import {closest} from './clearance'
import type {V} from '../contracts'
import type {EndlessStage} from '../world/endless'
import type {Streetscape} from '../art/world/modules/surfacing'
import {Batch} from '../art/world/kit'
import {parkade} from './parkade'

const colors={paving:0x60626a,concrete:0xbfb4a6,paint:0xf4dfa4,grass:0x82903c,wall:0x79797a,curb:0xc6baac,roof:0x72696c,snow:0xd7e6ed,dirt:0xbb804e}
export function underneath(s:EndlessStage,p:V){
 const station=s.pickup.z-p.z
 if(station<164||station>265)return false
 const path=s.features?.find(f=>f.kind==='roof')
 return !!path&&closest(path.guide,p).gap<13
}
export function streets(s:EndlessStage,parent:T.Group,palette:Streetscape){
 parkade(parent,s)
 const roofs=new Map<number,Batch>()
 const fixtures=new Batch(),tint=new T.Color()
 let boxes=0
 for(const f of s.features??[]){
  for(const o of f.boxes??[]){
   const z=Math.round(o.p.z/5)*5
   if(o.roof&&!roofs.has(z))roofs.set(z,new Batch())
   const group=o.roof?roofs.get(z)!:fixtures
   group.piece(o.p,o.size.x,o.size.y,o.size.z,o.color,-(o.yaw??0),o.pitch,o.roll)
   boxes++
  }
  for(const paving of [true,false]){
  const decks=f.decks.filter(d=>(d.role==='paving')===paving)
  const count=decks.reduce((n,d)=>n+d.points.length,0)
  if(!count)continue
  const geo=new T.BufferGeometry(),pos=new Float32Array(count*3),rgb=new Float32Array(count*3)
  const uv=new Float32Array(count*2),lanes=new Float32Array(count*2)
  let i=0
  for(const d of decks){
   tint.setHex(d.color??colors[d.role??'paving'])
   if(paving)tint.setHex(f.from==='stunt'?0xebe2d3:0xffffff)
   for(const p of d.points){
    pos[i]=p.x;pos[i+1]=p.y;pos[i+2]=p.z
    if(paving){
     const u=i/3*2
     const {gap,i:j,t}=closest(f.guide,p)
     const a=f.guide[j],b=f.guide[j+1]
     const side=a&&b?Math.sign((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)):1
     uv[u]=p.x;uv[u+1]=-p.z
     lanes[u]=side*gap;lanes[u+1]=Math.min(1,2*gap/f.width)
    }
    tint.toArray(rgb,i);i+=3
   }
  }
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  geo.computeVertexNormals();geo.computeBoundingSphere()
  if(paving){
   geo.setAttribute('uv',new T.BufferAttribute(uv,2))
   geo.setAttribute('uv1',new T.BufferAttribute(lanes,2))
  }
  const mesh=new T.Mesh(geo,paving?palette.asphalt:palette.concrete)
  mesh.name=f.name;mesh.receiveShadow=true;mesh.castShadow=true
  const ends=f.guide.map(p=>s.pickup.z-p.z)
  if(ends.length){mesh.userData.station=Math.min(...ends)-65;mesh.userData.length=Math.max(...ends)-mesh.userData.station+65}
  parent.add(mesh)
  }
 }
 for(const [z,b] of roofs){
  const m=b.mesh('Garage · skylight',palette.fixtures)
  m.userData.canopy=z
  parent.add(m)
 }
 if(boxes)parent.add(fixtures.mesh('Side streets · steps, bridges and canopies',palette.fixtures))
}
