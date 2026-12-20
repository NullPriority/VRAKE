import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Quaternion,Vector3} from 'three/webgpu'
import {stage,streetPoint} from '../../src/world/endless'
import {alleyPaving,alleyIsland} from '../../src/art/world/endless/alley'
import {batches} from '../../src/art/world/modules/piece'

test('Cobbled cuts track the banked road and leave a paved shoulder beside the traffic island',()=>{
 for(const index of [0,1,5,19]){
  const leg=stage(index,index*72)
  const cuts=leg.pieces.filter(m=>m.alley)
  assert(cuts.length>0)
  for(const m of cuts){
   const b=batches()
   alleyPaving(b,m,m.alley!)
   const positions=b.setts.pos
   if(Math.max(m.widthA,m.widthB)>2.8)assert(positions.length>0)
   for(let i=0;i<positions.length;i+=3){
    const [x,y,z]=positions.slice(i,i+3)
    const t=(z-m.a.z)/(m.b.z-m.a.z)
    const offset=x-(m.a.x+(m.b.x-m.a.x)*t)
    const width=m.widthA+(m.widthB-m.widthA)*t
    const inset=width/2+offset*m.alley!
    assert(inset>=2.8-1e-6&&inset<=width+1e-6)
    assert(Math.abs(y-streetPoint(m,t,offset,.012).y)<1e-6)
   }
  }
  const islands=leg.solids.filter(s=>s.family==='island')
  assert.equal(islands.length,3)
  for(const s of islands){
   const b=batches()
   alleyIsland(b,s)
   const q=new Quaternion().copy(s.q).invert()
   for(const layer of [b.paint,b.concrete]){
    assert(layer.pos.length>0)
    for(let i=0;i<layer.pos.length;i+=3){
     const p=new Vector3().fromArray(layer.pos,i).sub(s.p).applyQuaternion(q)
     assert(Math.abs(p.x)<=s.size.x/2+.001)
     assert(Math.abs(p.y)<=s.size.y/2+.019)
     assert(Math.abs(p.z)<=s.size.z/2+.001)
    }
   }
  }
 }
})
