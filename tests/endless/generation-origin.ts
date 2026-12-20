/** Stress geometry, drive input and service across windows eight districts
 * apart. All positions checked here are the public, absolute world values. */
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
import {Run} from '../../src/run'
import {createEndlessTrack,createRules} from '../../src/world'
import {stage} from '../../src/world/endless'
import {createPhysics} from '../../src/sim'
import {HZ} from '../../src/contracts'
import {endlessPilot} from './pilot'

const rounded=(x:number)=>+x.toFixed(5)
async function stream(start:number){
  const track=createEndlessTrack(start)
  const sim=await createPhysics(track)
  const run=new Run(track,sim,createRules(track))
  const pilot=endlessPilot(['stunt','safe'],false)
  let switchDistance=0, switchError=0, switchTick=0, maxStep=0, shiftDistance=0
  const drops=[]
  try{
    while(run.frame.hud.tick<70*HZ&&run.frame.hud.status==='driving'&&(run.frame.hud.deliveries??0)<2){
      const before=run.frame
      const {car,hud}=run.step(pilot(before))
      const distance=Math.hypot(car.p.x-before.car.p.x,car.p.y-before.car.p.y,car.p.z-before.car.p.z)
      maxStep=Math.max(maxStep,distance)
      if(before.hud.stage!==hud.stage){
        const actual=sim.read()
        switchTick=hud.tick
        switchDistance=distance
        switchError=Math.hypot(actual.p.x-car.p.x,actual.p.y-car.p.y,actual.p.z-car.p.z)
        assert.equal(hud.stage,start+1)
        assert(actual.wheels.every(w=>w.contact))
      }
      if(switchTick&&hud.tick===switchTick+1){
        shiftDistance=distance
        assert(car.wheels.every(w=>w.contact))
        assert(!car.airborne&&distance<.025)
      }
      assert(!car.wreck&&hud.mistakes===0)
      if(hud.deliveries!==before.hud.deliveries){
        const target=stage(hud.stage!).drop
        const miss=Math.hypot(car.p.x-target.x,car.p.z-target.z)
        drops.push({index:hud.stage,tick:hud.tick,offset_m:rounded(miss),speedMps:rounded(car.speed)})
      }
    }
    assert.equal(drops.length,2)
    assert(switchTick>0&&switchDistance<.025&&switchError<.002&&maxStep<.4)
    return {start,switchTick,switchDistance_m:rounded(switchDistance),shiftDistance_m:rounded(shiftDistance),switchError_m:rounded(switchError),
      maxStep_m:rounded(maxStep),drops,score:run.frame.hud.score,damage:rounded(run.frame.car.severity)}
  }finally{run.dispose()}
}

const rows=[]
for(const start of [7,55,999999]){
  const row=await stream(start)
  console.log(JSON.stringify(row))
  rows.push(row)
}
const dir='docs/work/evidence/endless-geometry'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/origin.json',JSON.stringify({hz:HZ,rows},null,2)+'\n')
