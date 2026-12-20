import {Run} from '../../src/run'
import {endlessPilot} from '../endless/pilot'
import {rotate,vec} from '../../src/sim/math'
import type {V} from '../../src/contracts'
import {Tape} from '../../src/tape'
const shape=(s:number)=>Math.min(1,Math.max(0,s))**2*(3-2*Math.min(1,Math.max(0,s)))

export async function drive(seed:number,bias=0,max=29){
 const opts={seed,drivetrain:'awd' as const}
 const run=await Run.start('fare',0,true,opts)
 const driver=endlessPilot(['safe'],true,{max,corner:8,brake:6,alley:22,stop:7,look:.68,center:4})
 const tape=new Tape('fare',0,true,opts)
 const samples=[]
 let rise=0,flight=0,impulses=0,prev:V|undefined
 try{
  while(run.frame.hud.tick<3260&&run.frame.hud.status==='driving'){
   const frame=run.frame,{car,hud}=frame
   const bed=car.carrier!
   const forward=rotate(bed.q,vec(0,0,-1))
   const x=(z:number)=>bed.p.x+forward.x*(z-bed.p.z)/forward.z
   const aim=(p:V)=>({...p,x:p.x+(x(p.z)-p.x+bias)*shape((-p.z-108)/58)*shape((277+p.z)/48)})
   const a=driver({...frame,hud:{...hud,routes:hud.routes?.map(r=>({...r,via:r.via.map(aim)}))}})
   if(car.p.z< -273||car.wreck)break
   if(car.p.z< -165){
    if(car.airborne)flight++
    if(car.impacts.some(i=>i.id.startsWith('hauler/')))impulses++
    rise=Math.max(rise,car.p.y-bed.p.y)
    if(hud.tick%15===0)samples.push({tick:hud.tick,station:-car.p.z,x:car.p.x,y:car.p.y,gap:x(car.p.z)-car.p.x,vy:car.v.y,air:car.airborne,speed:car.speed,truck:bed.p,roll:car.q.z,damage:car.severity,truckSpeed:prev?Math.hypot(bed.p.x-prev.x,bed.p.z-prev.z)*120:0})
   }
   prev=bed.p
   tape.append([a],run.step(a))
  }
  return {seed,flight,rise,impulses,samples,hits:run.frame.car.severity,landing:run.frame.car.landing,record:tape.finish(run.frame,false)}
 }finally{run.dispose()}
}
