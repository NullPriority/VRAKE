import {neutral,type Track,type Mode} from '../../src/contracts'
import {createPhysics,profile} from '../../src/sim'
import {vec,identity,rotate,invert} from '../../src/sim/math'
import {writeFileSync} from 'node:fs'

/** Matched normalized input trace. Run on both reference commits. */
export async function response(mode:Mode){
  const track:Track={mode,spawn:{p:vec(0,.04,0),q:identity},solids:[{
    id:'floor',kind:'road',surface:'asphalt',p:vec(0,-.5,0),q:identity,size:vec(800,1,800)}]}
  const sim=await createPhysics(track)
  const samples=[]
  let peakRoll=0,brakeDive=0,launchPitch=0,peakRollRate=0,peakAccelerationChange=0
  let prevV=0,prevA=0,peakSlip=0,allInside=0,t50=0
  const steerAt=325
  for(let i=0;i<700;i++){
    const input=neutral()
    input.throttle=i<275?1:i<495?.34:i<590?.22:0
    input.steer=i>=steerAt&&i<465?.73:0
    input.brake=i>=590?.83:0
    const c=sim.step(input,[])
    const up=rotate(c.q,vec(0,1)),f=rotate(c.q,vec(0,0,-1)),local=rotate(invert(c.q),c.v)
    const roll=Math.atan2(up.x,up.y)*180/Math.PI,pitch=Math.asin(f.y)*180/Math.PI
    const slip=Math.atan2(-local.x,-local.z)*180/Math.PI
    const loads=c.wheels.map(w=>w.load)
    const transfer=(loads[0]+loads[2]-loads[1]-loads[3])/Math.max(1,loads.reduce((a,b)=>a+b))
    const acc=(c.speed-prevV)*120
    if(i>20)peakAccelerationChange=Math.max(peakAccelerationChange,Math.abs(acc-prevA))
    if(i>=steerAt&&i<590){
      peakRoll=Math.max(peakRoll,Math.abs(roll))
      peakRollRate=Math.max(peakRollRate,Math.abs(rotate(invert(c.q),c.omega).z))
      peakSlip=Math.max(peakSlip,Math.abs(slip))
      allInside=Math.max(allInside,Math.abs(transfer))
      if(!t50&&Math.abs(roll)>=2)t50=i-steerAt
    }
    if(i>=590)brakeDive=Math.max(brakeDive,-pitch)
    if(i<275)launchPitch=Math.max(launchPitch,pitch)
    if(i%10===0)samples.push({tick:i,speed:c.speed,acc,roll,pitch,slip,transfer,loads})
    prevA=acc;prevV=c.speed
  }
  sim.dispose()
  return {peakRoll,peakRollRate,ticksTo2Degrees:t50,brakeDive,launchPitch,peakAccelerationChange,peakSlip,maxTransfer:allInside,samples}
}
if(process.argv[1]?.endsWith('response.ts')){
 const result={id:profile.id,descent:await response('descent'),fare:await response('fare')}
 for(const mode of ['descent','fare'] as const)console.log(mode,{...result[mode],samples:undefined})
 if(process.env.VRAKE_RECORD_PHYSICS==='1')writeFileSync('docs/work/evidence/physics/'+profile.id+'-response.json',JSON.stringify(result,null,2)+'\n')
}
