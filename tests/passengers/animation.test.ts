import * as T from 'three/webgpu'
import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Run} from '../../src/run'
import {neutral} from '../../src/contracts'
import {createPassengers} from '../../src/passengers/animation'
import {doorFraction,handle,hinge,swing} from '../../src/passengers/door'
import type {Sedan} from '../../src/assets'

for(const endless of [false,true])test('Service contact and seated poses · '+(endless?'endless right':'practice left'),async()=>{
 const run=await Run.start('fare',0,endless)
 const scene=new T.Scene()
 let door=0
 const passengers=createPassengers(scene,{door:(_side,angle)=>{door=angle}} as Sedan)
 const side=endless?1:-1
 const model=scene.getObjectByName('passenger-Nori')!
 const joint=(name:string,p=new T.Vector3())=>model.getObjectByName(name)!.localToWorld(p)
 let gap=0,step=0,clear=Infinity,feet=0,walking=0,active=0
 const last=new T.Vector3()
 try{
  for(let i=0;i<=541;i++){
   // Endless boarding begins in the initial frame. Capture its first
   // pose as well as all the subsequent 120 Hz input steps.
   const frame=i?run.step(neutral()):run.frame
   passengers.apply(frame)
   scene.updateMatrixWorld(true)
   const service=frame.hud.service
   const inBody=(v:T.Vector3)=>v.sub(frame.car.p).applyQuaternion(new T.Quaternion().copy(frame.car.q).invert())
   if(!service)continue
   assert.equal(service.side,side)
   const t=service.elapsed/service.duration
   assert(Math.abs(door-doorFraction(t))<1e-7)
   const hips=joint('hips')
   assert(Number.isFinite(hips.x+hips.y+hips.z))
   if(active++)step=Math.max(step,last.distanceTo(hips))
   last.copy(hips)
   if(t>.13&&t<.39){
    walking++
    const y=Math.min(joint('left.foot').y,joint('right.foot').y)-service.door.y
    if(Math.abs(y-.053)<.009)feet++
   }
   if(t>=.4&&t<=.53){
    const palm=inBody(joint(side===1?'right.hand':'left.hand',new T.Vector3(0,-.079,0)))
    const point=handle(side,doorFraction(t))
    gap=Math.max(gap,palm.distanceTo(point))
   }
   if(t>=.57&&t<.71){
    const head=inBody(joint('head',new T.Vector3(0,.172,0)))
    const local=head.sub(hinge(side)).applyAxisAngle(T.Object3D.DEFAULT_UP,-swing*door*side)
    clear=Math.min(clear,Math.abs(local.x))
   }
  }
  const hipDistance=joint('hips').sub(run.frame.car.p).applyQuaternion(new T.Quaternion().copy(run.frame.car.q).invert()).distanceTo(new T.Vector3(.388*side,.522,.677))
  console.log({active,step,gap,clear,feet,walking,hipDistance})
  assert.equal(door,0)
  assert.equal(run.frame.hud.rider,0)
  assert(active===480&&step<.05&&gap<.01&&clear>.19&&feet>=walking*.91&&hipDistance<.001)
 }finally{
  passengers.dispose()
  assert(!scene.children.length)
  run.dispose()
 }
})
