/** Full-throttle runs from rest on level ground with the actual tire model.
 * Measure a separate braking sweep from a common speed for every case. */
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
import {createPhysics,profile} from '../src/sim'
import {neutral,HZ,type Surface,type Track} from '../src/contracts'
import {vec,identity} from '../src/sim/math'
const out=process.argv[2]||'scratch/speed'
const rows=[]
const mph=.44704
const n=(x:number)=>Math.round(x*100)/100
for(const mode of ['fare','descent'] as const)for(const drivetrain of ['awd','rwd'] as const)for(const surface of (process.argv[3]==='baseline'||mode==='descent'?['asphalt']:['asphalt','dirt','snow']) as Surface[]){
 const track:Track={mode,drivetrain,endless:mode==='fare',solids:[{kind:'road',id:'paving',surface,p:vec(0,-.5,-750),q:identity,size:vec(200,1,1600)}],spawn:{p:vec(0,.04,0),q:identity}}
 const stats={s30:0,s60:0,s100:0,mph5:0,mph10:0,mph20:0,brakeMetres:0,brakeSeconds:0}
 for(const brake of [false,true]){
  const sim=await createPhysics(track)
  let at=0,start=0
  try{
   for(let i=0;i<90;i++)sim.step(neutral(),[])
   for(let tick=1;tick<=20*HZ;tick++){
    const c=sim.step({...neutral(),throttle:at?0:1,brake:at?1:0},[])
    if(brake){
      if(!at&&c.speed>=60*mph){at=tick;start=c.p.z}
      if(at&&c.speed<.5){stats.brakeMetres=n(start-c.p.z);stats.brakeSeconds=n((tick-at)/HZ);break}
    }else{
     for(const speed of [30,60,100] as const){
      const k=('s'+speed) as 's30'|'s60'|'s100'
      if(!stats[k]&&c.speed>=speed*mph)stats[k]=n(tick/HZ)
     }
     if(tick===5*HZ)stats.mph5=n(c.speed/mph)
     if(tick===10*HZ)stats.mph10=n(c.speed/mph)
     if(tick===20*HZ)stats.mph20=n(c.speed/mph)
    }
    assert(!c.wreck)
   }
  }finally{sim.dispose()}
 }
 rows.push({mode,drivetrain,surface,...stats})
}
console.table(rows)
mkdirSync(out,{recursive:true})
writeFileSync(out+'/pace.json',JSON.stringify({profile:profile.id,rows},null,2))
