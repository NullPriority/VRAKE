import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Group,Mesh} from 'three/webgpu'
import {stage} from '../../src/world/endless'
import {ground} from '../../src/surfaces'
import {surfaces} from '../../src/art/world/modules/surfacing'
import {avenueJobs} from '../../src/art/world/endless/avenue'
import {frontageMaterial} from '../../src/art/world/endless/frontage'
import {configureBiome,dressBiome} from '../../src/art/world/endless/biome'

test('Downhill biome dressing leaves city intact and tracks the center of each split road',()=>{
 for(const theme of ['city','snow','dirt'] as const){
  const palette=surfaces(),coast=ground(),old=palette.asphalt.colorNode
  const leg=stage(0,0,theme),district=new Group()
  configureBiome(theme,palette,coast)
  assert.equal(palette.asphalt.colorNode===old,theme==='city')
  for(const job of avenueJobs(leg,district,palette,coast.grass,frontageMaterial()))job()
  const count=district.children.length
  dressBiome(leg,district)
  assert.equal(district.children.length,count+Number(theme!=='city'))
  let roads=0
  district.traverse(m=>{
   if(!(m instanceof Mesh)||m.material!==palette.asphalt)return
   roads++
   const p=m.geometry.getAttribute('position'),uv=m.geometry.getAttribute('uv1')
   if(theme==='city'){assert(!uv);return}
   assert.equal(p.count%18,0)
   assert.equal(uv.count,p.count)
   for(let i=0;i<p.count;i+=18){
    for(let j=i;j<i+9;j+=3){
     assert.equal(p.getX(j+2),p.getX(j+9))
     assert.equal(uv.getX(j+2),0)
     assert.equal(uv.getX(j+9),0)
     assert.equal(uv.getY(j),1)
     assert.equal(uv.getY(j+11),1)
     assert(uv.getX(j)<=0&&uv.getX(j+11)>=0)
    }
   }
  })
  assert(roads>0)
  if(theme==='city')continue
  const banks=district.children[count]
  assert(banks instanceof Mesh)
  const p=banks.geometry.getAttribute('position')
  const rows=new Map<number,typeof leg.pieces>()
  for(const m of leg.pieces){
   if(!rows.has(m.station))rows.set(m.station,[])
   rows.get(m.station)!.push(m)
  }
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),s=leg.pickup.z-p.getZ(i)
   assert(Number.isFinite(x+p.getY(i)+s))
   for(const m of rows.get(Math.floor(s/6)*6)??[]){
    const t=(s-m.station)/(m.endStation-m.station)
    const center=m.a.x+t*(m.b.x-m.a.x),w=m.widthA+t*(m.widthB-m.widthA)
    assert(Math.abs(x-center)>=w*.5-.001,'Encroachment at '+m.id)
   }
  }
 }
})
