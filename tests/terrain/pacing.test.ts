import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Group,Mesh} from 'three/webgpu'
import {stage,streetPoint} from '../../src/world/endless'
import {paceFurniture} from '../../src/art/world/endless/pacing'

test('Pace furniture keeps raised details clear of every driveable branch',()=>{
 for(const theme of ['city','snow','dirt'] as const)for(const i of [0,3,7]){
  const district=new Group(),leg=stage(i,113*i,theme)
  paceFurniture(leg,district)
  assert.equal(district.children.length,2)
  const rows=new Map<number,typeof leg.pieces>()
  for(const m of leg.pieces){
   if(!rows.has(m.station))rows.set(m.station,[])
   rows.get(m.station)!.push(m)
  }
  let outside=0,inside=0,tris=0
  for(const mesh of district.children){
   assert(mesh instanceof Mesh)
   const p=mesh.geometry.getAttribute('position')
   tris+=mesh.geometry.index!.count/3
   for(let j=0;j<p.count;j++){
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
    assert(Number.isFinite(x+y+z))
    const station=leg.pickup.z-z
    const row=rows.get(6*Math.floor(station/6))!
    let road=false
    for(const m of row){
     const t=(station-m.station)/(m.endStation-m.station)
     const u=x-(m.a.x+(m.b.x-m.a.x)*t)
     const w=m.widthA+(m.widthB-m.widthA)*t
     if(Math.abs(u)>w*.5)continue
     road=true
     const h=y-streetPoint(m,t,u).y
     assert(h<.05,'Above pavement at '+m.id+' '+h)
    }
    if(road)inside++
    else outside++
   }
  }
  assert(inside>1000&&outside>1000)
  assert(tris<40000,'triangle budget '+tris)
 }
})
