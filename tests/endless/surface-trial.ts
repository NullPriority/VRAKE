import assert from 'node:assert/strict'
import {Run} from '../../src/run'
import {HZ,type RouteOption} from '../../src/contracts'
import {surfacePilot} from './surface-pilot'
import {writeFileSync} from 'node:fs'
import {distance} from '../../src/world/streets'
import {gap} from '../world/drive'

type Risk=RouteOption['risk']
const theme=process.argv[2]
assert((theme==='snow'||theme==='dirt')&&process.argv.length>3,'Pass a theme and one or more route orders')
const round=(n:number)=>Math.round(n*100)/100

for(const scenario of process.argv.slice(3)){
 const order=scenario.split(',') as Risk[]
 assert(order.every(r=>['safe','stunt','fast'].includes(r)))
 const pilot=surfacePilot(theme,order)
 const run=await Run.start('fare',0,true,{theme,seed:42,drivetrain:'awd',sandbox:!!process.env.UNTIMED})
 const events:unknown[]=[],trace:unknown[]=[]
 let peak=0,contacts=0,clean=0,hard=0,damage=0,clearance=100,ride=0,exit=0,lastImpact=0
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<HZ*100*order.length){
   const old=run.frame.hud
   const a=pilot(run.frame)
   assert(!a.recover&&!a.trim&&!a.clamp)
   const {car:c,hud:h,traffic}=run.step(a)
   const station=round(-c.p.z-(h.stage??0)*936)
   const event=(name:string,...info:unknown[])=>events.push([name,h.tick,h.stage,station,round(c.speed),...info])
   if(h.passenger&&!old.passenger){ride=h.tick;event('board',h.passenger,h.legTotal)}
   if(h.locked&&h.passenger)assert.equal(h.choice,order[h.stage??0])
   if(h.locked&&!old.locked)event('commit',h.choice)
   if(h.deliveries!==old.deliveries){exit=h.tick;event('drop',h.score,round((h.tick-ride)/HZ),h.legTicks)}
   if(h.service?.phase==='boarding'&&exit){
    event('next',round((h.tick-exit)/HZ),h.legTicks)
    exit=0
    if(h.deliveries===order.length)break
   }
   if(c.landing?.tick===h.tick)event(c.landing.grade,round(c.landing.angle))
   if(h.landingCredit?.tick===h.tick){clean++;event('bonus',h.landingCredit.seconds)}
   if(c.landing?.tick===h.tick&&c.landing.grade==='Hard'){hard++;event('hard')}
   if(h.roadReturn&&h.roadReturn!==old.roadReturn)event('recovery')
   const strike=c.impacts.find(i=>i.direct&&run.track.solids.some(s=>s.id===i.id&&s.kind!=='road'))
   if(strike||c.severity>damage+.001){
    if(h.tick-lastImpact>24){contacts++;event('impact',strike?.id,round(c.severity))}
    lastImpact=h.tick
   }
   for(const actor of traffic)if(distance(c.p,actor.p)<20)clearance=Math.min(clearance,gap(c,actor))
   peak=Math.max(peak,c.speed)
   damage=Math.max(damage,c.severity)
   if(h.tick%60===0)trace.push([h.tick,station,round(c.p.x),round(c.speed),round(a.steer),round(a.throttle-a.brake),round(c.severity)])
  }
  const h=run.frame.hud
  const summary={theme,scenario,ticks:h.tick,delivered:h.deliveries,score:h.score,damage,contacts,clean,hard,clearance:round(clearance),peak:round(peak),message:h.message}
  console.log(JSON.stringify(summary),JSON.stringify(events))
  if(process.env.RESULTS)writeFileSync(process.env.RESULTS+'/'+theme+'-'+order.join('-')+'.json',JSON.stringify({summary,events,trace}))
  assert.equal(h.deliveries,order.length)
  assert.equal(h.service?.phase,'boarding')
  assert.equal(damage,0)
  assert.equal(contacts,0)
  assert.equal(hard,0)
  assert.equal(clean,order.filter(r=>r!=='fast').length)
 }finally{run.dispose()}
}
