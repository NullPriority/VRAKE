/** Geometry-only drive checks. These runs use fresh cars and no other
 * traffic so that the two jumps can be compared between districts. */
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {stage} from '../../src/world/endless'
import {HZ,type HUD} from '../../src/contracts'
import {createPhysics,profile} from '../../src/sim'
import {roadPilot} from './generation-pilot'

const rows=[]
const round=(n:number)=>+n.toFixed(3)
for(const index of [0,1,6]){
  const t=stage(index)
  for(const r of t.routes){
    const sim=await createPhysics({mode:'fare',endless:true,drivetrain:'awd',seed:42,solids:t.solids,
      spawn:{p:{...t.pickup,y:t.pickup.y+.08},q:{x:0,y:0,z:0,w:1}}})
    try{
      const pilot=roadPilot([r.risk])
      const hud:HUD={targets:[{p:r.destination,type:'drop',label:r.title}],rider:index,stage:index,
        status:'driving',routes:t.routes,tick:0,limit:(t.rideSeconds+6)*HZ,message:'',dwell:0,score:0,pending:0,
        progress:0,fareTicks:(t.rideSeconds+6)*HZ,recovery:0}
      let car=sim.read(),peak=0,miss=Infinity,launch
      const jumps=[]
      while(hud.tick<hud.limit){
        const input=pilot({car,hud,mode:'fare',traffic:[]})
        car=sim.step(input,[])
        hud.tick++
        hud.fareTicks--
        const s=t.pickup.z-car.p.z
        if(car.airborne&&!launch)launch={s,tick:hud.tick,p:car.p,speed:car.speed}
        if(!car.airborne&&launch){
          const seconds:number=(hud.tick-launch.tick)/HZ
          if(seconds>1)jumps.push({lip:round(launch.s),landing:round(s),seconds:round(seconds),
            drop:round(launch.p.y-car.p.y),lateralTravel:round(car.p.x-launch.p.x),launchMps:round(launch.speed)})
          launch=undefined
        }
        peak=Math.max(peak,car.speed/.44704)
        assert(!car.wreck)
        assert(!car.impacts.some(e=>e.id.includes('/edge/')),index+'/'+r.risk+' wall at '+s)
        miss=Math.hypot(car.p.x-r.destination.x,car.p.z-r.destination.z)
        if(miss<7&&car.speed<1)break
      }
      assert(hud.tick<hud.limit)
      assert.equal(jumps.length,r.risk==='fast'?0:2)
      const row={index,risk:r.risk,title:r.title,distance_m:r.distance,time_s:round(hud.tick/HZ),
        jumps,peakMph:round(peak),offset_m:round(miss),severity:round(car.severity)}
      console.log(JSON.stringify(row))
      rows.push(row)
    }finally{sim.dispose()}
  }
}
const dir='docs/work/evidence/course-r11'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/drives.json',JSON.stringify({profile:profile.id,hz:HZ,rows},null,2)+'\n')
