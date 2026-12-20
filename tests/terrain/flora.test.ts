import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import * as T from 'three/webgpu'
import {buildStreets,distance,location} from '../../src/world/streets'
import {stage,streetPoint} from '../../src/world/endless'
import {generator} from '../../src/art/world/kit'
import {cell} from '../../src/art/world/ribbon'
import {landscape,slope,shore,verge} from '../../src/art/world/terrain'
import {corridorGardens,fareGardens} from '../../src/scenery/flora'
import {grade,createEndlessWayfinding} from '../../src/trackside/endless'
import {createEndlessTrack} from '../../src/world'
import {createDownhill} from '../../src/art/world/endless'
import type {Car,HUD,Snapshot,V} from '../../src/contracts'

test('Descent banks meet at the same grass and tide cuts and leave the usable road clear',()=>{
 const t=buildStreets('descent'), r=generator(109357)
 const links=t.links.filter(l=>!l.id.startsWith('leap'))
 const meshes=cell()
 for(const [i,l] of links.entries()){
  landscape(meshes,l,r)
  for(const k of [-1,1]){
   const land=slope(l,k)
   for(const f of [0,.26,.5,.83,1]){
    const grasp=land.ground(f,50),lip=verge(l,f,k)
    if(f===0||f===1)assert(distance(grasp,lip)<.00001&&Math.abs(grasp.y-lip.y)<.00001)
    assert(shore(l,f,k).y===0)
   }
   if(i)for(const cut of [shore,verge]){
    const a=cut(links[i-1],1,k),b=cut(l,0,k)
    assert(distance(a,b)<1e-5&&Math.abs(a.y-b.y)<1e-5)
   }
  }
 }
 const counts:Record<string,number>={}
 for(const key of ['rock','grass','groundCover','tuft'] as const){
  const b=meshes[key]
  counts[key]=b.index.length/3
  assert(b.uv.every(Number.isFinite)&&b.pos.every(Number.isFinite)&&b.color.every(Number.isFinite))
  assert(b.index.every(i=>i>=0&&i<b.pos.length/3))
  if(key==='tuft'){
   let d=Infinity
   for(let i=0;i<b.pos.length;i+=3){
    const p={x:b.pos[i],y:b.pos[i+1],z:b.pos[i+2]}
    d=Math.min(d,location(t,p).residual)
   }
   assert(Math.sqrt(d)>6.79)
   console.log('Nearest foliage vertex to centreline',Math.sqrt(d))
  }
 }
 console.log('Full descent triangles by layer',counts)
})

test('Lowerworks gardens use two meshes and stay behind outer walls',()=>{
 const group=new T.Group()
 fareGardens(buildStreets('fare'),group)
 assert.equal(group.children.length,2)
 const mesh=group.children as T.Mesh[]
 for(const o of mesh)assert(o.geometry.attributes.position.array.every(Number.isFinite))
 for(const o of mesh){
  const attr=o.geometry.attributes.position
  let gap=Infinity
  for(let i=0;i<attr.count;i++){
   const x=attr.getX(i),z=attr.getZ(i)
   gap=Math.min(gap,Math.max(-x-23,x-187,z-23,-z-165))
  }
  console.log(o.name,'minimum clearance',gap)
  assert(gap>=0)
 }
 console.log('Lowerworks garden triangles',mesh.reduce((n,m)=>n+m.geometry.index!.count/3,0))
})

