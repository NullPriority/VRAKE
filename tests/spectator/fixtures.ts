import {writeFileSync} from 'node:fs'
import {pilot} from '../world/drive'
import type {Streets} from '../../src/world/streets'
import {Run} from '../../src/run'
import type {RunLine,Sample} from '../../src/score/types'
import {endlessPilot} from '../endless/pilot'

const lines:RunLine[]=[]
if(!process.argv.includes('--descent'))for(const risk of ['safe','fast','stunt'] as const){
 const run=await Run.start('fare',0,true,{theme:'city',seed:42,drivetrain:'awd',sandbox:true})
 const drive=endlessPilot([risk],false)
 const poses:Sample[]=[]
 try{
  for(let i=0;i<9200&&run.frame.hud.status==='driving';i++){
   const {hud:h,car:{p,q}}=run.frame
   if(h.tick%12===0)poses.push([h.tick,p.x,p.y,p.z,q.x,q.y,q.z,q.w,h.score,h.stage!,h.stageX!,h.nextX])
   run.step(drive(run.frame))
  }
  const h=run.frame.hud
  lines.push({id:risk,name:risk+' test',driver:lines.length,mode:'fare',seed:42,theme:'city',drive:'awd',created:0,ticks:h.tick,score:h.score,deliveries:h.deliveries??0,source:'demo',poses})
  console.log(risk,h.tick,h.score,h.deliveries)
 }finally{run.dispose()}
}
if(lines.length)writeFileSync('scratch/spectator-lines.json',JSON.stringify(lines))
const daily=await Run.start('descent')
try{
 const poses:Sample[]=[]
 for(let i=0;i<2600&&daily.frame.hud.status==='driving';i++){
  const {hud:h,car:c}=daily.frame,{p,q}=c
  if(h.tick%12===0)poses.push([h.tick,p.x,p.y,p.z,q.x,q.y,q.z,q.w,h.score,0,0])
  daily.step(pilot(daily.track as Streets,c,i,true))
 }
 const h=daily.frame.hud
 writeFileSync('scratch/spectator-daily.json',JSON.stringify([{id:'daily',name:'Daily test',driver:0,mode:'descent',theme:'city',seed:42,drive:'awd',ticks:h.tick,score:h.score,deliveries:0,poses,source:'demo',created:0}]))
}finally{daily.dispose()}
