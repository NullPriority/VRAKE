import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Quaternion} from 'three/webgpu'
import {Chase} from '../../src/camera'
import {daylight} from '../../src/dev/graphics/settings'
import type {Car,Service} from '../../src/contracts'
import {driverCut} from '../../src/camera/pickup'

for(const side of [-1,1] as const)for(const [innerWidth,innerHeight] of [[1440,810],[390,844]]){
 test('Driver, boarding and stable departure '+side+' '+innerWidth,()=>{
  Object.assign(globalThis,{innerWidth,innerHeight})
  const p=new Vector3(-32,47,72),q=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-.57)
  const world=(x:number,y:number,z:number)=>new Vector3(x,y,z).applyQuaternion(q).add(p)
  const car:Car={p,q,v:new Vector3(),omega:new Vector3(),speed:0,airborne:false,roof:false,wheels:[],damage:[0,0,0,0],severity:0,wreck:false,tools:{kick:true,clamp:true,trim:true},reverse:false,impacts:[],broken:[]}
  const door=world(1.31*side,0,.973),curb=world(6.45*side,.14,0)
  const service:Service={side,phase:'boarding',bay:1,rider:1,start:1870,name:'Passenger',duration:480,elapsed:0,seat:world(.388*side,.522,.677),door,curb,path:[curb,door]}
  const chase=new Chase(new PerspectiveCamera()),cam=chase.camera
  chase.track({mode:'fare',spawn:car,solids:[]})
  chase.show(car,0,daylight,false,1869)
  const start=cam.position.clone(),prior=cam.quaternion.clone()
  let last=0,peak=0,swing=0
  for(let i=0;i<=240;i++){
   const t=i/240
   service.elapsed=i*2
   chase.show(car,1/60,daylight,false,service.start+service.elapsed,service)
   const loc=cam.position.clone().sub(p).applyQuaternion(q.clone().invert())
   const angle=Math.atan2(loc.x,-loc.z)
   if(t>=.54&&t<.974){
    const step=Math.atan2(Math.sin(angle-last),Math.cos(angle-last))
    assert.ok(step>-.01,'clockwise '+step);swing+=step
   }
   if(i>0&&!(t>=driverCut&&t-1/240<driverCut))peak=Math.max(peak,prior.angleTo(cam.quaternion))
   last=angle;prior.copy(cam.quaternion)
   if(i===19||i===115){
    const centre=(i===19?world(-.34,1.187,-.084):world(1.28*side,1.05,.947)).project(cam)
    assert.ok(Math.abs(centre.x)<.66&&Math.abs(centre.y)<.63,'subject in frame')
   }
  }
  assert.ok(swing>.80,'sweep arc '+swing)
  assert.ok(peak<.145,'smooth between cuts '+peak)
  assert.ok(cam.position.distanceTo(start)<.015,'restored before launch')
  chase.show(car,1/60,daylight,false,2351)
  assert.ok(cam.position.distanceTo(start)<.015)
 })
}
import {Motion} from '../../src/interpolation'
import {Run} from '../../src/run'
import {HZ} from '../../src/contracts'

test('Fractional pickup motion is display-only, bounded by snapshots of the same service',async()=>{
 const run=await Run.start('yard')
 try{
  const m=new Motion(),a=structuredClone(run.frame)
  const p=new Vector3()
  a.hud.service={phase:'boarding',start:1,duration:480,elapsed:101,seat:p,curb:p,door:p,bay:2,name:'Test',path:[p,p],side:1,rider:1}
  const b=structuredClone(a)
  b.hud.tick++
  b.hud.service!.elapsed++
  const sample=()=>{m.reset(a);m.push(b);return m.sample(.5/HZ,b).hud.service?.elapsed}
  const elapsed=sample()
  assert.ok(elapsed&&elapsed>101&&elapsed<102)
  assert.equal(a.hud.service.elapsed,101)
  assert.equal(b.hud.service!.elapsed,102)
  b.hud.service!.phase='alighting'
  assert.equal(sample(),101)
  b.hud.service!.phase='boarding'
  b.hud.service!.start=3
  assert.equal(sample(),101)
  b.hud.service=undefined
  assert.equal(sample(),101)
 }finally{run.dispose()}
})