test('Successive downhill jobs replace their projected guidance, including mirrored forks and ramps',()=>{
 const guide=createEndlessWayfinding({...createEndlessTrack(),guidance:'full'})
 const meshes=guide.root.children.length
 let max=0,gap=Infinity
 for(let index=0;index<12;index++){
  const t=stage(index,index*92-431),ground=grade(t)
  const region=new T.Group()
  corridorGardens(t,region)
  assert.equal(region.children.length,1)
  const mesh=region.children[0] as T.Mesh
  const g=mesh.geometry
  const pos=g.attributes.position
  assert(pos.array.every(Number.isFinite))
  max=Math.max(max,g.index!.count/3)
  for(const m of t.pieces){
   const p=streetPoint(m,.5)
   assert(ground(p.x,p.z)>=p.y-1e-5)
   if(m.kind==='launch')assert(Math.abs(ground(p.x,p.z)-p.y)<1e-5)
   for(let j=0;j<pos.count;j++){
    const station=t.pickup.z-pos.getZ(j)
    if(station<m.station||station>m.endStation)continue
    const f=(station-m.station)/(m.endStation-m.station)
    const clearance=Math.abs(m.a.x*(1-f)+m.b.x*f-pos.getX(j))-(m.widthA*(1-f)+m.widthB*f)*.5
    gap=Math.min(gap,clearance)
   }
  }
  const car={p:t.pickup,q:{x:0,y:0,z:0,w:1}} as Car
  guide.apply(car,{tick:0,stage:index,stageX:t.pickup.x,targets:[{type:'pickup',label:'Pick up',p:t.pickup}]} as HUD)
  assert(guide.root.getObjectByName('Pickup · curb box')!.visible)
  guide.apply(car,{tick:200,stage:index,stageX:t.pickup.x,targets:[{type:'drop',p:t.drop,label:t.title}],routes:t.routes,dwell:0} as HUD)
  assert(!guide.root.getObjectByName('Pickup · curb box')!.visible)
  assert.equal(guide.root.children.length,meshes)
  for(const option of t.routes){
   const row=guide.root.getObjectByName('Guide paint · '+option.risk) as T.Mesh
   const a=row.geometry.attributes.position
   assert(a.array.every(Number.isFinite))
   assert(Math.abs(a.getZ(0)-t.pickup.z)<7)
   assert(row.geometry.drawRange.count>36*30)
   const last=row.geometry.drawRange.count-1
   assert(distance({x:a.getX(last),y:a.getY(last),z:a.getZ(last)},option.destination)<17)
  }
 }
 console.log('Maximum vegetation triangles per sampled endless stage',max)
 console.log('Minimum endless garden clearance',gap)
 assert(gap>=0)
})

test('Only the selected road supplies the next district and the connecting pickup paint',()=>{
 const env=createDownhill({...createEndlessTrack(),guidance:'full'})
 const current=stage(0),choice=current.routes[2],p=choice.nextPickup
 const districts=()=>env.root.children.filter(o=>o.userData.stage!==undefined)
 const frame=(index:number,x:number,position:V,extra:Partial<HUD>={})=>{
  env.apply({car:{p:position,q:{x:0,y:0,z:0,w:1},broken:[]},traffic:[],
   hud:{stage:index,stageX:x,targets:[],tick:10,...extra}} as unknown as Snapshot)
 }
 try{
  frame(0,0,current.pickup)
  assert.equal(districts().length,1)
  for(let i=0;i<150;i++)frame(0,0,choice.via[36],{nextX:p.x,locked:true})
  const [first,second]=districts()
  assert.equal(districts().length,2)
  assert.equal(second.userData.stageX,p.x)
  assert.equal(second.visible,false)
  frame(0,0,choice.destination,{nextX:p.x,locked:true})
  assert(second.visible)
  frame(1,p.x,choice.destination,{connector:choice.connector})
  assert(first.visible&&second.visible)
  const connector=env.root.getObjectByName('Connector · next pickup') as T.Mesh
  assert(connector.visible)
  const attr=connector.geometry.attributes.position
  const last=connector.geometry.drawRange.count-1
  assert(last>36*25)
  assert(Math.abs(attr.getY(0)-choice.destination.y)<.25)
  assert(Math.abs(attr.getY(last)-p.y)<.25)
  const next=stage(1,p.x)
  frame(1,p.x,next.routes[1].via[20])
  assert.equal(districts().length,1)
  assert.equal(districts()[0],second)
  assert.equal(first.parent,null)
  assert(!connector.visible)
  second.traverse(o=>{
   if(o instanceof T.Mesh)for(const attr of Object.values(o.geometry.attributes) as T.BufferAttribute[]){
    assert(attr.array.every(Number.isFinite),o.name)
   }
  })
 }finally{env.dispose()}
})
