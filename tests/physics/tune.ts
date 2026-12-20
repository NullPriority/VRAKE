import {createYard} from '../../src/yard'
import {neutral} from '../../src/contracts'
import {createPhysics,Simulation} from '../../src/sim'
import {rotate,invert,vec} from '../../src/sim/math'
const [, ,xx='0',duration='0',n='1150',throttle='1',stride='60',pitch='0',brake='950',extra='1000']=process.argv
const yard=createYard()
yard.spawn.p.x=+xx
const sim=await createPhysics(yard) as Simulation
let air=0, totalRoll=0
const start=performance.now()
for(let i=0;i<+n;i++){
 const c=sim.step({...neutral(),throttle:i<+brake?+throttle:0,brake:i>=+brake?1:0,roll:air>0&&air<=+duration?1:0,pitch:air>0&&air<=+extra?+pitch:0,trim:air===1&&+duration>0},[])
 if(c.airborne)air++
 const rate=rotate(invert(c.q),c.omega)
 const up=rotate(c.q,vec(0,1,0))
 totalRoll+=rate.z/120*180/Math.PI
 if(i%(+stride)===0||c.wreck||c.impacts.length){
  console.log(i, 'pos',...[c.p.x,c.p.y,c.p.z,c.speed].map(x=>x.toFixed(2)), 'up',...[up.x,up.y,up.z].map(x=>x.toFixed(2)), 'air',air,'roll',totalRoll.toFixed(2),'load',...c.wheels.map(w=>Math.round(w.load)), 'rest',...sim.rails.map(r=>Math.round(r.rest*1000)), c.impacts.map(e=>e.id+' '+e.speed))
 }
 if(c.wreck)break
}
console.log(performance.now()-start,sim.air)
sim.dispose()
