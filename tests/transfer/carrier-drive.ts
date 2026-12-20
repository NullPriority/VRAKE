import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {drive} from './probe'
import {unpack} from '../../src/tape'
import {Run} from '../../src/run'

const out=process.argv[2]??'scratch/r15'
mkdirSync(out,{recursive:true})
const {record,...report}=await drive(42)
assert(record&&report.flight>180&&report.rise>5&&report.impulses>=1)
const fromLog=await Run.start('fare',0,true,record.options)
let flight=0
try{
 const inputs=unpack(record)
 for(const a of inputs){
  const {car,hud}=fromLog.step(a)
  if(car.p.z< -165&&hud.tick<record.ticks&&car.airborne)flight++
  if(car.p.z< -165&&hud.tick%15===0&&hud.tick<record.ticks){
   const expected=report.samples.find(s=>s.tick===hud.tick)!
   assert.deepEqual(car.carrier!.p,expected.truck)
   assert.equal(expected.y,car.p.y)
   assert.equal(expected.x,car.p.x)
  }
 }
 assert.equal(flight,report.flight)
 assert.deepEqual(fromLog.frame.car.landing,report.landing)
 assert.equal(fromLog.frame.hud.tick,record.ticks)
 assert.equal(fromLog.frame.hud.score,record.score)
 assert(!fromLog.frame.car.wreck)
}finally{fromLog.dispose()}
writeFileSync(out+'/carrier.json',JSON.stringify({ticks:record.ticks,verified:true,...report},null,2)+'\n')
writeFileSync(out+'/carrier.vrake',JSON.stringify(record))
console.log('Hauler replay matched',record.ticks,'ticks',report.flight,'air ticks',report.landing)
