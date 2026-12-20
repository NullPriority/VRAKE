import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Quaternion} from 'three/webgpu'
import {Chase} from '../../src/camera'
import {daylight} from '../../src/dev/graphics/settings'
import type {Car,Track} from '../../src/contracts'

// A constant distance from the rendered pose must yield the same framing
// regardless of how worker replies and display frames happen to align.
function measure(cadence:number[],delayed:boolean){
 Object.assign(globalThis,{innerWidth:1920,innerHeight:1080})
 const car={p:new Vector3(),q:new Quaternion(),v:new Vector3(),omega:new Vector3(),speed:0,
   wheels:[],tools:{kick:true},impacts:[],airborne:false,roof:false,reverse:false} as unknown as Car
 const stationary=new Chase(new PerspectiveCamera()),moving=new Chase(new PerspectiveCamera())
 for(const rig of [stationary,moving])rig.track({mode:'yard',solids:[],spawn:car} as unknown as Track)
 let time=0,z=0,last=0,maxStep=0,maxOffset=0,held=0
 for(let i=0;i<420;i++){
  const dt=cadence[i%cadence.length]/1000
  time+=dt
  car.speed=Math.min(43,time*10)
  car.v.z=-car.speed
  const distance=time<4.3?time*time*5:43*(time-2.15)
  if(!delayed||i%17!==9)z=-distance
  else held++
  const at=(cam:Chase,position:number)=>{
   car.p.z=position
   cam.show(car,dt,daylight,false,i)
   return new Vector3(0,.65,position).project(cam.camera).y*540
  }
  const offset=at(moving,z)-at(stationary,0)
  maxStep=Math.max(maxStep,Math.abs(offset-last))
  maxOffset=Math.max(maxOffset,Math.abs(offset))
  last=offset
 }
 return {maxStep,maxOffset,held}
}
for(const [name,pattern,delayed] of [
 ['steady',[1000/60],false],['uneven',[8,17,11,32,9,25,14,19],false],
 ['late replies',[8,17,11,32,9,25,14,19],true]
] as const)test('Throttle framing: '+name,()=>{
 const result=measure([...pattern],delayed)
 console.log(name,result)
 assert.ok(result.maxStep<.2 && result.maxOffset<.5,JSON.stringify(result))
})
