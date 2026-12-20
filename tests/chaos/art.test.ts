import test from 'node:test'
import {strict as assert} from 'node:assert'
import * as T from 'three/webgpu'
import type {Car} from '../../src/contracts'
import type {PropKind,StreetProp} from '../../src/chaos/layout'
import {bake,makeShapes,streetArt} from '../../src/chaos/art'
import {Scatter} from '../../src/chaos/scatter'

const kinds:PropKind[]=['hotdog','fruit','pole','meter','bench','tree','news','sign','bin','planter']
const props=kinds.map((kind,i):StreetProp=>({kind,id:kind,x:i*3,y:1,z:0,r:1,yaw:.23}))
const car={p:{x:0,y:1,z:0},v:{x:0,y:0,z:-22}} as Car

test('authored street batches are finite, grounded and include matching flying parts',()=>{
 const shapes=makeShapes()
 for(const kind of kinds){
  const parts=streetArt(kind),geo=bake(parts,shapes)
  assert.ok(parts.some(p=>p.fly))
  assert.ok(geo.index!.count/3<3000,kind)
  for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite),kind)
  assert.ok(Math.abs(geo.boundingBox!.min.y)<.08,kind)
  assert.ok(geo.boundingBox!.max.y<=6.6,kind)
  geo.dispose()
 }
 for(const g of Object.values(shapes))g.dispose()
})

test('sync hides prior breakage, duplicate render samples do not re-emit, rewind restores',()=>{
 const scene=new T.Group(),s=new Scatter(scene)
 s.sync(props,['bench'])
 s.update(.016,car,['bench'],42)
 assert.deepEqual(s.info(),{placed:10,visible:9,broken:1,pieces:0,bursts:0})
 const ids=['bench','fruit']
 for(let k=0;k<12;k++)s.update(1/60,car,ids,44)
 const fruit=scene.getObjectByName('Scatter · orb') as T.InstancedMesh
 assert.ok(fruit.count>20)
 const m=new T.Matrix4()
 let centerZ=0
 for(let i=0;i<fruit.count;i++){
  fruit.getMatrixAt(i,m)
  centerZ+=m.elements[14]
  assert.ok(m.elements[13]>1)
 }
 // Spray has lateral and backward outliers while its centroid follows the car.
 assert.ok(centerZ/fruit.count<-.6)
 assert.equal(s.info().bursts,1)
 assert.equal(s.info().visible,8)
 let lastY=Infinity,rising=false
 for(let i=0;i<180;i++){
  s.update(1/120,car,ids,45+i)
  fruit.getMatrixAt(0,m)
  const y=m.elements[13]
  assert.ok(y>=1)
  if(lastY<1.25&&y>lastY)rising=true
  lastY=y
 }
 assert.ok(rising,'a tossed apple rebounds above the pavement')
 s.update(0,car,[],0)
 assert.equal(s.info().visible,10)
 assert.equal(s.info().pieces,0)
 s.dispose()
 assert.equal(scene.children.length,0)
})

test('impact pool stays bounded, clears particles and culls distant lots',()=>{
 const scene=new T.Group(),s=new Scatter(scene)
 const row=Array.from({length:100},(_,k)=>({...props[1],x:k*2,id:String(k)}))
 s.sync(row,[])
 s.update(0,car,[],0)
 assert.equal(s.info().visible,70)
 const broken=row.map(p=>p.id)
 s.update(.01,car,broken,1)
 assert.equal(s.info().pieces,192)
 assert.equal(s.info().visible,0)
 for(let k=2;k<190;k++)s.update(1/60,car,broken,k)
 assert.equal(s.info().pieces,0)
 assert.equal(s.info().bursts,100)
 assert.equal(scene.children.filter(m=>m.visible).length,0)
 s.dispose()
})
