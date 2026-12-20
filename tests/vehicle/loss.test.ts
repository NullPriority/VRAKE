import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import {Mesh,Quaternion,Scene,Vector3} from 'three/webgpu'
import {createSedan} from '../../src/art/vehicles'
import {neutral} from '../../src/contracts'
import {createPhysics} from '../../src/sim'
import {createYard} from '../../src/yard'

test('R05 physical rail release transfers only rim and tire to a world-space pose; retry reconstructs all bindings',async()=>{
 const track=createYard()
 track.spawn.p.x=12
 const physics=await createPhysics(track)
 const sedan=createSedan()
 const scene=new Scene()
 assert.ok(sedan.debris)
 scene.add(sedan.root,sedan.debris)
 const lamp=(sedan.parts.lamp_front_right as Mesh).geometry
 const left=(sedan.parts.lamp_front_left as Mesh).geometry
 const nominal=lamp.attributes.finish.array.slice()
 const clean=lamp.attributes.color.array.slice(), opposite=left.attributes.color.array.slice()
 const intact=physics.read()
 const rim=sedan.parts.wheel_fr as Mesh
 const disc=sedan.parts.disc_fr as Mesh
 const torn=sedan.parts.torn_mount_fr
 const loose=sedan.debris.getObjectByName('detached_fr') as Mesh
 let frames=0,first=new Vector3(),travel=0
 try{
  for(let tick=1;tick<=640;tick++){
   const car=physics.step({...neutral(),throttle:1},[])
   const departed=car.detached?.find(wheel=>wheel.index===1)
   if(!departed){
    assert.equal(loose.visible,false)
    continue
   }
   sedan.apply(car)
   scene.updateMatrixWorld(true)
   const p=loose.getWorldPosition(new Vector3())
   const q=loose.getWorldQuaternion(new Quaternion())
   assert.ok(p.distanceTo(departed.p)<1e-5)
   assert.ok(Math.abs(Math.abs(q.dot(new Quaternion().copy(departed.q)))-1)<1e-5)
   assert.equal(loose.userData.epoch,departed.epoch)
   assert.equal(loose.userData.tick,departed.tick)
   assert.equal(loose.geometry,rim.geometry)
   assert.notEqual(loose.geometry,disc.geometry)
   assert.equal(loose.visible,true)
   assert.equal(rim.visible,false)
   assert.equal(torn.visible,true)
   assert.equal(disc.visible,true)
   assert.equal(sedan.parts.scars_fr.visible,true)
   if(!frames){
    first=p
    console.log('R05 RELEASE',JSON.stringify({frame:tick,epoch:departed.epoch,tick:departed.tick,position:p,damage:car.damage}))
    assert.notDeepEqual(lamp.attributes.color.array,clean)
    assert.notDeepEqual(lamp.attributes.finish.array,nominal)
    assert.ok(!lamp.attributes.finish.array.some((value,i)=>i%3===2&&value>.05))
    if(!car.damage[0])assert.deepEqual(left.attributes.color.array,opposite)
   }
   frames++
   travel=Math.max(travel,first.distanceTo(p))
   if(frames>=90)break
  }
  assert.ok(frames>=90&&travel>.1)
  console.log('R05 DEBRIS',JSON.stringify({frames,maxDisplacementM:travel}))
  sedan.apply(intact)
  assert.deepEqual(lamp.attributes.finish.array,nominal)
  assert.deepEqual(lamp.attributes.color.array,clean)
  assert.equal(sedan.parts.scars_fr.visible,false)
  assert.equal(loose.visible,false)
  assert.equal(torn.visible,false)
  assert.equal(loose.userData.epoch,undefined)
  assert.equal(rim.visible,true)
  sedan.probe(.99)
  assert.ok(sedan.debris.children.every(o=>!o.visible))
 }finally{
  physics.dispose()
  sedan.dispose()
 }
 assert.equal(scene.children.length,0)
})
