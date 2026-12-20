/** End-to-end route diagnostics from fresh jobs with actual boarding and
 * delivery checks. Include early samples and more extreme lateral offsets. */
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {stage} from '../../src/world/endless'
import {createEndlessTrack,createRules} from '../../src/world'
import {createPhysics,profile} from '../../src/sim'
import {Run} from '../../src/run'
import {HZ} from '../../src/contracts'
import {endlessPilot} from './pilot'

const trim=(n:number)=>+n.toFixed(3)
const rows=[]
for(const index of [4,5,6,8,10,12,13,20,28,38,50,56]){
  const t=stage(index)
  for(const r of t.routes){
    const track=createEndlessTrack(index)
    const run=new Run(track,await createPhysics(track),createRules(track))
    try{
      const pilot=endlessPilot([r.risk],false)
      let start=0,launch,landing,peak=0,choice
      const walls=new Set(t.solids.filter(s=>s.kind==='wall').map(s=>s.id))
      while(run.frame.hud.status==='driving'&&!run.frame.hud.deliveries&&run.frame.hud.tick<32*HZ){
        const {car,hud}=run.step(pilot(run.frame))
        if(!start&&hud.rider!==undefined&&!hud.service)start=hud.tick
        const station=t.pickup.z-car.p.z
        if(station>110&&station<160)choice=hud.choice
        peak=Math.max(peak,car.speed/.44704)
        if(car.airborne&&!launch)launch={tick:hud.tick,station:trim(station),y:car.p.y}
        if(!car.airborne&&launch&&!landing){
          landing={station_m:trim(station),fall_m:trim(launch.y-car.p.y),seconds:trim((hud.tick-launch.tick)/HZ),
            remaining_m:trim(288-station),mph:trim(car.speed/.44704),up:trim(1-2*(car.q.x**2+car.q.z**2))}
        }
        assert(!car.wreck)
        assert(!car.impacts.some(e=>walls.has(e.id)),index+'/'+r.risk+' hit wall')
      }
      const {hud,car}=run.frame
      const row={index,risk:r.risk,name:r.name,choice,delivery:hud.deliveries,seconds:trim((hud.tick-start)/HZ),
        severity:trim(car.severity),mistakes:hud.mistakes,peakMph:trim(peak),arrivalMps:trim(car.speed),
        offset_m:trim(Math.hypot(car.p.x-t.drop.x,car.p.z-t.drop.z)),lift_m:launch?.station,landing}
      console.log(JSON.stringify(row))
      assert.equal(choice,r.risk)
      assert.equal(hud.deliveries,1)
      assert.equal(hud.mistakes,0)
      if(r.risk==='stunt'&&index%2===0){
        assert(landing&&landing.fall_m>6&&landing.remaining_m>56&&landing.up>.9)
      }
      rows.push(row)
    }finally{run.dispose()}
  }
}
const dir='docs/work/evidence/endless-geometry'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/later-drives.json',JSON.stringify({profile:profile.id,hz:HZ,rows},null,2)+'\n')
