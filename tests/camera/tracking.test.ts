import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {PerspectiveCamera,Quaternion,Vector3} from 'three/webgpu'
import {Chase} from '../../src/camera'
import {daylight} from '../../src/dev/graphics/settings'
import {Adapter} from '../../src/input'
import {neutral} from '../../src/contracts'
import type {Car,Track} from '../../src/contracts'

const xAxis=new Vector3(1,0,0),up=new Vector3(0,1,0),forward=new Vector3(0,0,-1)
function rig(showcase=true,query='',width=1920,height=1080){
 Object.assign(globalThis,{innerWidth:width,innerHeight:height,location:{search:query}})
 const car:Car={
  p:new Vector3(),q:new Quaternion(),v:new Vector3(0,0,-30),omega:new Vector3(),speed:30,
  airborne:false,roof:false,damage:[0,0,0,0],severity:0,wreck:false,
  tools:{kick:true,clamp:true,trim:true},reverse:false,impacts:[],broken:[],
  wheels:[0,1,2,3].map(()=>({center:new Vector3(),steer:0,spin:0,contact:true,load:3000,failed:false}))
 }
 const track:Track={mode:'yard',showcase,cinematic:true,spawn:car,solids:[
  {id:'catch',kind:'wall',size:{x:1,y:1,z:1},p:{x:1,y:-8.5,z:-225},q:new Quaternion()}
 ]}
 const camera=new PerspectiveCamera(),chase=new Chase(camera)
 chase.track(track)
 chase.show(car,0,daylight,false)
 return {car,camera,chase,track}
}

test('Tracking shot is scoped to the launch showcase, with explicit camera overrides',()=>{
 assert.equal(rig(false).chase.info().view,'chase')
 assert.equal(rig().chase.info().view,'showcase')
 assert.equal(rig(true,'?camera=side').chase.info().view,'side')
 assert.equal(rig(true,'?camera=chase').chase.info().view,'chase')
 const {track,chase}=rig()
 chase.track({...track,cinematic:false})
 assert.equal(chase.info().view,'chase')
 Object.assign(globalThis,{location:{search:'?camera=cinematic'}})
 chase.track({...track,cinematic:false})
 assert.equal(chase.info().view,'showcase')
 chase.track({...track,mode:'fare'})
 assert.equal(chase.info().view,'chase')
})

// Deliberately vary the pitch, height and contact independently. This checks
// framing of a conservative sedan bounding box, not a physical stunt result.
for(const [hz,width,height] of [[30,1920,1080],[60,1440,900],[144,390,844]]){
 test(`Tracking keeps a level horizon, full silhouette and continuous pose at ${hz} Hz`,()=>{
  const {car,camera,chase}=rig(true,'',width,height)
  const prior=new Quaternion(),centre=new Vector3(),limit=new Vector3()
  let spin=0,zoom=0
  for(let i=1;i<=11*hz;i++){
   const d=30*i/hz,angle=Math.min(1,Math.max(0,(d-225)/50))*2*Math.PI
   const turn=new Quaternion().setFromAxisAngle(xAxis,angle)
   car.q=turn
   const rise=1.8*Math.abs(Math.sin(angle))
   centre.set(0,.53+rise-(d>225?9:Math.max(0,d-145)*9/80),-d)
   car.p=centre.clone().sub(new Vector3(0,.53,0).applyQuaternion(turn))
   car.airborne=d>134&&d<275
   car.roof=Math.cos(angle)<-.97
   if(d>=224&&d<226)car.impacts=[{id:'catch',point:car.p,direct:true,impulse:2000,speed:19}]
   else car.impacts=[]
   prior.copy(camera.quaternion)
   const fov=camera.fov
   chase.show(car,1/hz,daylight,false,Math.round(120*i/hz))
   spin=Math.max(spin,prior.angleTo(camera.quaternion)*hz)
   zoom=Math.max(zoom,Math.abs(fov-camera.fov)*hz)
   assert.ok(Math.abs(xAxis.clone().applyQuaternion(camera.quaternion).y)<1e-7)
   for(const x of [-1.03,1.03])for(const y of [-.04,1.55])for(const z of [-2.36,2.36]){
    limit.set(x,y,z).applyQuaternion(turn).add(car.p).project(camera)
    assert.ok(Math.max(Math.abs(limit.x),Math.abs(limit.y))<.97,`clip at ${d} m (${limit.x}, ${limit.y})`)
   }
   if(d===225){
    assert.ok(camera.position.x-centre.x>8)
    assert.ok(Math.abs(camera.position.z-centre.z)<4)
   }
  }
  assert.ok(spin<1.3,'peak angular rate '+spin)
  assert.ok(zoom<5,'peak FOV rate '+zoom)
  const pose=camera.matrixWorld.clone()
  chase.show(car,0,daylight,false,1320)
  assert.deepEqual(camera.matrixWorld.elements,pose.elements)
 })
}

test('Chase holds its bearing through a reversing roof strike and intermittent support',()=>{
 const {car,camera,chase}=rig(false)
 for(let i=1;i<=90;i++){
  car.q=new Quaternion().setFromAxisAngle(xAxis,2*Math.PI*i/90)
  car.omega.x=4.2
  car.airborne=i%7!==0
  car.roof=i>=41&&i<=48
  car.v.z=i>35&&i<75?12:-30
  car.p.z+=car.v.z/60
  chase.show(car,1/60,daylight,false,2*i)
  assert.ok(forward.clone().applyQuaternion(camera.quaternion).z<-.9)
  assert.ok(up.clone().applyQuaternion(camera.quaternion).y>.9)
 }
})

