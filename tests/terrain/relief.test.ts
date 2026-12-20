import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {at,buildStreets} from '../../src/world/streets'
import {stage,streetPoint} from '../../src/world/endless'
import {joins} from '../../src/art/world/endless/joins'
import {islandHeight,uplandHeight} from '../../src/scenery/headlands'
import {lotsAt} from '../../src/scenery/endless'
import {Formation} from '../../src/scenery/relief/stone'
import {ranges} from '../../src/scenery/relief/field'

test('Road shading and both guard rails meet across station and render batch seams',()=>{
 let samples=0,maxLateral=0
 for(let i=0;i<8;i++){
  const leg=stage(i,163*i-510),profiles=joins(leg)
  for(const [j,m] of leg.pieces.entries()){
   const next=leg.pieces[j+1]
   if(!next||next.branch!==m.branch||next.kind==='launch'&&m.kind!=='launch'||
    m.endStation!==next.station||next.shortcut!==m.shortcut)continue
   const a=profiles.get(m)!,b=profiles.get(next)!
   for(const u of [0,.25,.5,.75,1]){
    const left:number[]=[],right:number[]=[]
    a.normal(u,1,left)
    b.normal(u,0,right)
    assert(left.every((x,k)=>Math.abs(x-right[k])<1e-9))
    samples++
   }
   for(const side of [-1,1]){
    const start=a.edge(side),end=b.edge(side)
    for(const d of [-.17,.17]){
     const p=start.points(1)(d,1.21),q=end.points(0)(d,1.21)
     assert(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1e-9)
    }
    for(const f of [.25,.5,.75]){
     const physical=streetPoint(m,f,side*(m.widthA+(m.widthB-m.widthA)*f)*.5)
     maxLateral=Math.max(maxLateral,Math.abs(start.points(f)(0,0).x-physical.x))
    }
   }
  }
 }
 assert(samples>16000&&maxLateral<=.095)
 console.log('Matched normals and maximum cosmetic rail smoothing offset (m)',samples,maxLateral)
})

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

test('Staged shop rows avoid every road and grass chord through translated junctions and independent stops',()=>{
 let slots=0
 for(let i=0;i<32;i++){
  const t=stage(i,(i-13)*164)
  for(let row=0;row<56;row++){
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
 assert(slots>=5000)
})
