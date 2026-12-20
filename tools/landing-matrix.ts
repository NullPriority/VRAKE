/** Isolated adverse approaches. Only initial conditions are prescribed.
 * Keep the throttle released after the lip. No position writes or assists. */
import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {createPhysics,Simulation} from '../src/sim/index'
import {neutral} from '../src/contracts'
import {vec,rotate} from '../src/sim/math'
import {stage,streetPoint} from '../src/world/endless'
import {orient} from '../src/world/streets'
const path=process.argv[2]||'scratch/matrix'
mkdirSync(path,{recursive:true})
const level=Number(process.env.STAGE??0),course=stage(level)
const trials=[]
const subset=process.env.SHORT
for(const [branch,lip] of [['safe',222],['safe',486],['stunt',228],['stunt',480]] as const){
 for(const speed of (subset?[29]:[17,24,32,39])){
  for(const degrees of (subset?[-18,0,18]:[-22,-12,0,12,22])){
   const launch=course.pieces.find(m=>m.kind==='launch'&&m.branch===branch&&m.station===lip-12)!
   const h=launch.h+degrees*Math.PI/180
   const p=streetPoint(launch,0,Math.sign(degrees)*2,.045)
   const q=orient(h,.083)
   const sim=await createPhysics({mode:'fare',endless:true,solids:course.solids,spawn:{p,q}}) as Simulation
   const velocity=rotate(q,vec(0,0,-speed))
   for(const body of [sim.cell,...sim.rails.map(r=>r.body)])body.setLinvel(velocity,true)
   let away=0,land=0,stable=0,first='',maxSpeed=0,off=0,minUp=1,far=0
   const strikes=[]
   for(let i=1;i<=540;i++){
    const c=sim.step(neutral(),[])
    if(c.airborne&&!away)away=i
    if(away&&i>away+15&&c.wheels.filter(w=>w.contact).length>=2&&!land)land=i
    if(away&&land&&c.wheels.filter(w=>w.contact).length>=3)stable++
    if(!first&&c.blocked)first=c.blocked.id
    if(c.rebound?.tick===i)strikes.push({...c.rebound,air:c.airborne,p:c.p})
    const s=course.pickup.z-c.p.z
    const m=course.pieces.find(m=>m.branch===branch&&m.kind!=='launch'&&!m.shortcut&&m.station<=s&&m.endStation>=s)
    if(m){
     const center=streetPoint(m,(s-m.station)/(m.endStation-m.station))
     far=Math.max(far,Math.abs(c.p.x-center.x))
     off=Math.max(off,center.y-c.p.y)
    }
    minUp=Math.min(minUp,rotate(c.q,vec(0,1,0)).y)
    maxSpeed=Math.max(maxSpeed,c.speed)
    if(c.wreck||off>16)break
   }
   const c=sim.read()
   trials.push({branch,lip,speed,degrees,away,land,stable,wall:first||null,damage:c.severity,wreck:c.wreck,off,far,minUp,maxSpeed,finalSpeed:c.speed,
    strikes,fell:off>12,recovered:!!land&&stable>12&&!c.wreck&&off<=12})
   sim.dispose()
  }
 }
}
const count=(fn:(r:typeof trials[number])=>boolean)=>trials.filter(fn).length
const summary={level,count:trials.length,fell:count(r=>r.fell),landed:count(r=>!!r.land),stable:count(r=>r.recovered),wall:count(r=>!!r.wall),deflected:count(r=>!!r.strikes.length),wreck:count(r=>r.wreck)}
writeFileSync(path+'/stage-'+level+'.json',JSON.stringify({summary,trials},null,2))
console.log(summary)
if(process.env.GATE)assert(!summary.fell&&summary.stable>=trials.length*.9)
