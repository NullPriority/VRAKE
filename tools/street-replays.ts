import {mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {Run} from '../src/run'
import {Tape,unpack} from '../src/tape'
import {decode,encode} from '../src/codec'
import type {Actions,Snapshot,SetupOptions} from '../src/contracts'
import type {Endless} from '../src/modes/endless'
import {endlessPilot} from '../tests/endless/pilot'
import {surfacePilot} from '../tests/endless/surface-pilot'
import {diversionPilot} from '../tests/endless/diversion'
import {forward} from '../src/modes/style'

const dir=process.argv[2]??'scratch/streets'
mkdirSync(dir,{recursive:true})
const cases=['rush','wall','cross','dirt','snow','alley'] as const
type Case=typeof cases[number]
function script(id:Case){
 if(id==='dirt'||id==='snow')return surfacePilot(id,['safe'])
 if(id==='cross')return diversionPilot('safe')
 const drive=endlessPilot([id==='wall'?'stunt':id==='rush'?'fast':'safe'],false)
 // This run deliberately leaves the intended line, then feeds steering
 // and pedal corrections from the ordinary waypoints after the strike.
 return (frame:Snapshot)=>{
  const {car:c,hud:h}=frame
  const path=id==='alley'&&h.shortcut?{...frame,hud:{...h,connector:h.shortcut}}:frame
  const a=drive(path)
  // The wider sidewalks allow a longer straight approach to this facade.
  if(id==='rush'&&h.passenger&&-c.p.z<165){
   a.throttle=1;a.brake=0;a.kick=-c.p.z>11&&c.tools.kick
   a.steer=0
  }
  // Slow for the last downhill cars approaching their curb spaces.
  if(id==='rush'&&h.passenger&&-c.p.z>591&&-c.p.z<626){
   const curve=Number(process.env.CRAWL??11)
   a.throttle=Math.max(0,Math.min(1,(curve-c.speed)*.8))
   a.brake=Math.max(0,Math.min(1,(c.speed-curve)*.6))
  }
  if(id!=='wall')return a
  const s=-c.p.z
  if(s>=200&&s<233&&!c.airborne&&!c.rebound){
   // The storm channel opens on the right. Aim at the left frontage.
   a.steer=-.76;a.throttle=1;a.brake=0
   if(c.tools.kick&&s>=202)a.kick=true
  }
  if(c.airborne&&!c.rebound&&s>200){
   const f=forward(c.q)
   a.steer=Math.max(-1,Math.min(1,(Math.atan2(c.v.x,-c.v.z)-Math.atan2(f.x,-f.z))*1.4+c.omega.y*.13))
  }
  return a
 }
}
async function drive(id:Case,inputs?:Actions[]){
 const option:SetupOptions={drivetrain:'awd',seed:42,theme:id==='snow'||id==='dirt'?id:'city'}
 const run=await Run.start('fare',0,true,option)
 const tape=new Tape('fare',0,true,option),pilot=script(id)
 const contacts=[],checkpoints=[],shots=[]
 let service=0,max=0,peak=0,air=0,touch=0,bounces=0,returns=0
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<11000){
   const prev=run.frame
   const a=inputs?inputs[prev.hud.tick]:decode(encode(pilot(prev)))
   assert(a&&!a.recover&&!a.trim&&!a.clamp)
   const frame=run.step(a)
   const {car:c,hud:h}=frame,t=h.tick
   tape.append([a],frame)
   max=Math.max(max,c.speed/.44704)
   peak=Math.max(peak,c.severity)
   if(c.airborne&&!air)air=t
   if(air&&!touch&&c.wheels.filter(w=>w.contact).length>=3)touch=t
   if(c.rebound?.tick===t){contacts.push({...c.rebound,p:c.p,air:c.airborne});bounces++}
   if(h.roadReturn===t)returns++
   if(t%600===0||c.rebound?.tick===t||h.score!==prev.hud.score)
    checkpoints.push([t,createHash('sha256').update(run.sim.snapshot!()).update(JSON.stringify(h)).digest('hex')])
   if(t%30===0||t===air||t===touch||c.rebound?.tick===t||h.score!==prev.hud.score)
    shots.push({t,p:c.p,q:c.q,mph:c.speed/.44704,boost:c.flowBoost,support:c.wheels.filter(w=>w.contact).length,damage:c.severity,route:h.choice,cut:h.cut,service:h.service?.phase,heading:c.v,credit:h.credit?.tick===t?h.credit:undefined})
   if(h.deliveries&&!service)service=t
   if(id==='alley'?h.stage===1&&h.service?.phase==='boarding':service&&t>=service+375)break
  }
  const end=run.frame.hud,ledger=(run.rules as Endless).ledger
  const report={id,service,ticks:end.tick,status:end.status,score:end.score,mistakes:end.mistakes,peak,max,air,touch,bounces,contacts,returns,ledger,checkpoints,shots}
  return {report,tape:tape.finish(run.frame,false)!}
 }finally{run.dispose()}
}
for(const id of cases){
 if(process.argv[3]&&!process.argv.slice(3).includes(id))continue
 const {report,tape}=await drive(id)
 console.log(id,report.ticks,report.status,report.score,'contacts',report.bounces,'damage',report.peak,report.ledger.map(row=>row.event))
 writeFileSync(dir+'/'+id+'.json',JSON.stringify(report,null,2))
 assert(report.status==='driving'&&report.service&&report.score>0&&report.returns===0)
 if(id==='wall')assert(report.contacts.some(e=>e.air&&e.tick<report.touch&&e.before>e.after&&e.outgoing>0))
 if(id==='cross')assert(report.ledger.some(e=>e.event==='switch'))
 if(id==='alley')assert(report.ledger.some(e=>e.event==='alley cut'))
 if(id==='rush')assert(report.max>95&&report.bounces>0)
 const checks=await drive(id,unpack(tape))
 assert.deepEqual(checks,{report,tape})
 writeFileSync(dir+'/'+id+'.vrake',JSON.stringify(tape))
 if(!process.env.SCRATCH_ONLY)writeFileSync('src/recordings/special-'+id+'.json',JSON.stringify({...tape,poses:[]})+'\n')
}
