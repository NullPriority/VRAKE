/** Offline practice telemetry. Never used to control the live car. */
import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {measure} from '../world/drive'
import {profile} from '../../src/sim'
import {HZ} from '../../src/contracts'

const dir='docs/work/evidence/driver-r11'
mkdirSync(dir,{recursive:true})
process.env.SILENT='1'
process.env.STEP='1'
const n=(v:number)=>+v.toFixed(3)
type Data=Awaited<ReturnType<typeof measure>>
type Row=Data['record'][number]
function sample(r:Row){
  return {tick:r.tick,time_s:n(r.tick/HZ),station_m:n(r.station),offset_m:n(r.side),mph:r.mph,
    steer:n(r.steer),throttle:n(r.accelerator),brake:n(r.brake),handbrake:r.lock,slip_deg:n(r.slide!.slip),
    load_N:r.loads,contact:r.contact,surface:r.surface,airRoll:r.airRoll,pitch:r.pitch,boost:n(r.slide!.boost),
    airborne:r.air,upDot:n(r.up),integratedAirRoll_deg:n(r.roll)}
}
function summary(data:Data){
  const {elapsed,status,record,topMph,exitMph,nearest,severity,maxAcross}=data
  const obstacleImpacts=data.impacts.filter(e=>/^(rail|traffic|sign|crate)/.test(e.id))
  assert.equal(status,'finished')
  assert(elapsed>=60&&elapsed<=90)
  // Include cosmetic damage to body panels, separate from wheel failures.
  assert(severity<.35)
  assert(record.every((r,i)=>!r.failed&&!r.fallen&&(!i||r.station>=record[i-1].station-.01)))
  assert(maxAcross<5.4)
  assert(Object.keys(nearest).length>=11)
  assert(Object.values(nearest).every(p=>p.gap>.5))
  assert(obstacleImpacts.every(e=>/^(sign|crate)/.test(e.id)))
  return {status,ticks:record.length,seconds:elapsed,topMph,exitMph,severity,maxOffset_m:maxAcross,
    trafficPasses:Object.entries(nearest).map(([id,p])=>({id,tick:p.tick,station_m:n(p.station),gap_m:n(p.gap),mph:n(p.speed/.44704)})),
    obstacleImpacts:obstacleImpacts.map(i=>({tick:i.tick,id:i.id,closingMph:n(i.speed/.44704)}))}
}
function controls(data:Data) {
  const {record,status,elapsed}=data
  const stats:Record<string,unknown>={status,profile:profile.id,elapsed}
  for(const k of ['steer','accelerator','brake','yaw'] as const) {
    const deltas=record.slice(1).map((v,i)=>Math.abs(v[k]-record[i][k]))
    stats[k]={n:deltas.length,max:Math.max(...deltas),variation:deltas.reduce((s,a)=>s+a,0),
      over10:deltas.filter(a=>a>.1).length,over50:deltas.filter(a=>a>.5).length}
  }
  return stats
}
const race=await measure('descent')
const tour=await measure('descent','tour')
const {record,slides,boosts,tools}=race
const hairpin=record.filter(r=>r.station>=476&&r.station<547)
const air=record.filter(r=>r.air&&r.station>750&&r.station<800)
const first=air[0],last=air.at(-1)!
const landing=record[last.tick]
const supported=record.slice(last.tick,last.tick+HZ).find(r=>r.contact===4)!
const outcome=summary(race)
const accessible=summary(tour)
assert(race.exitMph>=95)
assert(boosts.length>=4)
assert(boosts.every(b=>slides.some(s=>s.end+1===b.tick)))
assert(hairpin.some(r=>r.steer<-.45&&r.loads[1]+r.loads[3]>r.loads[0]+r.loads[2]))
assert(hairpin.some(r=>r.steer>.45&&r.loads[0]+r.loads[2]>r.loads[1]+r.loads[3]))
assert(hairpin.every(r=>!r.lock))
assert(hairpin.some(r=>r.slide!.slip>=25))
assert(hairpin.some(r=>r.slide!.boost>0))
assert.deepEqual(tools.map(t=>t.name),['kick'])
assert(air.length===race.longestAir&&air.length===last.tick-first.tick+1)
assert(air.slice(1).every(r=>r.steer===0))
assert(record.slice(first.tick-24,first.tick-1).every(r=>Math.abs(r.steer)<.01))
const angle=last.roll-record[first.tick-2].roll
assert(angle>=360&&angle<363&&air.some(r=>r.up<-.9))
assert(!landing.air&&landing.up>.95&&supported?.up>.95)
assert.equal(tour.tools.length,0)
assert.equal(tour.slides.length,0)
assert.equal(accessible.obstacleImpacts.length,0)
const report={
  profile:profile.id,hz:HZ,substeps:profile.substeps,seed:42,drivetrain:'awd',program:'R11 Needle Point · scripted, quantized normalized actions',
  race:outcome,tour:accessible,
  slides:slides.map(s=>({...s,seconds:n((s.end-s.start+1)/HZ),boost:boosts.find(b=>b.tick===s.end+1)})),
  tools,peakHorizontalSlip_deg:n(race.maxSlip),landingGrades:record.flatMap(r=>r.landing?[r.landing]:[]),
  roll:{degrees:n(angle),ticks:air.length,holdTicks:air.filter(r=>r.airRoll>0).length,seconds:n(air.length/HZ),departure:sample(first),
    inverted:sample(air.reduce((a,b)=>a.up<b.up?a:b)),touchdown:sample(landing),fourTires:sample(supported)},
  hairpin:hairpin.filter(r=>r.tick%12===0).map(sample)
}
writeFileSync(dir+'/needle-point.json',JSON.stringify(report,null,2)+'\n')
writeFileSync(dir+'/controls.json',JSON.stringify(controls(race),null,2)+'\n')
console.log({race:outcome,tour:accessible,slides:slides.length,boosts:boosts.length,roll:n(angle),touchdown:landing.tick,supported:supported.tick})
