import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Adapter} from '../../src/input'
import {createYard} from '../../src/yard'
import {createPhysics} from '../../src/sim'
import {neutral} from '../../src/contracts'
import {bake} from '../../src/plateau/geo/ribbon'
import type {PlateauRoad} from '../../src/plateau/geometry'

test('alternate handbrake, reassignment and conflict swap',()=>{
 const input=new Adapter(()=>true,()=>{}),b=input.bindings
 for(const key of ['KeyX','Space']){
  input.press(key);assert(input.sample(.01,false,null).handbrake)
  input.up(key);assert(!input.sample(.01,false,null).handbrake)
 }
 b.start(3,false);b.key('KeyV')
 input.press('KeyX');assert(!input.sample(.01,false,null).handbrake)
 input.press('KeyV');assert(input.sample(.01,false,null).handbrake)
 b.start(2,true);b.pad(1);assert(b.pending);b.pad(0);b.pad(1)
 assert.equal(b.mask(1),4);assert.equal(b.mask(4),1)
 b.reset()
})
async function cross(speed:number){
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
  let c=sim.read(),up=0,free=0
  for(let t=0;t<600&&c.speed<speed;t++)c=sim.step({...neutral(),throttle:1},[])
  for(let t=0;t<320&&Math.abs(c.p.x)<8;t++){
   c=sim.step({...neutral(),steer:Math.abs(c.p.x)<2?.72:0},[])
   if(Math.abs(c.p.x)>2){
    up=Math.max(up,c.v.y)
    free=Math.max(free,c.wheels.filter(w=>!w.contact).length)
   }
  }
  return {speed,up,free,x:c.p.x}
 }finally{sim.dispose()}
}
test('the sloped lip lifts the chassis without blocking the street',async()=>{
 const slow=await cross(9),fast=await cross(22)
 console.log({slow,fast})
 assert(fast.up>slow.up*2&&fast.free>=2&&slow.free===0&&Math.abs(fast.x)>6)
})
async function release(hold:number){
 const track=createYard()
 track.mode='fare';track.endless=track.plateau=true;track.drivetrain='rwd'
 track.solids=track.solids.filter(s=>s.id==='testbed');track.solids[0].size.x=300
 const sim=await createPhysics(track)
 try{
  let c=sim.read(),peak=0
  for(let t=0;t<540&&c.speed<17;t++)c=sim.step({...neutral(),throttle:1},[])
  for(let t=0;t<200;t++){
   const handbrake=t>=55&&t<55+hold
   c=sim.step({...neutral(),handbrake,steer:t<74?.72:Math.max(-1,Math.min(1,-(c.drift?.slip??0)*.035+c.omega.y*.22)),throttle:t<74?.62:.28},[])
   if(handbrake)assert.deepEqual(c.wheels.map(w=>!!w.locked),[false,false,true,true])
   peak=Math.max(peak,Math.abs(c.drift?.slip??0))
  }
  return {hold,peak,final:Math.abs(c.drift?.slip??0),yaw:Math.abs(c.omega.y)}
 }finally{sim.dispose()}
}
test('release while unwinding allows the rear pair to grip again',async()=>{
 const tap=await release(19),held=await release(65)
 console.log({tap,held})
 assert(tap.peak>10&&tap.final<2&&tap.yaw<.1&&held.final>30)
})
