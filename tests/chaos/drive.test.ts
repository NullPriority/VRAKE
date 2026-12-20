import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chaosDrive} from '../../tools/chaos-drive'
import {unpack,ruleId} from '../../src/tape'
import {stage} from '../../src/world/endless'

test('An input-only sidewalk pass breaks the market fixtures and returns to Yellow at speed',async()=>{
 const drive=await chaosDrive()
 const {report,tape}=drive
 assert.equal(tape.rules,ruleId)
 assert.equal(tape.endless,true)
 assert.equal(tape.poses.length,0)
 assert(!unpack(tape).some(a=>a.recover))
 assert(report.impacts.length>=20)
 assert.equal(report.walls.length,0,'market route should stay clear of the shopfronts')
 assert.equal(new Set(report.impacts.map(p=>p.id)).size,report.impacts.length)
 for(const kind of ['fruit','hotdog','bench','pole'])assert(report.impacts.some(h=>h.kind===kind))
 for(const event of report.impacts)assert(event.before>12&&event.after>12)
 assert(report.merge&&report.merge.tick>report.impacts.at(-1)!.tick)
 assert(report.merge.speed>20&&report.speed>20)
 assert.equal(report.status,'driving')
 const road=stage(0).pieces.find(p=>p.branch==='stunt'&&!p.plaza&&!p.crossing&&p.kind!=='launch'&&
  p.station<=-report.end.z&&-report.end.z<p.endStation)!
 const t=(-report.end.z-road.station)/(road.endStation-road.station)
 const center=road.a.x+t*(road.b.x-road.a.x)
 assert(Math.abs(report.end.x-center)<(road.widthA+t*(road.widthB-road.widthA))*.5-2)
 assert.deepEqual(await chaosDrive(JSON.parse(JSON.stringify(tape))),drive)
})
