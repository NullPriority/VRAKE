import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {Scatter} from '../../src/chaos/scatter'
import {stage} from '../../src/world/endless'
import {streetProps,type StreetProp} from '../../src/chaos/layout'
import {gates} from '../../src/urban/gates'
import {bake,makeShapes,streetArt} from '../../src/chaos/art'
import {StreetHits} from '../../src/chaos/contact'
import type {Car} from '../../src/contracts'
const hit=(row:StreetProp[],speed:number)=>{
 const p=row[Math.floor(row.length/2)]
 const car={speed,p:{x:p.x,y:p.y,z:p.z},q:{x:0,y:Math.sin(p.yaw/2),z:0,w:Math.cos(p.yaw/2)}} as Car
 const collision=new StreetHits(row)
 const paid=collision.step(car)
 assert.equal(car.speed,speed)
 assert.equal(collision.broken.length,3)
 assert.equal(collision.step(car),0)
 assert.equal(paid,speed<2.6?0:p.kind==='shutter'?54:p.kind==='hedge'?30:36)
}
test('Breakable garage and garden screens sit on their optional lines through mirrored districts',()=>{
 for(const theme of ['city','snow','dirt'] as const){
  for(const i of [0,2,3]){
   const s=stage(i,120,theme)
   const props=gates(s)
   for(const kind of ['hedge','shutter'] as const){
    const row=props.filter(p=>p.kind===kind)
    assert.equal(row.length,kind==='hedge'?11:7)
    hit(row,28)
    hit(row,1.5)
    // Each panel must be off the ordinary three driving lines.
    for(const p of row)for(const r of s.routes)for(const q of r.via){
     assert(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>6)
    }
   }
  }
 }
})
test('Alleys use the selected previous street and remain absent on a fresh district',()=>{
 const old=stage(0,-33)
 for(const r of old.routes){
  const x=r.nextPickup.x
  const selected={index:0,x:-33,id:r.id}
  const items=streetProps(1,x,'city',42,selected)
  const fence=items.filter(p=>p.kind==='fence')
  assert.equal(fence.length,5)
  assert.equal(streetProps(1,x,'city',42).filter(p=>p.kind==='fence').length,0)
  assert.equal(streetProps(1,x,'city',42,selected),items)
  const middle=fence[2]
  assert(r.shortcut!.some(q=>q.x===middle.x&&q.z===middle.z))
  hit(fence,22)
 }
})
test('Gate models share finite geometry and emit a bounded number of components',()=>{
 const shapes=makeShapes()
 for(const kind of ['fence','shutter','hedge'] as const){
  const pieces=streetArt(kind)
  assert(pieces.filter(p=>p.fly).length<=30)
  const g=bake(pieces,shapes)
  assert(g.index!.count/3<3000)
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
  g.dispose()
 }
 for(const g of Object.values(shapes))g.dispose()
})

test('Tilted street-contact pads follow both tangents and disappear with each broken object',()=>{
 const root=new T.Group(),fx=new Scatter(root)
 const car={p:{x:0,y:0,z:0},v:{x:0,y:0,z:-20}} as Car
 const bench={id:'seat',kind:'bench' as const,x:2,y:3,z:1,yaw:.27,r:1,dx:.1,dz:-.23}
 fx.sync([bench],[]);fx.update(.01,car,[],10)
 const shade=root.getObjectByName('Street shade') as T.InstancedMesh
 assert.equal(shade.count,5)
 const m=new T.Matrix4()
 for(let i=0;i<5;i++){
  shade.getMatrixAt(i,m)
  const p=new T.Vector3(.36,-.33,0).applyMatrix4(m)
  assert(Math.abs(p.y-(3.026+(p.x-2)*.1-(p.z-1)*.23))<.00001)
 }
 fx.update(.01,car,['seat'],11)
 assert.equal(shade.count,0)
 assert(!shade.visible)
 fx.dispose()
 assert.equal(root.children.length,0)
})
