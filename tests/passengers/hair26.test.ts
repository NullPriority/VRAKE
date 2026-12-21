import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import * as T from 'three/webgpu'
import {decodeHead,attachHead} from '../../src/passengers/cast/head'
import {stepHair} from '../../src/passengers/cast/hairMotion'
import {decodeMara,createMara} from '../../src/drivers/mara'

test('Movable hair flexes under acceleration, settles at steady speed, and leaves face and helmet pinned',()=>{
 const root=new T.Group()
 const source=(name:string)=>Uint8Array.from(gunzipSync(readFileSync('public/cast26/'+name+'.bin'))).buffer
 const g=decodeHead('nori',source('nori')),helmet=decodeHead('dex',source('dex'))
 assert.equal(helmet.userData.hair,undefined)
 const a=attachHead('nori',root)
 const m=root.children[0] as T.Mesh
 const p=g.getAttribute('position'),field=g.morphAttributes.position![g.userData.hair.first]
 let pinned=0
 for(let i=0;i<p.count;i++)if(p.getZ(i)<-.06&&Math.abs(p.getX(i))<.053&&p.getY(i)<.151){
  pinned++;assert.equal(field.getX(i),0)
 }
 assert(pinned>50)
 const state=()=>Math.hypot(...m.morphTargetInfluences!.slice(2))
 a.expression(.7,.25)
 stepHair(1/60);stepHair(1/60)
 let peak=0
 for(let i=0;i<180;i++){
  root.position.x+=Math.min(i,18)/300
  stepHair(1/60)
  peak=Math.max(peak,state())
 }
 assert(peak>.1&&peak<=1.01);assert(state()<.001)
 assert.deepEqual(m.morphTargetInfluences!.slice(0,2),[.7,.25])
 root.position.z+=500;stepHair(1/60);assert.equal(state(),0)
 a.dispose()
 console.log({peak,pinned})
})

test('Mara has separate inertial hair and facial channels',()=>{
 decodeMara(Uint8Array.from(gunzipSync(readFileSync('public/drivers/mara.bin'))).buffer)
 const mara=createMara(),skin=mara.root.children.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh
 assert.equal(skin.morphTargetInfluences!.length,8)
 stepHair(1/60);stepHair(1/60);mara.root.position.z+=.05;stepHair(1/60)
 assert(Math.abs(skin.morphTargetInfluences![7])>.04)
 mara.dispose()
})