test('Mouse drag orbits without steering, holds while captured and eases back on release',()=>{
 const {camera,chase,car}=rig(false)
 const before=JSON.stringify(car),origin=camera.position.clone()
 let tick=0
 const show=()=>chase.show(car,1/60,daylight,false,tick+=2)
 chase.orbit.drag(.25,.16)
 for(let i=0;i<150;i++)show()
 assert.ok(camera.position.x<-4&&camera.position.y>origin.y+1)
 assert.ok(Math.abs(camera.position.z)<.01)
 const held=camera.position.clone()
 chase.orbit.release()
 for(let i=0;i<50;i++)show()
 assert.ok(camera.position.distanceTo(held)<.01)
 for(let i=0;i<160;i++){
  const q=camera.quaternion.clone()
  show()
  assert.ok(q.angleTo(camera.quaternion)<.085)
 }
 assert.ok(camera.position.distanceTo(origin)<.001)
 assert.equal(JSON.stringify(car),before)
})

test('Right stick orbits continuously past 360°, pauses, then recentres via the shortest arc',()=>{
 for(const hz of [30,60,144]){
  const {camera,chase,car}=rig(false)
  const origin=camera.position.clone()
  let rear=false,front=false
  for(let i=1;i<=2.25*hz;i++){
   const q=camera.quaternion.clone()
   chase.show(car,1/hz,daylight,false,i,undefined,{x:1,y:-.35})
   assert.ok(camera.position.y>.3)
   assert.ok(q.angleTo(camera.quaternion)*hz<5)
   if(camera.position.z<-5)front=true
   if(front&&camera.position.z>5)rear=true
  }
  assert.ok(front&&rear)
  const held=camera.position.clone()
  chase.show(car,0,daylight,false,Math.floor(2.25*hz),undefined,{x:-1,y:1})
  assert.ok(held.distanceTo(camera.position)<1e-9)
  for(let i=1;i<=4*hz;i++){
   chase.show(car,1/hz,daylight,false,3*hz+i)
   assert.ok(camera.position.z>3)
  }
  assert.ok(camera.position.distanceTo(origin)<.001)
 }
})

test('A descending flight raises the boom, compresses on contact and pushes FOV on a clean exit',()=>{
 const {car,chase,camera,track}=rig(false)
 chase.track({...track,showcase:false,mode:'fare',endless:true,cinematic:true})
 let high=0,swing=0,impact=0,peak=0,rest=0
 for(let i=0;i<260;i++){
  car.airborne=i>=30&&i<155
  car.p.z-=.48
  car.v.y=car.airborne?3.3-(i-30)*9.81/60:0
  car.p.y+=car.v.y/60
  car.flowBoost=i>=162&&i<189?{kind:'landing',strength:1-(i-162)/27}:undefined
  chase.show(car,1/60,daylight,false,2*i)
  if(i===28)rest=camera.fov
  if(car.airborne){
   high=Math.max(high,camera.position.y-car.p.y)
   swing=Math.max(swing,Math.abs(camera.position.x-car.p.x))
  }
  if(i>160)peak=Math.max(peak,camera.fov)
  impact=Math.max(impact,chase.info().landing)
  const center=new Vector3(car.p.x,car.p.y+.62,car.p.z).project(camera)
  assert(Math.abs(center.x)<.6&&Math.abs(center.y)<.8)
 }
 assert(high>4.6&&swing>2.8&&impact>.8&&peak>rest+3)
 assert(Math.abs(camera.fov-rest)<.3&&chase.info().drop<.01)
})

test('Stick release starts returning to chase within a tenth of a second',()=>{
 const {car,chase}=rig(false)
 for(let i=0;i<38;i++)chase.show(car,1/60,daylight,false,i,undefined,{x:.8,y:.3})
 const away=Math.abs(chase.orbit.yaw)
 for(let i=38;i<45;i++)chase.show(car,1/60,daylight,false,i,undefined,{x:0,y:0})
 assert(away>1&&Math.abs(chase.orbit.yaw)<away-.1)
 for(let i=45;i<115;i++)chase.show(car,1/60,daylight,false,i,undefined,{x:0,y:0})
 assert(Math.abs(chase.orbit.yaw)<.003&&Math.abs(chase.orbit.pitch)<.003)
})

test('Orbit responds to a tall barrier and a fresh run clears the previous offset',()=>{
 const {camera,chase,car,track}=rig(false)
 track.solids.push({id:'tower',kind:'wall',size:{x:.4,y:10,z:10},p:{x:-3,y:5,z:0},q:new Quaternion()})
 chase.track(track)
 chase.orbit.drag(.25,0)
 for(let i=0;i<80;i++){
  chase.show(car,1/60,daylight,false,i)
  assert.ok(camera.position.x>-2.8)
 }
 chase.track(track)
 chase.show(car,0,daylight,false)
 assert.equal(chase.orbit.weight,0)
 assert.ok(Math.abs(camera.position.x)<.001)
})

test('Standard right stick respects its dead zone and never enters recorded driving actions',()=>{
 const axes=[0,0,.06,-.03]
 const buttons=Array.from({length:17},()=>({pressed:false,value:0,touched:false}))
 const pad={id:'Camera test',mapping:'standard',connected:true,index:0,axes,buttons} as unknown as Gamepad
 const input=new Adapter(()=>true,()=>{})
 const read=()=>input.sample(1/60,false,input.choose([pad]))
 assert.deepEqual(read(),neutral())
 assert.deepEqual(input.look,{x:0,y:0})
 axes[2]=.85;axes[3]=-.42
 assert.deepEqual(read(),neutral())
 assert.ok(input.look.x>.7&&input.look.y<-.3)
 input.choose([])
 assert.deepEqual(input.look,{x:0,y:0})
})
