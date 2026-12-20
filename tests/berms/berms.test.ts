import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {stage,streetPoint} from '../../src/world/endless'
import {berms} from '../../src/urban/berms'

test('Street relief follows the mirrored outer curb, keeps center lanes open and has all tireside faces upward',()=>{
 for(const theme of ['city','snow','dirt'] as const)for(const index of [0,1,7,12]){
  const s=stage(index,432.5,theme),all=berms(s)
  assert.deepEqual(all.map(f=>f.kind),['median','driveway','channel','bank','roundabout'])
  const channel=all[2],side=s.crossings.find(c=>c.branch==='stunt')!.side
  const raw=channel.decks.filter(d=>!d.visualOnly).flatMap(d=>d.points)
  const points=new Set(raw.map(p=>[p.x,p.y,p.z].join('/')))
  for(const m of s.pieces){
   if(m.branch!=='stunt'||m.plaza!==side||m.station<186||m.station>552)continue
   const p=streetPoint(m,0,side*m.widthA/2)
   assert(points.has([p.x,p.y,p.z].join('/')))
  }
  for(const f of all){
   assert(f.guide.length>=4)
   for(const d of f.decks){
    assert.equal(d.points.length%3,0)
    for(let i=0;i<d.points.length;i+=3){
     const a=d.points[i],b=d.points[i+1],c=d.points[i+2]
     assert(Number.isFinite(a.x+a.y+a.z+b.x+b.y+b.z+c.x+c.y+c.z))
     if(!d.visualOnly)assert((b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)>0)
    }
   }
  }
  const road=s.pieces.filter(m=>m.branch==='safe'&&!m.plaza&&!m.crossing&&m.kind!=='launch')
  for(const p of all[0].guide){
   const t=s.pickup.z-p.z,m=road.find(m=>m.station<=t&&m.endStation>t)!
   const center=streetPoint(m,(t-m.station)/6,0)
   assert(Math.abs(p.x-center.x)>5)
  }
 }
})
