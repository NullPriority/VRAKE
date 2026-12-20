/** Geometry-only drive checks. Fresh car per branch and stage. This fixture
 * supplies one destination and deliberately excludes the service state machine. */
import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {stage} from '../../src/world/endless'
import {HZ,type HUD} from '../../src/contracts'
import {createPhysics,profile} from '../../src/sim'
import {endlessPilot} from './pilot'

const rows=[]
const trim=(n:number)=>+n.toFixed(3)
for(const index of [0,1,2]){
  const t=stage(index)
  for(const r of t.routes){
    const sim=await createPhysics({mode:'fare',solids:t.solids,
      spawn:{p:{...t.pickup,y:t.pickup.y+.08},q:{x:0,y:0,z:0,w:1}}})
    try{
      const pilot=endlessPilot([r.risk],false)
      const hud:HUD={targets:[{p:t.drop,type:'drop',label:t.title}],rider:index,stage:index,
        status:'driving',routes:t.routes,tick:0,limit:26*HZ,message:'',dwell:0,score:0,pending:0,
        progress:0,fareTicks:26*HZ,recovery:0}
      let car=sim.read(),airTicks=0,maxMph=0,miss=Infinity
      const walls=new Set(t.solids.filter(s=>s.kind==='wall').map(s=>s.id))
      while(hud.tick<hud.limit){
        const a=pilot({car,hud,mode:'fare',traffic:[]})
        car=sim.step(a,[])
        hud.tick++
        hud.fareTicks--
        if(car.airborne)airTicks++
        maxMph=Math.max(maxMph,car.speed/.44704)
        assert.ok(!car.wreck)
        assert.ok(!car.impacts.some(e=>walls.has(e.id)),r.risk+' hit a wall')
        miss=Math.hypot(car.p.x-t.drop.x,car.p.z-t.drop.z)
        if(miss<7&&car.speed<1)break
      }
      assert.ok(hud.tick<hud.limit)
      assert.ok(car.severity<.12)
      if(r.risk==='stunt')assert.ok(airTicks>=150)
      rows.push({index,risk:r.risk,name:r.name,distance_m:r.distance,time_s:trim(hud.tick/HZ),
        airTicks,peakMph:trim(maxMph),offset_m:trim(miss),severity:trim(car.severity)})
    }finally{sim.dispose()}
  }
}
const dir='docs/work/evidence/endless-geometry'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/drives.json',JSON.stringify({profile:profile.id,hz:HZ,rows},null,2)+'\n')
console.table(rows)
