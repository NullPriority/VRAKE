import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {DataTexture,Mesh,MeshBasicNodeMaterial,Vector3} from 'three/webgpu'
import type {Car,Dent} from '../../src/contracts'
import {createSedan} from '../../src/art/vehicles'

function hit(section:number,x:number,y:number,z:number,depth=.041):Dent{
 return {section,p:{x,y,z},n:{x:0,y:-.67,z:.74},shear:{x:.51,y:.1,z:.08},radius:.54,depth}
}
function frame(dents:Dent[]){
 const sections=Array<number>(19).fill(0)
 for(const d of dents)sections[d.section]=Math.min(1,d.depth*6)
 return {p:{x:0,y:0,z:0},q:{x:0,y:0,z:0,w:1},wheels:[],damage:[0,0,0,0],dents,sections} as unknown as Car
}
type Sedan=ReturnType<typeof createSedan>
function layer(s:Sedan,pane:string){
 const glass=s.parts['glass_'+pane]
 const mesh=glass.getObjectByName('stress_glass_'+pane)
 assert.ok(mesh instanceof Mesh&&mesh.material instanceof MeshBasicNodeMaterial)
 const map=mesh.material.map
 assert.ok(map instanceof DataTexture)
 const {data,width}=map.image
 assert.ok(data instanceof Uint8Array)
 return {mesh,map,data,width}
}
function opacity(data:Uint8Array,width:number){
 let sum=0,x=0
 for(let i=3;i<data.length;i+=4){
  sum+=data[i]
  x+=data[i]*((i>>2)%width)
 }
 return {sum,x:x/(sum*width)}
}

test('A glass impact localizes on the struck side, grows deterministically and clears on repair',()=>{
 const s=createSedan()
 try{
  const a=hit(13,-.33,1.18,-.63,.012)
  s.apply(frame([a]))
  const {data,width,map,mesh}=layer(s,'windshield')
  const small=opacity(data,width),version=map.version
  assert.ok(small.sum>0&&small.x<.36)
  assert.equal(s.parts.fractures_windshield.visible,false)
  assert.equal(s.parts.glass_rear_window.children.length,0)
  s.apply(frame([structuredClone(a)]))
  assert.equal(map.version,version)
  const full={...a,depth:.048}
  s.apply(frame([full]))
  const bold=data.slice()
  assert.ok(opacity(data,width).sum>small.sum*2)
  s.apply(frame([{...full,shear:{x:-.66,y:0,z:0}}]))
  assert.notDeepEqual(data,bold)
  const right=hit(13,.33,1.18,-.63,.048)
  s.apply(frame([right]))
  assert.ok(opacity(data,width).x>.61)
  s.apply(frame([right,full]))
  const both=opacity(data,width)
  assert.ok(both.x>.38&&both.x<.62)
  s.apply(frame([]))
  assert.equal(mesh.visible,false)
  s.apply(frame([full]))
  assert.deepEqual(data,bold)
  assert.equal(layer(s,'windshield').map,map)
  s.probe(0)
  assert.equal(mesh.visible,false)
 }finally{s.dispose()}
})

test('All panes share the live glass vertices and the rear door carries its own cracks',()=>{
 const s=createSedan()
 try{
  const names=['door_front_left','door_front_right','door_rear_left','door_rear_right','windshield','rear_window']
  const dents=[hit(8,-.7,1.16,-.31),hit(9,.7,1.16,-.31),hit(10,-.7,1.19,.42),
   hit(11,.7,1.19,.42),hit(13,-.29,1.16,-.59),hit(14,.21,1.19,1.06)]
  s.apply(frame(dents))
  for(const name of names){
   const {mesh,data,width}=layer(s,name)
   const glass=s.parts['glass_'+name] as Mesh
   assert.equal(mesh.parent,glass)
   assert.equal(mesh.geometry.attributes.position,glass.geometry.attributes.position)
   assert.ok(mesh.visible&&opacity(data,width).sum>0)
   assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite))
   if(name==='rear_window')assert.ok(mesh.geometry.index!.count<glass.geometry.index!.count)
  }
  const {mesh}=layer(s,'door_rear_left')
  // The mesh origin is next to the hinge. Measure a vertex at the latch.
  const pos=mesh.geometry.attributes.position
  const tip=()=>mesh.localToWorld(new Vector3().fromBufferAttribute(pos,pos.count-1))
  const closed=tip()
  s.door!(-1,1)
  assert.ok(tip().distanceTo(closed)>.1)
  s.apply(frame(dents.slice(0,4)))
  assert.equal(layer(s,'rear_window').mesh.visible,false)
  assert.equal(layer(s,'windshield').mesh.visible,false)
  assert.equal(mesh.visible,true)
 }finally{s.dispose()}
})

test('Roof rail cracks stay on the nearby pane, mild low blows do not break glass, resources dispose once',()=>{
 const s=createSedan()
 const disposed={map:0,geometry:0,material:0}
 try{
  s.apply(frame([hit(8,-.88,.39,-.29,.021),hit(4,-.44,.42,-2.14,.2)]))
  assert.equal(s.parts.glass_door_front_left.children.length,0)
  s.apply(frame([hit(18,.65,1.39,.5,.09)]))
  const {mesh,map}=layer(s,'door_rear_right')
  assert.equal(s.parts.glass_door_front_right.children.length,0)
  assert.equal(s.parts.glass_door_rear_left.children.length,0)
  map.addEventListener('dispose',()=>disposed.map++)
  mesh.geometry.addEventListener('dispose',()=>disposed.geometry++)
  mesh.material.addEventListener('dispose',()=>disposed.material++)
 }finally{s.dispose()}
 assert.deepEqual(disposed,{map:1,geometry:1,material:1})
})
