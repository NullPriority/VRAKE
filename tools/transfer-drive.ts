import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Run} from '../src/run'
import {Tape,unpack,ruleId} from '../src/tape'
import {encode,decode} from '../src/codec'
import type {Actions,SetupOptions} from '../src/contracts'
import type {Endless} from '../src/modes/endless'
import {forward} from '../src/modes/style'
import {stage,streetPoint} from '../src/world/endless'
import {crossoverPilot} from '../tests/stuntpilot/pilot'

const dir=process.argv[2]??'scratch/r15'
const probe=Number(process.env.TEST_TICKS)
const round=(x:number)=>+x.toFixed(2)
const setup:SetupOptions={seed:42,theme:'city',driver:4,drivetrain:'awd'}
mkdirSync(dir,{recursive:true})
async function drive(input?:Actions[]){
 const run=await Run.start('fare',0,true,setup)
 const pilot=crossoverPilot(),tape=new Tape('fare',0,true,setup)
 const trace=[],checks=[],impacts=[]
 let max=0,peak=0,air=0,recoveries=0
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<(probe||21000)){
   const old=run.frame
   const a=input?input[old.hud.tick]:decode(encode(pilot(old)))
   assert(a&&!a.recover&&!a.clamp&&!a.trim)
   const frame=run.step(a),{car:c,hud:h}=frame,t=h.tick
   tape.append([a],frame)
   max=Math.max(max,c.speed/.44704)
   peak=Math.max(peak,c.severity)
   if(h.roadReturn===t)recoveries++
   if(c.rebound?.tick===t||c.severity>old.car.severity+.01)impacts.push([t,c.rebound?.id,c.impacts[0]?.id,c.severity])
   if(c.airborne)air++
   const f=forward(c.q)
   if(t%24===0||c.landing?.tick===t||old.car.airborne!==c.airborne||old.hud.score!==h.score||old.hud.choice!==h.choice){
    const sample={t,x:round(c.p.x),s:round(-c.p.z),y:round(c.p.y),v:round(c.speed),yaw:round(Math.atan2(f.x,-f.z)*180/Math.PI),vy:round(c.v.y),steer:round(a.steer),gas:round(a.throttle-a.brake),air:c.airborne,choice:h.choice,grade:c.landing?.tick===t?c.landing.grade:undefined,damage:round(c.severity),score:h.score}
    trace.push(sample)
    if(probe&&t>=Number(process.env.FROM??0))console.log(...Object.values(sample))
   }
   if(t%600===0||h.score!==old.hud.score)checks.push([t,createHash('sha256').update(run.sim.snapshot!()).update(JSON.stringify(h)).digest('hex')])
   if(h.stage===2&&h.service?.phase==='boarding')break
  }
  const end=run.frame.hud
  return {record:tape.finish(run.frame,false)!,report:{rules:ruleId,ticks:end.tick,deliveries:end.deliveries,score:end.score,peak,max,air,recoveries,impacts,ledger:(run.rules as Endless).ledger,checks,trace}}
 }finally{run.dispose()}
}
const first=await drive()
if(!probe){
 const {ledger,deliveries,trace,peak,recoveries}=first.report
 assert.equal(deliveries,2,'Deliver both passengers')
 assert.equal(recoveries,0,'Keep the continuous driving line')
 assert.equal(peak,0,'Avoid damage')
 const transfer=ledger.find(e=>e.event==='sky transfer')
 assert(transfer&&transfer.value>0,'Cross Red in midair and collect transfer points')
 assert(ledger.some(e=>e.event==='switch'&&e.source==='stunt'))
 assert(ledger.some(e=>e.event==='route'&&e.source==='safe'))
 assert.equal(ledger.filter(e=>e.event==='alley cut').length,2)
 assert(ledger.some(e=>e.event==='Drift'))
 assert(ledger.filter(e=>e.event==='precision stop').length===2)
 assert(trace.filter(s=>s.grade==='Clean').length>=4)
 const red=stage(0).pieces.filter(m=>m.branch==='fast'&&!m.plaza&&!m.crossing)
 assert(trace.some(s=>s.air&&s.s>410&&s.s<440&&red.some(m=>{
  if(s.s<m.station||s.s>m.endStation)return false
  const u=(s.s-m.station)/(m.endStation-m.station)
  const offset=s.x-(m.a.x+(m.b.x-m.a.x)*u)
  const width=m.widthA+(m.widthB-m.widthA)*u
  return Math.abs(offset)<width*.5&&s.y-streetPoint(m,u,offset).y>8
 })),'The car must clear the actual Red deck by at least eight metres')
 assert(ledger.some(e=>e.event==='Valet express'))
 assert(trace.some(s=>s.air&&s.s>670&&s.s<695))
 const second=await drive(unpack(first.record))
 assert.deepEqual(second.record,first.record)
 assert.deepEqual(second.report.checks,first.report.checks)
 assert.deepEqual(second.report.ledger,first.report.ledger)
 assert.deepEqual(second.report.trace,first.report.trace)
 writeFileSync(dir+'/crossover.vrake',JSON.stringify(first.record))
}
writeFileSync(dir+'/crossover.json',JSON.stringify(first.report,null,2))
console.log('Finished',first.report.ticks,first.report.deliveries,first.report.score,first.report.peak,first.report.recoveries,first.report.impacts.slice(0,4))
