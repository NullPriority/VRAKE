/** Real curb starts, independent seed and class. No physics writes.
 * Retain comparable driving metrics and undesired outcomes between passes. */
import {mkdirSync,writeFileSync} from 'node:fs'
import {Run} from '../src/run'
import {endlessPilot} from '../tests/endless/pilot'
import {surfacePilot} from '../tests/endless/surface-pilot'
import {decode,encode} from '../src/codec'
import type {DistrictTheme,RouteOption} from '../src/contracts'
import {HZ} from '../src/contracts'
import {distance} from '../src/world/streets'
import type {Endless} from '../src/modes/endless'

const out=process.argv[2]??'scratch/loop'
const themes=(process.env.THEMES??'city,dirt,snow').split(',') as DistrictTheme[]
const selection=(process.env.ROADS??'safe,fast,stunt').split(',') as RouteOption['risk'][]
const classes=(process.env.DRIVES??'awd').split(',') as ('rwd'|'awd')[]
const seed=Number(process.env.SEED??42)
const long=Number(process.env.JOBS??1)
const sandbox=process.env.FREE==='1'
mkdirSync(out,{recursive:true})

const results=[]
const n=(v:number)=>Math.round(v*100)/100
for(const theme of themes)for(const drivetrain of classes)for(const risk of selection){
 const setup={theme,drivetrain,seed,sandbox}
 const run=await Run.start('fare',0,true,setup)
 try{
  const pilot=theme==='city'?endlessPilot([risk],process.env.TRICKS==='1'):surfacePilot(theme,[risk])
  let incidents=0,roof=0,contacts=0,damage=0,top=0,points=0,minClearance=Infinity
  let wall=-100,red=-100,touched=0,clean=0,hard=0,air=0,dwell=0
  const trace=[],bounces=[],stops=[]
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<(long*100+12)*HZ){
   const prev=run.frame,approach=prev.hud
   const a=decode(encode(pilot(prev)))
   const {car:c,hud:h}=run.step(a)
   const t=h.tick
   if(c.rebound?.tick===t)bounces.push(c.rebound)
   if(c.impacts.some(i=>i.id.includes('edge/')||i.id.includes('/facade'))){if(t-wall>60)contacts++;wall=t}
   if(c.impacts.some(i=>i.id.startsWith('traffic/'))){if(t-red>60)touched++;red=t}
   if(c.roof)roof++
   if(c.airborne)air++
   if(c.landing?.tick===t){
    if(c.landing.grade==='Clean')clean++
    else if(c.landing.grade==='Hard')hard++
   }
   if(h.dwell)dwell++
   damage=Math.max(damage,c.severity)
   top=Math.max(top,c.speed/.44704)
   incidents=Math.max(incidents,h.mistakes??0)
   const route=h.routes?.find(o=>o.id===h.choice),station=(route?.via[0].z??0)-c.p.z
   if(h.passenger&&route&&distance(c.p,route.destination!)<13)minClearance=Math.min(minClearance,distance(c.p,route.destination!))
   if(h.service?.phase&&h.service?.phase!==approach.service?.phase){
    const p=approach.targets[0]?.p
    stops.push({t,which:h.service.phase,stage:h.stage,bank:h.score,miss:p?n(distance(c.p,p)):null,seconds:n(approach.legTicks!/HZ)})
   }
   if(t%120===0||c.rebound?.tick===t||h.service?.phase!==approach.service?.phase||c.landing?.tick===t||h.status!=='driving')
    trace.push({t,stage:h.stage,s:n(station),x:n(c.p.x),y:n(c.p.y),z:n(c.p.z),mph:n(c.speed/.44704),choice:h.choice,slip:n(c.drift?.slip??0),wheel:c.wheels.map(w=>w.surface),steer:n(a.steer),gas:n(a.throttle),brake:n(a.brake),air:c.airborne,grade:c.landing?.tick===t?c.landing.grade:undefined,damage:n(c.severity),msg:h.message})
   if(h.stage===long&&h.service?.phase==='boarding')break
  }
  const h=run.frame.hud,ledger=(run.rules as Endless).ledger
  points=h.score
  const result={...setup,risk,ticks:h.tick,points,delivered:h.deliveries,success:h.stage===long&&h.service?.phase==='boarding',state:h.status,message:h.message,incidents,contacts,touched,roof,damage:n(damage),top:n(top),air,clean,hard,dwell,bounces:bounces.length,returns:ledger.filter(e=>e.event==='road recovery').length,minClearance:n(minClearance)}
  results.push(result)
  writeFileSync(out+'/'+[theme,risk,drivetrain,seed].join('-')+'.json',JSON.stringify({result,ledger,bounces,stops,trace},null,2))
  console.log(theme,drivetrain,risk,h.tick,h.status,h.score,result.success,contacts,touched,clean,hard,n(damage),h.message)
 }finally{run.dispose()}
}
writeFileSync(out+'/summary.json',JSON.stringify(results,null,2))
