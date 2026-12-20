import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import * as T from 'three/webgpu'
import {stage,streetPoint} from '../../src/world/endless'
import {District} from '../../src/scenery/mesh'
import {shopHouse} from '../../src/art/world/endless/blocks'
import {project} from '../../src/art/world/endless/avenue'

test('Shop jambs fit the collision planes and the side streets match the drivable mesh',()=>{
 let count=0,tallest=0
 for(const index of [0,1,3,9]){
  const leg=stage(index,index*211.6-110)
  const faces=new Map(leg.solids.filter(s=>s.family==='facade').map(s=>[s.id,s]))
  const point=new T.Vector3()
  for(const m of leg.pieces){
   if(!m.plaza)continue
   const s=faces.get(m.id+'/facade')!
   if(!s){
    assert(!(m.plaza<0?m.leftWall:m.rightWall))
    continue
   }
   faces.delete(s.id)
   const d=new District()
   shopHouse(d,s,m,index)
   const inv=new T.Quaternion().copy(s.q).invert()
   const base=streetPoint(m,.5,m.plaza*m.width*.5)
   const floor=base.y
   let nearest=Infinity
   for(let i=0;i<d.positions.length;i+=3){
    point.fromArray(d.positions,i)
    assert(Number.isFinite(point.x+point.y+point.z))
    tallest=Math.max(tallest,point.y-floor)
    if(point.y<floor||point.y>floor+3)continue
    point.sub(s.p).applyQuaternion(inv)
    const offset:number=s.size.x/2+m.plaza*point.x
    assert(offset>=-1e-7,'Low detail overhang at '+m.id)
    nearest=Math.min(nearest,offset)
   }
   // Jamb ends can straddle the test height band, but the flat sole is
   // never further than the thickness of a veneer behind the collider.
   assert(nearest<=.08)
   const sample=project(m)
   for(const u of [.08,.5,.93])for(const f of [.1,.33,.55,.92]){
    const p=sample(u,f)
    const x=p.x-(m.a.x+(m.b.x-m.a.x)*f)
    assert(Math.abs(p.y-streetPoint(m,f,x).y)<1e-7)
   }
   count++
  }
  assert.equal(faces.size,0)
 }
 assert(count>1000)
 console.log('Facade and plaza fixtures',count,'highest roof trim above road',tallest.toFixed(1))
})
