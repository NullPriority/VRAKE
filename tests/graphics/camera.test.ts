import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {PerspectiveCamera,Quaternion,Vector3} from 'three/webgpu'
import {Chase,Damper} from '../../src/camera'
import {daylight} from '../../src/dev/graphics/settings'
import type {Car,Track} from '../../src/contracts'

Object.assign(globalThis,{innerWidth:1440,innerHeight:900})
const up=new Vector3(0,1,0),forward=new Vector3(0,0,-1)
function vehicle():Car{
 return {
  p:{x:0,y:0,z:0},q:new Quaternion(),v:{x:0,y:0,z:-27},omega:{x:0,y:0,z:0},
  speed:27,airborne:false,roof:false,wheels:[{center:{x:0,y:.375,z:0},steer:0,spin:0,contact:true,load:3000,failed:false}],
  damage:[0,0,0,0],severity:0,wreck:false,tools:{kick:true,clamp:true,trim:true},reverse:false,impacts:[],broken:[]
 }
}
function rig(){
 const car=vehicle(),camera=new PerspectiveCamera()
 const chase=new Chase(camera)
 const track:Track={mode:'yard',spawn:car,solids:[]}
 chase.track(track)
 chase.show(car,0,daylight,false,0)
 return {car,camera,chase,track}
}
test('A fixed goal has the same damped response at 30, 60 and 144 Hz',()=>{
 const samples=[30,60,144].map(hz=>{
  const p=new Damper()
  for(let i=0;i<hz/6;i++)p.step(1,1/hz,14)
  return p.value
 })
 assert.ok(Math.max(...samples)-Math.min(...samples)<1e-12)
})
test('Launch, upside-down air control, touchdown and braking keep the horizon stable',()=>{
 const {car,camera,chase}=rig()
 const previous=new Quaternion(),p=new Vector3()
 let maxRotation=0,maxRise=0
 for(let i=1;i<=180;i++){
  previous.copy(camera.quaternion);p.copy(camera.position)
  car.airborne=i<120
  const theta=i<120?i*Math.PI/60:0
  const q=new Quaternion().setFromAxisAngle(forward,theta)
  car.q=q;car.v.y=i<120?9.81*(1-i/60):0
  car.p={x:0,y:i<120?4.905*(i/60)*(2-i/60):0,z:-27*i/60}
  if(i===120)car.impacts=[{id:'floor',point:car.p,speed:11,impulse:1000,direct:true}]
  else car.impacts=[]
  chase.show(car,1/60,daylight,false,i*2)
  maxRotation=Math.max(maxRotation,previous.angleTo(camera.quaternion))
  maxRise=Math.max(maxRise,Math.abs(camera.position.y-p.y))
  assert.ok(up.clone().applyQuaternion(camera.quaternion).y>.88)
 }
 assert.ok(maxRotation<.035,'per-frame angular discontinuity '+maxRotation)
 assert.ok(maxRise<.28,'per-frame lift discontinuity '+maxRise)
})
test('Handbrake countersteer and grade changes do not spin the camera or pump the lens',()=>{
 const {car,camera,chase}=rig()
 const previous=new Quaternion()
 let maxRotation=0,maxFov=0
 for(let i=1;i<=300;i++){
  previous.copy(camera.quaternion)
  const fov=camera.fov,theta=Math.sin(i/21)*.74
  car.q=new Quaternion().setFromAxisAngle(up,theta).multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),i%100>50?.1:-.04))
  car.omega.y=Math.cos(i/21)*1.8
  car.wheels[0].steer=i%9>4?.22:-.25
  car.p.z-=.38
  if(i===40)car.tools.kick=false
  chase.show(car,1/60,daylight,false,i*2)
  maxRotation=Math.max(maxRotation,previous.angleTo(camera.quaternion))
  maxFov=Math.max(maxFov,Math.abs(fov-camera.fov))
 }
 assert.ok(maxRotation<.075,'countersteer step '+maxRotation)
 assert.ok(maxFov<.75,'FOV step '+maxFov)
 const fixed=camera.matrixWorld.clone()
 chase.show(car,0,daylight,false,600)
 assert.deepEqual(camera.matrixWorld.elements,fixed.elements)
})
test('A low rail passing through the sightline lifts progressively',()=>{
 const {car,camera,chase,track}=rig()
 track.solids.push({p:{x:0,y:.82,z:0},q:new Quaternion(),kind:'wall',size:{x:3,y:1.64,z:.3},id:'rail'})
 car.p.z=6
 chase.track(track)
 let maxY=0
 for(let i=0;i<90;i++){
  const y=camera.position.y
  car.p.z-=.2
  chase.show(car,1/60,daylight,false,i)
  if(i)maxY=Math.max(maxY,Math.abs(camera.position.y-y))
 }
 assert.ok(maxY<.1,'rail avoidance step '+maxY)
})
