/** Drive a complete live shift, including the connector after the last
 * delivery. The final boarding is proof the next stop was reached. */
import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {Run} from '../../src/run'
import {HZ,type Actions,type Snapshot} from '../../src/contracts'
import {rotation} from '../../src/modes/style'
import {distance} from '../../src/world/streets'
import {spacing} from '../../src/world/endless'
import {gap} from '../world/drive'

const n=(x:number)=>+x.toFixed(3)
export async function trial(pilot:(f:Snapshot)=>Actions,jobs:number,variant?:'sideways'){
 const run=await Run.start('fare',0,true)
 const moves:{stage:number;choice?:string;tick:number;event:string;x:number;z:number;originX?:number;nextX?:number;destination?:string;miss?:number;score:number}[]=[]
 const flights:{stage:number;tick:number;air:number;roll:number;drop:number;grade?:string;angle?:number}[]=[]
 const close:Record<string,{tick:number;gap:number}>={}
 let air=0,roll=0,lip=0,peak=0,boosts=0,kicks=0,maxDamage=0,walls=0,collisions=0
 const stop=Number(process.env.STOP??600*HZ)
 const rows:unknown[]=[]
 try{
  while(run.frame.hud.status==='driving'&&run.frame.hud.tick<stop){
   const {car:before,hud:old}=run.frame
   const a=pilot(run.frame)
   assert(!a.recover&&!a.clamp&&!a.trim)
   const {car:c,hud:h,traffic}=run.step(a)
   const stage=h.stage??0,tick=h.tick
   peak=Math.max(peak,c.speed)
   maxDamage=Math.max(maxDamage,c.severity)
   if(c.drift?.boost&&!before.drift?.boost)boosts++
   if(a.kick)kicks++
   if(c.airborne){
    if(!air){roll=0;lip=c.p.y}
    air++
    roll+=rotation(before.q,c.q).roll*180/Math.PI
   }else if(air){
    if(air>=36)flights.push({stage,tick,air,roll:n(roll),drop:n(lip-c.p.y)})
    air=0
   }
   if(c.landing?.tick===tick&&flights.length){
    const f=flights.at(-1)!
    if(tick-f.tick<36){f.grade=c.landing.grade;f.angle=n(c.landing.angle)}
   }
   for(const actor of traffic){
    if(distance(actor.p,c.p)>15)continue
    const clearance=gap(c,actor)
    if(!close[actor.id]||close[actor.id].gap>clearance)close[actor.id]={tick,gap:n(clearance)}
   }
   const hits=c.impacts.filter(i=>i.direct)
   if(hits.some(i=>i.id.includes('/edge/')))walls++
   if(hits.some(i=>i.id.startsWith('traffic')))collisions++
   const service=h.service?.phase!==old.service?.phase&&h.service?.phase
   const event=service||(!old.locked&&h.locked?'commit':'')
   if(event){
    const to=old.targets[0]?.p
    moves.push({stage,choice:h.choice??old.choice,tick,event,x:n(c.p.x),z:n(c.p.z),originX:h.stageX,nextX:h.nextX,
     destination:old.targets[0]?.label,miss:to&&service?n(distance(c.p,to)):undefined,score:h.score})
   }
   const interesting=event||a.kick||c.landing?.tick===tick||h.credit?.tick===tick||c.airborne!==before.airborne||hits.length||h.status!=='driving'
   if(interesting||tick%Number(process.env.STEP??HZ)===0){
    const row={tick,stage,station:n(-stage*spacing-c.p.z),x:n(c.p.x),z:n(c.p.z),y:n(c.p.y),
     route:h.choice,service:h.service?.phase,locked:h.locked,speed:n(c.speed),slip:n(c.drift?.slip??0),steer:n(a.steer),pedal:n(a.throttle-a.brake),
     kick:a.kick,handbrake:a.handbrake,air:c.airborne,roll:air?n(roll):undefined,landing:c.landing?.tick===tick?c.landing:undefined,
     credit:h.credit?.tick===tick?h.credit:undefined,
     hits:hits.map(i=>i.id),damage:n(c.severity),left:h.legTicks? n(h.legTicks/HZ):0,score:h.score,message:h.message}
    rows.push(row)
    if(!process.env.QUIET&&(interesting||process.env.DETAIL))console.log(JSON.stringify(row))
   }
   if(stage>=jobs&&h.service?.phase==='boarding')break
  }
  const {hud:h}=run.frame
  const summary={ticks:h.tick,seconds:n(h.tick/HZ),status:h.status,deliveries:h.deliveries,score:h.score,maxDamage:n(maxDamage),
   peakMph:n(peak/.44704),boosts,kicks,walls,collisions,moves,flights,close,ledger:'ledger' in run.rules?run.rules.ledger:undefined}
  console.log(JSON.stringify(summary))
  if(process.env.PROOF==='1'){
   assert.equal(h.status,'driving')
   assert.equal(h.deliveries,jobs)
   assert.equal(h.stage,jobs)
   assert.equal(h.service?.phase,'boarding')
   assert.equal(moves.filter(x=>x.event==='alighting').length,jobs)
   assert.equal(moves.filter(x=>x.event==='commit').length,jobs)
   const commits=moves.filter(x=>x.event==='commit')
   for(const commit of commits){
    const next=moves.find(x=>x.stage===commit.stage+1&&x.event==='boarding')
    assert(next&&next.originX===commit.nextX&&next.miss!==undefined&&next.miss<3)
   }
   assert.equal(walls+collisions,0)
   assert.equal(maxDamage,0)
   assert.equal(flights.length,2*commits.filter(x=>x.choice!=='fast').length)
   assert(flights.every(f=>f.grade==='Clean'))
   if(commits.some(x=>x.choice==='fast')){
    assert(Object.keys(close).length>=6)
    assert(Object.values(close).every(x=>x.gap>.5))
   }
   assert(Array.isArray(summary.ledger))
   if(variant==='sideways')assert(summary.ledger.some(e=>e.event==='Sideways launch'))
   if(jobs===3||variant==='sideways')assert(summary.ledger.some(e=>e.event==='Roll'))
   const dir='docs/work/evidence/driver-r11'
   mkdirSync(dir,{recursive:true})
   const name=variant??(jobs===1?moves.find(x=>x.event==='alighting')!.choice:'shift')
   writeFileSync(dir+'/'+name+'.json',JSON.stringify({...summary,rows},null,2)+'\n')
  }
  if(h.stage!==jobs||h.service?.phase!=='boarding')process.exitCode=1
  return summary
 }finally{run.dispose()}
}
