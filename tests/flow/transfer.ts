import {strict as assert} from 'node:assert'
import {Run} from '../../src/run'
import {HZ} from '../../src/contracts'
import {flowStage} from '../../src/flow'
import {distance} from '../../src/world/streets'
import {surfacePilot} from '../endless/surface-pilot'
import {gap} from '../world/drive'

const theme='dirt',seed=42
const run=await Run.start('fare',0,true,{theme,seed,drivetrain:'awd'})
const drive=surfacePilot(theme,['fast'])
let closest=Infinity,oldGap=Infinity
try{
 while(run.frame.hud.stage===0&&run.frame.hud.status==='driving'&&run.frame.hud.tick<95*HZ){
  const {car,hud,traffic}=run.frame
  assert.equal(traffic.length,7)
  assert(traffic.every(s=>s.id.startsWith('traffic/0/')))
  oldGap=Math.min(...traffic.map(t=>distance(t.p,car.p)))
  if(oldGap<20)for(const t of traffic)closest=Math.min(closest,gap(car,t))
  if(hud.locked&&hud.passenger)assert.equal(hud.choice,'fast')
  run.step(drive(run.frame))
 }
 const {hud,traffic,car}=run.frame
 assert.equal(hud.deliveries,1)
 assert.equal(hud.stage,1)
 const reset=flowStage(1,seed,0,hud.stageX,theme)
 assert.equal(traffic.length,7)
 const freshGap=Math.min(...traffic.map(t=>distance(t.p,car.p)))
 assert(oldGap>50&&freshGap>300)
 const insertionError=Math.max(...traffic.map((s,i)=>{
  assert.equal(s.id,reset[i].id)
  return distance(s.p,reset[i].p)
 }))
 assert(insertionError<.001)
 for(let i=0;i<HZ;i++)run.step(drive(run.frame))
 const leastMotion=Math.min(...run.frame.traffic.map((s,i)=>distance(s.p,traffic[i].p)))
 assert(leastMotion>5)
 console.log(JSON.stringify({seed,theme,tick:hud.tick,score:hud.score,closest,damage:car.severity,oldGap,freshGap,insertionError,leastMotion}))
}finally{run.dispose()}
