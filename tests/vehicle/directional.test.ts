import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {BufferAttribute,Mesh,Vector3} from 'three/webgpu'
import {createSedan} from '../../src/art/vehicles'
import type {Car,Dent,V} from '../../src/contracts'
import {sections} from '../../src/vehicle-visual/sections'

const origin={x:0,y:0,z:0}
const doorHit=(z:number,slip=0):Dent=>({
 section:9,p:{x:.845,y:.65,z},n:{x:-1,y:0,z:0},
 shear:{x:0,y:0,z:slip},depth:.156,radius:.285
})
function frame(...dents:Dent[]){
 const levels=Array<number>(sections).fill(0)
 for(const d of dents)levels[d.section]=.78
 return {p:origin,q:{...origin,w:1},wheels:[],damage:[0,0,0,0],sections:levels,dents} as unknown as Car
}

function skin(mesh:Mesh){
 const {position,abrasion,uv}=mesh.geometry.attributes
 assert.ok(position instanceof BufferAttribute)
 const start=position.array.slice()
 const coords=uv?.array.slice()
 const delta=(i:number)=>new Vector3(position.getX(i)-start[i*3],position.getY(i)-start[3*i+1],position.getZ(i)-start[3*i+2])
 function near(p:V){
  let best=-1,distance=Infinity
  const point=new Vector3()
  for(let i=0;i<position.count;i++){
   point.fromArray(start,3*i).add(mesh.position)
   const d=point.distanceToSquared(p)
   if(d<distance){best=i;distance=d}
  }
  assert.ok(distance<.0025,mesh.name+' has no sample near '+JSON.stringify(p))
  return {index:best,delta:delta(best),wear:abrasion?.getX(best)}
 }
 return {position,abrasion,uv,coords,start,near}
}

test('moving the contact moves the dent and abrasion independently of section severity',()=>{
 const car=createSedan()
 try{
  const right=skin(car.parts.door_front_right as Mesh),left=skin(car.parts.door_front_left as Mesh)
  const a=doorHit(-.546),b=doorHit(-.04)
  car.apply(frame(a))
  const front=right.near(a.p)
  assert.ok(front.delta.x<-.112)
  assert.ok(front.wear>.17&&front.wear<.35)
  assert.equal(right.near(b.p).delta.length(),0)
  assert.equal(right.near(b.p).wear,0)
  car.apply(frame(b))
  assert.equal(right.near(a.p).delta.length(),0)
  assert.equal(right.near(a.p).wear,0)
  assert.ok(right.near(b.p).delta.x<-.11)
  assert.deepEqual(left.position.array,left.start)
  car.apply(frame(a,b))
  assert.deepEqual(right.near(a.p),front)
  assert.ok(right.near(b.p).delta.x<-.11)
  const version=right.position.version
  car.apply(structuredClone(frame(a,b)))
  assert.equal(right.position.version,version)
  // Removing an impression without changing the displayed panel value
  // must still refresh the geometry.
  car.apply(frame(b))
  assert.equal(right.near(a.p).delta.length(),0)
  car.apply(frame())
  assert.deepEqual(right.position.array,right.start)
  assert.deepEqual(right.uv.array,right.coords)
  assert.ok(right.abrasion.array.every(x=>x===0))
 }finally{car.dispose()}
})

test('normal tilts the crater and reversing slip reverses drag, the scrape trail and paint projection',()=>{
 const car=createSedan()
 try{
  const body=skin(car.parts.door_front_right as Mesh)
  const hit=doorHit(-.303)
  const ahead={...hit.p,z:hit.p.z-.236},behind={...hit.p,z:hit.p.z+.236}
  for(const dir of [1,-1]){
   car.apply(frame({...hit,n:{x:-.8,y:.6*dir,z:0}}))
   const {delta}=body.near(hit.p)
   assert.ok(delta.x<-.081&&delta.y*dir>.065)
  }
  car.apply(frame(doorHit(hit.p.z,1)))
  const forwardUV=body.uv.array.slice()
  assert.ok(body.near(hit.p).delta.z>.046)
  assert.ok(body.near(behind).wear>body.near(ahead).wear+.3)
  car.apply(frame(doorHit(hit.p.z,-1)))
  assert.ok(body.near(hit.p).delta.z<-.046)
  assert.ok(body.near(ahead).wear>body.near(behind).wear+.3)
  assert.notDeepEqual(body.uv.array,forwardUV)
 }finally{car.dispose()}
})

test('overlapping hits have bounded depth, survive a separate repair and keep wheels in place',()=>{
 const car=createSedan()
 try{
  const door=skin(car.parts.door_front_right as Mesh)
  const roof=skin(car.parts.roof as Mesh)
  const window=skin(car.parts.glass_rear_window as Mesh)
  const wheel=car.parts.wheel_pose_fr.position.clone()
  const top:Dent={section:17,p:{x:-.518,y:1.412,z:.175},n:{x:.6,y:-.8,z:0},
   shear:{x:0,y:0,z:.78},depth:.21,radius:.426}
  const back:Dent={section:14,p:{x:.127,y:1.256,z:1.155},n:{x:0,y:-.8,z:-.6},
   shear:origin,depth:.15,radius:.46}
  const a=doorHit(-.339)
  // The rear screen mesh also includes the fixed quarter panes, which
  // should retain their roof-rail deformation after a glass-only repair.
  car.apply(frame(top))
  const deformed=roof.position.array.slice()
  const quarter=window.position.array.slice()
  car.apply(frame(a))
  const one=door.near(a.p).delta.length()
  car.apply(frame(a,{...a,depth:.13},{...a,depth:.105},top,back))
  assert.ok(door.near(a.p).delta.length()<one*1.5)
  const roofImpact=roof.near(top.p).delta
  assert.ok(roofImpact.y<-.08&&roofImpact.x>.05)
  assert.ok(window.near(back.p).delta.z<-.06)
  car.apply(frame(top))
  assert.deepEqual(door.position.array,door.start)
  assert.deepEqual(window.position.array,quarter)
  assert.deepEqual(roof.position.array,deformed)
  assert.deepEqual(car.parts.wheel_pose_fr.position,wheel)
  car.apply(frame())
  assert.deepEqual(roof.position.array,roof.start)
  assert.deepEqual(window.position.array,window.start)
 }finally{car.dispose()}
})
