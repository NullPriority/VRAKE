import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {PerspectiveCamera,Quaternion,Vector3} from 'three/webgpu'
import {Chase} from '../../src/camera'
import {daylight,serialize,parse,builtins} from '../../src/dev/graphics/settings'
import type {Car,Service} from '../../src/contracts'

Object.assign(globalThis,{innerWidth:1440,innerHeight:900})
for(const phase of ['boarding','alighting'] as const)for(const side of [-1,1] as const){
 test(phase+' shot frames the opened door and clears for departure at side '+side,()=>{
  const cam=new PerspectiveCamera(),camera=new Chase(cam),p={x:9,y:12,z:8}
  const car:Car={
   p,q:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.87),v:{x:0,y:0,z:0},omega:{x:0,y:0,z:0},
   speed:0,airborne:false,roof:false,wheels:[],damage:[0,0,0,0],severity:0,wreck:false,
   tools:{kick:true,clamp:true,trim:true},reverse:false,impacts:[],broken:[]
  }
  const world=(x:number,y:number,z:number)=>new Vector3(side*x,y,z).applyQuaternion(car.q).add(p)
  const service:Service={side,phase,bay:1,rider:1,start:1,name:'Diagnostic',duration:480,elapsed:0,
   seat:world(.388,.522,.677),door:world(1.31,0,.973),curb:world(4.65,.14,.7),path:[]}
  camera.track({mode:'fare',spawn:car,solids:[]})
  camera.show(car,0,daylight,false,0)
  const start=cam.position.clone()
  const before=new Quaternion()
  let peak=0
  for(let i=1;i<=280;i++){
   service.elapsed=2*i
   before.copy(cam.quaternion)
   camera.show(car,1/60,daylight,false,2*i,i<=240?service:undefined)
   peak=Math.max(peak,before.angleTo(cam.quaternion))
   if(i===120){
    for(const point of [world(1.31,1.76,.973),world(1.31,0,.973),world(.805,.64,.175)]){
     const projected=point.project(cam)
     assert.ok(Math.abs(projected.x)<.86&&Math.abs(projected.y)<.86,'head, feet and hinge in frame')
    }
    assert.ok(cam.position.distanceTo(world(4.0,1.43,2.45))<.43)
    const paused=cam.matrixWorld.clone()
    camera.show(car,0,daylight,false,2*i,service)
    assert.deepEqual(cam.matrixWorld.elements,paused.elements)
   }
  }
  assert.ok(peak<.08,'peak angle per 60 Hz frame '+peak)
  assert.ok(cam.position.distanceTo(start)<.01)
 })
}
test('Tidebreak afternoon and Clear Noon remain portable presets',()=>{
 for(const name of ['Tidebreak Daylight','Clear Noon']){
  const s=builtins[name]
  assert.deepEqual(parse(JSON.stringify(serialize(s,name))).settings,s)
 }
})
test('Unloading an old taxi district preserves the boom and controller framing',()=>{
 const camera=new Chase(new PerspectiveCamera())
 const track={mode:'fare' as const,spawn:{p:{x:0,y:0,z:0},q:new Quaternion()},solids:[],endless:true}
 camera.track(track)
 const frozen=camera.camera.matrixWorld.clone()
 for(let i=1;i<=7;i++)camera.stream(i)
 camera.stream(2)
 assert.deepEqual(camera.camera.matrixWorld.elements,frozen.elements)
})
