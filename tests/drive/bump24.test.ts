import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {createYard} from '../../src/yard'
import {createPhysics} from '../../src/sim'
import {neutral} from '../../src/contracts'
import {edgeSpring} from '../../src/sim/bump'
import {bake} from '../../src/plateau/geo/ribbon'
import type {PlateauRoad} from '../../src/plateau/geometry'

async function cross(speed:number,side:number){
 const track=createYard()
 track.mode='fare';track.endless=track.plateau=true;track.drivetrain='rwd'
 const sections=Array.from({length:108},(_,i)=>({s:i*2,p:{x:0,y:0,z:20-i*2},right:{x:1,y:0,z:0},width:23,drive:8,shop:false,leftWall:true,rightWall:true}))
 const f={id:'street',sections,branch:'safe',type:'main',decks:[]} as unknown as PlateauRoad
 bake(f,'city')
 assert.equal(f.sections[34].rise?.[0],.174)
 assert.equal(f.sections[0].rise?.[1],0)
 track.solids=f.solids!.filter(s=>s.id.endsWith('/deck'))
 const sim=await createPhysics(track)
 try{
  let c=sim.read(),up=0,free=0,peak=-1,settle=0,hit=0
  for(let t=0;t<600&&c.speed<speed;t++)c=sim.step({...neutral(),throttle:1},[])
  for(let t=0;t<320&&Math.abs(c.p.x)<10;t++){
   c=sim.step({...neutral(),steer:Math.abs(c.p.x)<2?.72*side:0},[])
   if(Math.abs(c.p.x)>2){
    up=Math.max(up,c.v.y)
    peak=Math.max(peak,c.p.y)
    if(!hit&&c.v.y>.1)hit=t
    if(hit&&Math.abs(c.v.y)>.08)settle=t-hit
    free=Math.max(free,c.wheels.filter(w=>!w.contact).length)
   }
  }
  return {speed,side,up,peak,free,settle,x:c.p.x}
 }finally{sim.dispose()}
}
test('The beveled curb loads the secondary spring in either direction and returns to a stable ride',async()=>{
 for(const side of [-1,1]){
  const slow=await cross(9,side),medium=await cross(16,side),fast=await cross(22,side),high=await cross(27,side)
  console.log({slow,medium,fast,high})
  assert(slow.free===0&&slow.up<.38)
  assert(medium.up>slow.up&&medium.up<fast.up)
  // The same R23 input peaked at 1.27–1.28 m/s and .312–.313 m.
  assert(fast.up>1.5&&fast.up<1.72&&fast.peak>.36&&fast.peak<.43)
  assert(fast.free>=2&&fast.x*side>=10&&fast.settle<115)
  assert(high.up<1.86&&high.peak<.46&&high.settle<115)
 }
})

test('Edge pressure is local, time limited and cannot push a wheel in extension',()=>{
 const state={}
 assert.equal(edgeSpring(state,0,100,.98,5,.25,500),0)
 assert.equal(edgeSpring(state,0,101,.82,5,.25,80),0)
 assert(edgeSpring(state,0,102,.82,5,.25,500)>0)
 assert.equal(edgeSpring(state,1,103,1,0,.25,500),0)
 assert(edgeSpring(state,0,106,1,0,.25,500)>0)
 assert(edgeSpring(state,0,140,1,-1,.33,500)<0)
 assert.equal(edgeSpring(state,0,170,1,-1,.33,500),0)
})
