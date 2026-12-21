import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three/webgpu'
import {decodeMara,createMara} from '../../src/drivers/mara'
import {DRIVERS,DEFAULT_DRIVER} from '../../src/drivers/roster'
import type {Service} from '../../src/contracts'

test('The default Mara runtime kit carries one draw, all 58 joints, all six face controls and a sampled two-sided pickup',()=>{
 const data=readFileSync('public/drivers/mara.bin')
 const {names,shapes,indices,frames}=decodeMara(Uint8Array.from(gunzipSync(data)).buffer)
 assert.equal(DRIVERS[DEFAULT_DRIVER].id,'mara')
 assert.ok(data.length<256*1024)
 assert.ok(indices/3<24000)
 assert.equal(names.length,58)
 assert.equal(frames,91)
 assert.deepEqual(shapes,['Brow.L','Brow.R','Look','Smirk.L','Blink.L','Blink.R'])
 const m=createMara()
 const skin=m.root.children.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh
 const {skinWeight:ws,skinIndex:ids}=skin.geometry.attributes
 for(let i=0;i<ws.count;i++){
  let sum=0
  for(let j=0;j<4;j++){
   assert.ok(ids.getComponent(i,j)<names.length)
   sum+=ws.getComponent(i,j)
  }
  assert.ok(Math.abs(sum-1)<1e-5)
 }
 const peak=shapes.map(()=>0)
 for(const side of [1,-1] as const){
  for(let tick=0;tick<=240;tick++){
   m.update(tick/120,'idle',0,{phase:'boarding',elapsed:tick,side,duration:480} as Service)
   skin.morphTargetInfluences!.slice(0,shapes.length).forEach((x,k)=>{peak[k]=Math.max(peak[k],x)})
  }
  assert.ok(skin.morphTargetInfluences!.every(v=>v===0))
 }
 assert.ok(peak.every(x=>x>.15))
 m.dispose()
})
