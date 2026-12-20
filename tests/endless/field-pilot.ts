/** Generate synchronized field tapes from normalized controls. No car
 * state writes or world edits. Re-run a single pilot by its filename. */
import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {Run} from '../../src/run'
import {Tape,unpack} from '../../src/tape'
import {decode,encode} from '../../src/codec'
import {HZ,type SetupOptions,type RouteOption,type DistrictTheme} from '../../src/contracts'
import type {Endless} from '../../src/modes/endless'
import {endlessPilot,type Pace} from './pilot'
import {surfacePilot} from './surface-pilot'

type Risk=RouteOption['risk']
const routes:Record<string,Risk[]>={blue:['safe','stunt','fast'],red:['fast','safe','stunt'],yellow:['stunt','fast','safe']}
const quick=process.env.PACE
const target=Number(process.env.JOBS??1)
assert(Number.isInteger(target)&&target>=1&&target<=3)
if(quick)assert(/^([\d.]+,){6}[\d.]+$/.test(quick)&&quick.split(',').every(v=>Number.isFinite(+v)))
const dir=(process.env.FIELD_DIR??'scratch/field-r14')+(quick?'/pace':'')
mkdirSync(dir,{recursive:true})
const round=(v:number)=>+v.toFixed(3)
async function drive(theme:DistrictTheme,name:string){
 const order:Risk[]=quick?Array.from<Risk>({length:target}).fill(routes[name][0]):routes[name]
 const setup:SetupOptions={theme,driver:Object.keys(routes).indexOf(name),seed:42,drivetrain:'awd'}
 const run=await Run.start('fare',0,true,setup)
 const [max,corner,brake,alley,stop,look,center]=quick?.split(',').map(Number)??[]
 const pace:Pace={max,corner,brake,alley,stop,look,center}
 const pilot=quick?endlessPilot(order,true,pace):theme==='city'&&name==='blue'?endlessPilot(order):surfacePilot(theme==='snow'?'snow':'dirt',order)
 const tape=new Tape('fare',0,true,setup)
 const basename=theme+'-'+name+(quick?'-'+target+'-'+quick:'')
 const original=process.env.PILOT_VERIFY?JSON.parse(readFileSync(dir+'/'+basename+'.vrake','utf8')):undefined
 const inputs=original?unpack(original):undefined
 const jobs:{road:Risk;drop:number;pickup?:number;banked:number}[]=[],hits:unknown[]=[],air:unknown[]=[],trace:unknown[]=[]
 let driving=0,damage=0,prevHit=0,recoveries=0
 const key=basename
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<32000){
   const old=run.frame.hud
   if(old.stage===(quick?target:3)&&old.service?.phase==='boarding')break
   const a=inputs?inputs[old.tick]:decode(encode(pilot(run.frame)))
   assert(!a.recover&&!a.trim&&!a.clamp)
   const frame=run.step(a)
   tape.append([a],frame)
   const {hud:h,car:c}=frame
   if(!old.service)driving++
   if(h.roadReturn===h.tick)recoveries++
   if(c.landing?.tick===h.tick)air.push([h.tick,c.landing.grade])
   if(c.severity>damage+.001||c.rebound?.tick===h.tick||c.impacts.some(i=>i.direct&&i.id.startsWith('traffic'))){
    if(h.tick-prevHit>18)hits.push([h.tick,round(-c.p.z),c.impacts[0]?.id??c.rebound?.id,round(c.severity)])
    prevHit=h.tick
   }
   if(h.tick%120===0)trace.push([h.tick,h.stage,round(c.p.x),round(c.p.z),round(c.speed),round(c.severity),h.choice,h.passenger,h.score])
   damage=Math.max(damage,c.severity)
   if(h.deliveries!==old.deliveries){
    jobs.push({road:old.choice as Risk,drop:round(driving/HZ),banked:h.score})
    driving=0
   }
   if(h.service?.phase==='boarding'&&!old.service&&jobs.length){
    jobs.at(-1)!.pickup=round(driving/HZ)
    driving=0
   }
   if(quick&&h.tick>10000*target)break
   if(h.tick>2400&&!h.service&&trace.length>12&&c.speed<1&&Math.abs(c.p.z-(trace.at(-12) as number[])[3])<1)break
  }
  const f=run.frame,h=f.hud
  const rec=tape.finish(f,false)!
  const summary={key,ticks:h.tick,score:h.score,damage,air,hits,recoveries,jobs,status:h.status,stop:h.service?.phase,timeLeft:round(h.shiftTicks!/HZ)}
  if(original){
   assert.deepEqual(rec,original)
   assert.equal(JSON.stringify({summary,trace,ledger:(run.rules as Endless).ledger}),readFileSync(dir+'/'+key+'.json','utf8'))
   console.log('Matched',key,rec.ticks,rec.score,'kicks',inputs?.flatMap((a,i)=>a.kick?[i]:[]))
   return
  }
  console.log(JSON.stringify(summary))
  writeFileSync(dir+'/'+key+'.json',JSON.stringify({summary,trace,ledger:(run.rules as Endless).ledger}))
  assert.equal(unpack(rec).length,h.tick)
  if(jobs.length>=1)writeFileSync(dir+'/'+key+'.vrake',JSON.stringify(rec))
 }finally{run.dispose()}
}
for(const theme of ['city','dirt','snow'] as const)for(const name of Object.keys(routes)){
 if(process.argv[2]&&!process.argv.slice(2).includes(theme+'-'+name))continue
 await drive(theme,name)
}
