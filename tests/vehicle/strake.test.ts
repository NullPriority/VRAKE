import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Box3, Mesh, Vector3} from 'three/webgpu'
import {createSedan, strake} from '../../src/art/vehicles'
import {linerRings,rim} from '../../src/art/vehicles/body'
import {center} from '../../src/art/vehicles/spec'
import type {Car} from '../../src/contracts'

function inspect(){
 const s=createSedan()
 const box=new Box3()
 let vertices=0,triangles=0,draws=0
 const pivots:Record<string,number[]>={}
 s.root.updateMatrixWorld(true)
 for(const [id,node] of Object.entries(s.parts))pivots[id]=node.position.toArray()
 s.root.traverseVisible(node=>{
  if(!(node instanceof Mesh))return
  draws++
  const g=node.geometry
  vertices+=g.attributes.position.count
  triangles+=g.index.count/3
  for(const i of g.index.array)assert.ok(i>=0&&i<g.attributes.position.count)
  for(const attr of Object.values(g.attributes) as {array:number[]}[]){
   assert.ok(attr.array.every(Number.isFinite))
  }
  box.expandByObject(node,true)
 })
 const facts={revision:s.revision,vertices,triangles,draws,nominal:strake.nominal,
   min:box.min.toArray(),max:box.max.toArray(),size:box.getSize(new Vector3()).toArray(),
   taxiSize:new Box3().setFromObject(s.root,true).getSize(new Vector3()).toArray(),pivots}
 s.dispose()
 return facts
}
test('generated bounds, pivots and geometry are deterministic and finite',()=>{
 const f=inspect()
 assert.deepEqual(f,inspect())
 assert.ok(f.size[0]>2&&f.size[0]<2.1)
 assert.ok(Math.abs(f.size[1]-1.46)<.002)
 assert.ok(f.size[2]>=4.5&&f.size[2]<4.61)
 assert.ok(f.draws<=40)
 for(const k of ['door_front_left','door_front_right','door_rear_left','door_rear_right','hood','trunk_lid','underbody','glass_rear_window','taxi_sign'])assert.ok(f.pivots[k])
 strake.wheels.forEach((k,i)=>assert.deepEqual(f.pivots['wheel_pose_'+k],center(i)))
 console.log('S4-GEOMETRY',JSON.stringify(f))
})
test('sampled tire vertices clear authored arch and inner sidewall at combined travel and steering',()=>{
 const s=createSedan()
 let minimumRoof=Infinity,minimumWall=Infinity,minimumEnd=Infinity,samples=0
 const p=new Vector3()
 for(let i=0;i<4;i++){
  const tag=strake.wheels[i]
  const pose=s.parts['wheel_pose_'+tag]
  const rotor=s.parts['wheel_'+tag] as Mesh
  const pos=rotor.geometry.attributes.position
  const liner=linerRings(center(i)[2])
  for(const travel of [-.058,0,.12]) for(const steer of (i<2?Array.from({length:17},(_,j)=>.58*(j-8)/8):[0])){
   pose.position.y=strake.tireRadius+travel
   pose.rotation.y=steer
   rotor.updateWorldMatrix(true,false)
   for(let j=0;j<pos.count;j++){
    p.fromBufferAttribute(pos,j).applyMatrix4(rotor.matrixWorld)
    const x=Math.abs(p.x), z=Math.abs(Math.abs(p.z)-1.35)
    // Compare against ring sections, including the folded hem at full steering.
    if(x<=.961){
     const k=Math.max(1,liner.findIndex(([r])=>r>=x))
     const [x0,h0]=liner[k-1],[x1,h1]=liner[k]
     const u=(x-x0)/(x1-x0)
     const h=h0+(h1-h0)*u
     const depth=rim-(k-1+u)*.01/(liner.length-1)
     const ceiling=.429+(h-.429)*Math.sqrt(Math.max(0,1-(z/depth)**2))
     minimumRoof=Math.min(minimumRoof,ceiling-p.y)
     minimumEnd=Math.min(minimumEnd,depth-z)
    }
    minimumWall=Math.min(minimumWall,x-.465)
    samples++
   }
  }
 }
 console.log('S4-CLEARANCE',JSON.stringify({samples,minimumRoof,minimumWall,minimumEnd}))
 assert.ok(minimumRoof>.002&&minimumWall>.002&&minimumEnd>.002)
 s.dispose()
})
test('damage binding reconstructs rest, follows corner state and never displaces worker wheel centers',()=>{
 const sedan=createSedan()
 const hood=(sedan.parts.hood as Mesh).geometry
 const rest=hood.attributes.position.array.slice()
 const wheels=strake.wheels.map((tag,i)=>({center:new Vector3(...center(i)),spin:-.733,steer:-.33,failed:i===0}))
 wheels[0].center.z+=.344
 const car={p:{x:7,y:8,z:9},q:{x:0,y:0,z:0,w:1},wheels,damage:[1,0,0,0]} as unknown as Car
 sedan.probe(.9)
 sedan.apply(car)
 const dent=hood.attributes.position.array.slice()
 assert.notDeepEqual(rest,dent)
 assert.ok(hood.attributes.normal.array.every(Number.isFinite))
 assert.ok(hood.boundingSphere&&Number.isFinite(hood.boundingSphere.radius))
 sedan.apply(car)
 assert.deepEqual(dent,hood.attributes.position.array)
 assert.deepEqual(sedan.parts.wheel_pose_fl.position,wheels[0].center)
 assert.equal(sedan.parts.wheel_pose_fl.rotation.y,-.33)
 assert.equal(sedan.parts.wheel_fl.rotation.x,-.733)
 assert.deepEqual(sedan.root.position.toArray(),[7,8,9])
 sedan.apply({...car,damage:[0,0,0,0]})
 assert.deepEqual(hood.attributes.position.array,rest)
 assert.equal(sedan.parts.taxi_sign.visible,false)
 sedan.taxi(true)
 assert.equal(sedan.parts.taxi_sign.visible,true)
 sedan.dispose()
})
test('solved carrier center moves its mount and same-side panel, even before a plastic event',()=>{
 const sedan=createSedan()
 const hood=(sedan.parts.hood as Mesh).geometry
 const pos=hood.attributes.position
 const original=pos.array.slice()
 const normals=hood.attributes.normal.array.slice()
 const rails=strake.wheels.map((_,i)=>({
  center:{x:i%2?.445:-.445,y:.55,z:i<2?-1.67:1.67},
  rest:0,compression:0
 }))
 const car={p:{x:0,y:0,z:0},q:{x:0,y:0,z:0,w:1},wheels:[],damage:[0,0,0,0],rails} as unknown as Car
 const mount=sedan.parts.socket_suspension_fr
 const start=mount.position.clone()
 rails[1].center={x:.439,y:.5517,z:-1.65}
 sedan.apply(car)
 assert.ok(mount.position.distanceTo(start.clone().add(new Vector3(-.006,.0017,.02)))<1e-8)
 let left=0,right=0
 for(let i=0;i<pos.count;i++){
  if(original[i*3]>.63)right=Math.max(right,pos.getZ(i)-original[i*3+2])
  if(original[i*3]<-.63)left=Math.max(left,Math.abs(pos.getZ(i)-original[i*3+2]))
 }
 assert.ok(Math.abs(right-.02)<1e-6)
 assert.equal(left,0)
 rails[1].center={x:.445,y:.55,z:-1.67}
 sedan.apply(car)
 assert.deepEqual(pos.array,original)
 assert.deepEqual(hood.attributes.normal.array,normals)
 sedan.dispose()
})
