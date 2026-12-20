/** Independent direct starts. The production rules create traffic and lock
 * the selected destination. Continue through the next actual boarding. */
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {stage,dropStation} from '../../src/world/endless'
import {createEndlessTrack,createRules} from '../../src/world'
import {createPhysics,profile} from '../../src/sim'
import {setupFlow} from '../../src/flow'
import {Run} from '../../src/run'
import {HZ} from '../../src/contracts'
import {roadPilot} from './generation-pilot'

const round=(n:number)=>+n.toFixed(3)
const rows=[]
for(const index of [0,1,6]){
  const t=stage(index)
  for(const r of t.routes){
    const track=createEndlessTrack(index)
    track.seed=42
    track.drivetrain='awd'
    setupFlow(track)
    const run=new Run(track,await createPhysics(track),createRules(track))
    try{
      const pilot=roadPilot([r.risk])
      let start=0,drop=0,transfer=0,arrival=0,miss=0,peak=0,choice,mistakes=0
      const contacts=new Set<string>()
      while(run.frame.hud.status==='driving'&&run.frame.hud.tick<90*HZ){
        const {car,hud}=run.step(pilot(run.frame))
        if(!start&&hud.rider!==undefined&&!hud.service)start=hud.tick
        if(hud.choice&&hud.locked&&t.pickup.z-car.p.z<dropStation)choice=hud.choice
        peak=Math.max(peak,car.speed/.44704)
        mistakes=Math.max(mistakes,hud.mistakes??0)
        for(const impact of car.impacts)if(impact.id.startsWith('traffic/')||impact.id.includes('/edge/'))contacts.add(impact.id)
        if(!drop&&hud.deliveries){
          drop=hud.tick
          miss=Math.hypot(car.p.x-r.destination.x,car.p.z-r.destination.z)
        }
        if(!transfer&&hud.stage===index+1){
          transfer=hud.tick
          assert.equal(hud.stageX,r.nextPickup.x)
          assert.deepEqual(hud.targets[0].p,r.nextPickup)
        }
        if(transfer&&hud.service?.phase==='boarding'){
          arrival=hud.tick
          break
        }
      }
      const {hud,car}=run.frame
      const row={index,risk:r.risk,title:r.title,choice,multiplier:r.multiplier,dropX:r.destination.x,pickupX:r.nextPickup.x,
        delivery:hud.deliveries,ride_s:round((drop-start)/HZ),transfer_s:round((arrival-transfer)/HZ),score:hud.score,
        severity:round(car.severity),mistakes,contacts:[...contacts],peakMph:round(peak),offset_m:round(miss)}
      console.log(JSON.stringify(row))
      assert.equal(choice,r.risk)
      assert.equal(hud.deliveries,1)
      assert(start&&drop&&transfer&&arrival&&miss<7)
      assert(!car.wreck)
      rows.push(row)
    }finally{run.dispose()}
  }
}
const dir='docs/work/evidence/course-r11'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/service.json',JSON.stringify({profile:profile.id,hz:HZ,drivetrain:'awd',seed:42,rows},null,2)+'\n')
