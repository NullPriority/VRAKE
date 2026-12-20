import {stage} from '../../src/world/endless'
import {Run} from '../../src/run'
import {endlessPilot} from '../endless/pilot'
import {Tape} from '../../src/tape'
import {decode,encode} from '../../src/codec'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

mkdirSync('scratch/r15',{recursive:true})
mkdirSync('docs/work/evidence/vertical15',{recursive:true})
const leg=stage(0)
const blue=leg.routes.find(r=>r.risk==='safe')!
const sky=leg.features!.filter(f=>f.id.includes('/vertical/')&&f.from==='safe').flatMap(f=>f.guide)
const path=[...blue.via.filter(a=>a.z>-85),
 {x:-24,y:82,z:-90},{x:-38,y:79,z:-109},{x:-56,y:73,z:-128},...sky.filter((p,i)=>!i||p.z!==sky[i-1].z),
 {x:-189,y:-8,z:-676},{x:-178,y:-11,z:-689},blue.destination]
const choice={...blue,via:path}
const pilot=endlessPilot(['safe'],false)
const options={seed:42,theme:'city' as const,drivetrain:'awd' as const}
const game=await Run.start('fare',0,true,options),tape=new Tape('fare',0,true,options)
const samples=[],events=[]
let next=120,air=0,n=0
try{
 while(game.frame.hud.tick<6900&&game.frame.hud.status==='driving'&&!game.frame.hud.deliveries){
  const f=game.frame
  const a=pilot({...f,hud:{...f.hud,routes:[choice]}})
  const u=-f.car.p.z
  if(!f.car.airborne&&u>416&&u<568){
   const target=+(process.env.VELOCITY??18)
   a.throttle=Math.min(1,Math.max(0,target-f.car.speed))
   a.brake=Math.min(1,Math.max(0,f.car.speed-target))
  }
  const solved=decode(encode(a))
  const r=game.step(solved)
  tape.append([solved],r)
  const c=r.car
  if(c.impacts.some(i=>i.direct&&i.speed>2.5))console.log('contact',Math.round(-c.p.z),c.impacts[0].id,c.speed,c.severity)
  if(c.airborne)air++
  if(c.landing?.tick===r.hud.tick){events.push({station:-c.p.z,air,grade:c.landing.grade});air=0}
  if(r.hud.roadReturn===r.hud.tick)n++
  if(-c.p.z>next||r.hud.tick%600===0||r.hud.roadReturn===r.hud.tick){
   const vals=[r.hud.tick,...[-c.p.z,c.p.x,c.p.y,c.speed,c.severity].map(x=>+x.toFixed(2)),...c.impacts.slice(0,1).map(i=>i.id)]
   console.log(vals.join(' '))
   samples.push(vals)
   if(-c.p.z>next)next+=18
  }
 }
 const h=game.frame.hud
 const record=tape.finish(game.frame,false)!
 console.log(h.status,h.tick,h.score,h.deliveries,n,events)
 if(h.deliveries&&n===0){
  writeFileSync('docs/work/evidence/vertical15/skyline.json',JSON.stringify({samples,events,tick:h.tick,score:h.score,deliveries:h.deliveries,damage:game.frame.car.severity,returns:n},null,2))
  writeFileSync('scratch/r15/garage.vrake',JSON.stringify(record))
 }
 assert.equal(h.deliveries,1)
 assert.equal(n,0)
}finally{game.dispose()}
