import test from 'node:test'
import {strict as assert} from 'node:assert'
import * as T from 'three/webgpu'
import {DRIVERS,createDriver} from '../../src/drivers'
import {gunzipSync} from 'node:zlib'
import {decodeMara} from '../../src/drivers/mara'
import {readFileSync,statSync} from 'node:fs'

decodeMara(Uint8Array.from(gunzipSync(readFileSync('public/drivers/mara.bin'))).buffer)
test('eight unique driver portraits stay under the 128 KiB sheet budget',()=>{
 assert.equal(new Set(DRIVERS.map(d=>d.id)).size,8)
 assert.equal(new Set(DRIVERS.map(d=>d.name)).size,8)
 assert.ok(DRIVERS.reduce((a,d)=>a+statSync('public/drivers/'+d.id+'.webp').size,0)<131072)
})
for(const [i,d] of DRIVERS.entries())test(d.name+' / Strake front left envelope',()=>{
 const driver=createDriver(i)
 const meshes:T.SkinnedMesh[]=[]
 driver.root.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o)})
 assert.equal(meshes.length,1)
 const mesh=meshes[0],g=mesh.geometry
 assert.ok(g.index!.count/3<24000)
 for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
 const box=new T.Box3(),p=new T.Vector3()
 for(const pose of ['idle','select','landing','air','victory'] as const){
  for(const t of [0,.36,1.25]){
   driver.update(t,pose,-1)
   driver.root.updateMatrixWorld(true)
   for(let k=0;k<g.attributes.position.count;k++){
    mesh.getVertexPosition(k,p)
    box.expandByPoint(p.applyMatrix4(mesh.matrixWorld))
   }
  }
 }
 assert.ok(box.min.x>-.69 && box.max.x<0)
 assert.ok(box.max.y<1.41 && box.min.y>.55)
 assert.ok(box.min.z>-.85 && box.max.z<.19)
 console.log(d.id,g.index!.count/3,box.min.toArray().map(n=>n.toFixed(3)),box.max.toArray().map(n=>n.toFixed(3)))
 driver.dispose()
})
