import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import type {Snapshot,Track} from '../../src/contracts'
import {stage} from '../../src/world/endless'
import {carrierStage,transportRun} from '../../src/urban/carrier'
import {createCarrierArt} from '../../src/urban/carrierArt'
import {drive} from './probe'

test('A continuous upper viaduct, Red catchment below and across to a paved Yellow receiver',()=>{
 for(const theme of ['city','dirt','snow'] as const)for(const i of [0,1,2,3,8,29]){
  const s=stage(i,i*71,theme),r=s.features!.find(f=>f.id==='transfer')!
  const landing=r.landing!,lip=r.launch!
  assert(lip.y-landing.y>10&&lip.y-landing.y<19)
  assert(landing.z<lip.z)
  const position=s.pickup.z-landing.z
  const m=s.crossings.find(c=>c.branch==='stunt')!.pieces.find(m=>m.station<=position&&m.endStation>=position)!
  const u=(position-m.station)/6
  assert(Math.abs(landing.x-(m.a.x+(m.b.x-m.a.x)*u))<(m.widthA+(m.widthB-m.widthA)*u)/2-1)
  const lower=s.pieces.find(m=>m.branch==='fast'&&!m.plaza&&!m.crossing&&m.station===420)!
  assert((lower.a.x-lip.x)*(lower.a.x-landing.x)<0)
  const decks=r.decks.filter(d=>!d.visualOnly)
  assert.equal(decks.length,2)
  for(const {points} of decks)for(let n=0;n<points.length;n+=3){
   const a=points[n],b=points[n+1],c=points[n+2]
   const y=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)
   assert(y>0,'upward-faced triangle with area')
   assert(Number.isFinite(a.y+b.y+c.y))
  }
  assert(!s.solids.some(o=>o.family==='facade'&&Math.hypot(o.p.x-r.guide[0].x,o.p.z-r.guide[0].z)<4))
 }
})

test('The transporter follows the seed on mirrored streets and renders the solved pose in one batch',()=>{
 const s=stage(8,-313,'snow')
 const track:Track={mode:'fare',endless:true,solids:s.solids,spawn:{p:s.pickup,q:{x:0,y:0,z:0,w:1}}}
 const root=new T.Group(),art=createCarrierArt(root,track)
 const lane=transportRun(s,42)
 const truck=carrierStage(s.solids,42,s.theme)!
 assert.notDeepEqual(transportRun(s,43)(1200),truck(1200))
 assert.deepEqual(lane(3600),lane(7200))
 assert(lane(600).p.z-lane(3600).p.z>13)
 for(const tick of [0,250,1500,1980]){
  const pose=truck(tick)
  assert.deepEqual(pose,lane(tick))
  art.update({car:{carrier:pose}} as Snapshot)
  assert.equal(root.children.length,1)
  const m=root.children[0] as T.Mesh
  assert(m.geometry.attributes.position.count>500)
  assert(m.position.distanceTo(pose.p)<1e-6)
  assert.equal(m.quaternion.w,pose.q.w)
 }
 art.dispose()
 assert(!root.children.length)
})

test('Real player controls take off the moving loading bed and land on Blue',async()=>{
 const {samples,flight,rise,impulses,landing}=await drive(42)
 assert(samples.some(s=>s.air&&s.station<210&&s.truckSpeed>.2))
 assert(flight>180&&rise>5&&impulses>0)
 assert.equal(landing?.grade,'Clean')
})
