import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {District} from '../../src/scenery/mesh'
import {stage,streetPoint,walkDepth} from '../../src/world/endless'
import {sidewalk} from '../../src/art/world/endless/blocks'

test('Pavers, drains and curbs stay on the outer shoulder across grades and banks',()=>{
 for(const theme of ['city','snow','dirt'] as const){
  const map=stage(0,0,theme)
  const walls=new Set(map.solids.map(s=>s.id))
  let count=0
  for(const m of map.pieces){
   if(!m.plaza||!walls.has(m.id+'/facade'))continue
   const d=new District()
   sidewalk(d,m,theme)
   assert(d.indices.length>0)
   let furthest=0
   for(let i=0;i<d.positions.length;i+=3){
    const t=(d.positions[i+2]-m.a.z)/(m.b.z-m.a.z)
    const offset=d.positions[i]-streetPoint(m,t).x
    const width=m.widthA+(m.widthB-m.widthA)*t
    const inward:number=width*.5-offset*m.plaza
    const h=d.positions[i+1]-streetPoint(m,t,offset).y
    assert(t>=0&&t<=1)
    assert(inward>=-1e-6&&inward<=walkDepth(width)+1e-6)
    assert(inward<=Math.min(width*.90,10)+1e-6)
    assert(h>0&&h<=.071)
    furthest=Math.max(furthest,inward)
   }
   if(Math.min(m.widthA,m.widthB)>=7)assert(furthest>=6)
   count++
  }
  assert(count>0)
 }
})
