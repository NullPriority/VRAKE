import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decodeMara} from '../../src/drivers/mara'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import type {Service} from '../../src/contracts'
import {createDriver,DRIVERS} from '../../src/drivers'
import {beckon} from '../../src/drivers/beckon'
decodeMara(Uint8Array.from(gunzipSync(readFileSync('public/drivers/mara.bin'))).buffer)
const ride=(side:1|-1,elapsed:number)=>({phase:'boarding',duration:480,elapsed,side} as Service)
test('Eight unique cue envelopes with a smooth release and no alighting gesture',()=>{
 const paths=DRIVERS.map((_,i)=>{
  const path=Array.from({length:481},(_,t)=>beckon(i,ride(1,t)))
  for(const [index,p] of path.entries()){
   assert.equal(p.lift,beckon(i,ride(-1,index)).lift)
   if(index>236)assert.equal(p.e+p.look+p.lift,0)
   if(index>0)assert(Math.abs(p.invite-path[index-1].invite)<.1)
  }
  assert.equal(beckon(i,{...ride(1,67),phase:'alighting'}).e,0)
  assert.equal(beckon(i).e,0)
  assert(path.some(x=>x.look>.95&&x.e>.95&&x.invite>.79))
  return path.map(p=>p.invite.toFixed(2)).join('/')
 })
 assert.equal(new Set(paths).size,8)
})
test('Both wrists articulate independently inside the cabin and settle back at the wheel',()=>{
 for(const [i,d] of DRIVERS.entries()){
  const model=createDriver(i)
  const mesh=model.root.children.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh
  const hands=['left','right'].map(key=>model.root.getObjectByName(key+' wrist')!)
  const box=new T.Box3()
  const pos=new T.Vector3()
  for(const side of [-1,1] as const){
   const [active,other]=side<0?hands:[hands[1],hands[0]]
   const held=other.getWorldPosition(new T.Vector3())
   for(let tick=0;tick<=240;tick+=4){
    model.update(tick/120,'idle',0,ride(side,tick))
    model.root.updateMatrixWorld(true)
    const palm=active.getWorldPosition(new T.Vector3())
    if(tick===88)assert(palm.y>1.09,d.name+' beckons')
    if(tick>=236)assert(palm.y<.975)
    assert(other.getWorldPosition(pos).distanceTo(held)<.064,d.name+' keeps the other hand steady')
    for(let k=0;k<mesh.geometry.attributes.position.count;k+=4){
     mesh.getVertexPosition(k,pos).applyMatrix4(mesh.matrixWorld)
     box.expandByPoint(pos)
    }
   }
  }
  console.log(d.name,box.min.toArray().map(v=>v.toFixed(3)),box.max.toArray().map(v=>v.toFixed(3)))
  assert(box.min.x>-.69&&box.max.x<.05,d.name+' clears the glass and center console')
  assert(box.min.y>.55&&box.max.y<1.415&&box.min.z>-.85&&box.max.z<.19)
  model.dispose()
 }
})

test('Silhouettes visibly separate the wag, two-finger salute and uppercut',()=>{
 const profile=(i:number)=>{
  const model=createDriver(i)
  model.update(.82,'idle',0,ride(1,98))
  const angle=(name:string)=>model.root.getObjectByName('right '+name)!.rotation.x
  const out=[angle('index'),angle('middle'),angle('knuckles')]
  model.dispose()
  return out
 }
 const gus=profile(1),pip=profile(6),brick=profile(5)
 assert(gus[0]<.16&&gus[1]>.8&&gus[2]>.8)
 assert(pip[0]<.3&&pip[1]<.3&&pip[2]>.7)
 assert(brick.every(a=>a>.9))
})
