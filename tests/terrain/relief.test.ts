import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {at,buildStreets} from '../../src/world/streets'
import {stage} from '../../src/world/endless'
import {islandHeight,uplandHeight} from '../../src/scenery/headlands'
import {lotsAt} from '../../src/scenery/endless'
import {Formation} from '../../src/scenery/relief/stone'
import {ranges} from '../../src/scenery/relief/field'

test('Land does not intrude on the 14 m descent envelope',()=>{
 const t=buildStreets('descent')
 let nearest=Infinity
 for(let s=0;s<=t.finish;s++)for(let x=-7;x<=7;x+=2){
  const {p}=at(t,s,x)
  const y=Math.max(uplandHeight(t,p.x,p.z),islandHeight(p.x,p.z,false))
  nearest=Math.min(nearest,p.y-y)
 }
 console.log('Terrain clearance in metres at ribbon samples',nearest)
 assert(nearest>1.2)
})

test('Finite rock triangles and world-space height query share the waterline',()=>{
 for(const fare of [false,true]){
  let total=0,dry=0
  for(const b of ranges(fare)){
   const mountain=new Formation([])
   mountain.ridge(b)
   assert(mountain.indices.length>0)
   for(let i=0;i<mountain.positions.length;i+=3){
    const x=mountain.positions[i],y=mountain.positions[i+1],z=mountain.positions[i+2]
    assert(Number.isFinite(x+y+z))
    assert(y<=islandHeight(x,z,fare)+.001)
    if(y>0)dry++
   }
   total+=mountain.indices.length/3
  }
  assert(dry>1000)
  console.log(fare?'Lowerworks':'Descent',total,'indexed mountain triangles')
 }
})

test('Staged shop rows avoid all three branches through split, jump and merge',()=>{
 let slots=0
 for(let i=0;i<32;i++){
  const t=stage(i)
  for(let row=0;row<20;row++){
   const s=-14+16.56*row
   for(const lot of lotsAt(t,s)){
    slots++
    for(const m of t.pieces){
     for(const station of [Math.max(s-7.75,m.station),Math.min(s+7.75,m.endStation)]){
      if(station>s+7.75||station<s-7.75||station<m.station||station>m.endStation)continue
      const k=(station-m.station)/(m.endStation-m.station)
      const x=m.a.x+(m.b.x-m.a.x)*k
      const radius=(m.widthA+(m.widthB-m.widthA)*k)*.5
      assert(x-radius>=lot.b+1.90||x+radius<=lot.a-1.90)
     }
    }
   }
  }
 }
 console.log('Screened lot spans over 32 stages',slots)
 assert(slots>=1000)
})
