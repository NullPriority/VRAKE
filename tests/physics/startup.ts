import {Run} from '../../src/run'
import {neutral} from '../../src/contracts'
import {profile} from '../../src/sim'
import {cpus} from 'node:os'
import {writeFileSync} from 'node:fs'

/** This checks main-loop CPU stepping, not browser Worker transport or rendering. */
const trials=[]
for(const mode of ['descent','descent','fare','fare'] as const){
  const t0=performance.now()
  const run=await Run.start(mode)
  const buildMs=performance.now()-t0
  const costs:number[]=[]
  const a={...neutral(),throttle:mode==='fare'?.53:.88}
  for(let i=0;i<500&&run.frame.hud.status==='driving';i++){
    const t=performance.now()
    run.step(a)
    costs.push(performance.now()-t)
  }
  const sorted=costs.slice().sort((a,b)=>a-b)
  trials.push({mode,solids:run.track.solids.length,tick:run.frame.hud.tick,status:run.frame.hud.status,
    buildMs,firstMs:costs[0],medianMs:sorted[Math.floor(.5*costs.length)],
    p95Ms:sorted[Math.floor(.95*costs.length)],maxMs:sorted.at(-1),
    overruns:costs.flatMap((ms,tick)=>ms>1000/profile.hz?[{tick,ms}]:[])})
  run.dispose()
}
const report={profile:profile.id,engine:process.version,processor:cpus()[0]?.model,platform:process.platform,trials}
console.log(JSON.stringify(report,null,2))
if(process.env.VRAKE_RECORD_PHYSICS==='1')
  writeFileSync('docs/work/evidence/physics/startup-v5.json',JSON.stringify(report,null,2)+'\n')
