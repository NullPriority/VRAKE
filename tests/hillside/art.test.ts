import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {plateauJobs} from '../../src/plateau/art'
import {buildPlateau,type PlateauRoad} from '../../src/plateau/geometry'
import {hairpins} from '../../src/plateau/art/forks'
import {Field} from '../../src/plateau/art/terrain'
import {surfaces} from '../../src/art/world/modules/surfacing'
import {frontageMaterial} from '../../src/art/world/endless/frontage'
import {ground} from '../../src/surfaces'

test('Hairpin gates require a sustained fold instead of a sharp local merge',()=>{
 const path=(degrees:number[])=>degrees.map((angle,i)=>{
  const yaw=angle*Math.PI/180
  return {s:i*4,right:{x:Math.cos(yaw),z:Math.sin(yaw),y:0}}
 }) as PlateauRoad['sections']
 assert.equal(hairpins(path([0,18,36,54,36,18,0,-18,-36,-54,-36,-18,0])).length,0)
 const turns=hairpins(path([0,21,42,63,84,105,126,147,168,180,180,180,159,138,117,96,75,54,33,12,0]))
 assert.equal(turns.length,2)
 assert(turns[0].angle>3&&turns[1].angle< -3)
 for(const theme of ['city','dirt','snow'] as const){
  const s=buildPlateau(0,0,theme,42)
  const roads=s.features as PlateauRoad[]
  for(const f of roads)for(const h of hairpins(f.sections)){
   assert(h.end<f.sections.at(-1)!.s)
   assert(Math.abs(h.angle)>2*Math.PI/3)
  }
 }
})

test('Terrain is cut below every branch of the active roads, including folded and mirrored sections',()=>{
 for(const theme of ['city','dirt','snow'] as const)for(const index of [0,1,17]){
  const s=buildPlateau(index,index*18,theme,42+index),f=new Field(s)
  for(const street of s.features as PlateauRoad[])f.cut(street)
  f.grade()
  for(const street of s.features as PlateauRoad[])for(const m of street.sections){
   assert(f.at(m.p.x,m.p.z)<m.p.y)
   assert(!f.free(m.p.x,m.p.z,1))
  }
 }
})
test('Successive sections have a common boundary grade despite translating from one stop to the next',()=>{
 const a=buildPlateau(0,0,'city',42)
 const b=buildPlateau(1,a.routes[0].nextPickup.x,'city',42)
 const fields=[a,b].map(s=>{
  const f=new Field(s)
  for(const road of s.features as PlateauRoad[])f.cut(road)
  f.grade()
  return f
 })
 for(let dx=-250;dx<250;dx+=2.5){
  const z=b.pickup.z+24
  assert(Math.abs(fields[0].at(dx,z)-fields[1].at(dx,z))<1e-7)
 }
})
test('Rendering a district preserves the bake and uses finite batches with UVs for every material family',()=>{
 const r=new T.Group(),s=buildPlateau(0,0,'snow',42)
 const old=JSON.stringify(s)
 const jobs=plateauJobs(s,r,surfaces(),ground(),frontageMaterial())
 let worst=0
 for(const job of jobs){
  const start=performance.now();job()
  worst=Math.max(worst,performance.now()-start)
 }
 assert.equal(JSON.stringify(s)===old,true)
 let calls=0,tris=0
 const rows:Record<string,number>={}
 r.traverse(obj=>{
  if(!(obj instanceof T.Mesh))return
  const pos=obj.geometry.getAttribute('position')
  assert(pos&&pos.count>0&&pos.array.every(Number.isFinite))
  if(obj.name==='Coated ribbon'){
   for(const key of ['uv','uv1']){
    const uv:T.BufferAttribute=obj.geometry.getAttribute(key)
    assert(uv&&uv.count===pos.count&&uv.array.every(Number.isFinite))
   }
  }
  const count=(obj.geometry.index?.count??pos.count)/3
  calls++;tris+=count
  rows[obj.name]=(rows[obj.name]??0)+count
 })
 console.log({calls,tris,worst,rows})
 assert(calls>30&&calls<350)
 assert(tris>30000&&tris<800000)
})
