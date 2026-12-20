import {test} from 'node:test'
import assert from 'node:assert/strict'
import {neutral} from '../../src/contracts'
import {createPhysics,profile} from '../../src/sim'
import {invert,rotate,vec} from '../../src/sim/math'
import {createYard} from '../../src/yard'

type Course='descent'|'fare'

// Isolate the two driving profiles on the same launch, with no traffic.
// All motion comes from the throttle, handbrake and axis inputs.
function course(mode:Course){
  const track=createYard()
  track.mode=mode
  track.endless=mode==='fare'
  return track
}

async function jump(mode:Course,pitch:number,roll=0,yaw=0,bank=0){
  const track=course(mode)
  if(bank){
    const floor=track.solids[0]
    floor.p.z=-42
    floor.size.z=164
    track.solids.push({...floor,id:'bank',p:vec(0,-.5,-207),size:vec(100,1,166),
      q:{...floor.q,z:Math.sin(bank/2),w:Math.cos(bank/2)}})
  }
  const sim=await createPhysics(track)
  let air=0,touch=0,pulses=0,angles=vec(),up=1,speed=0,judgements=0
  // Match the original takeoff speed under the stronger upper pedal curve.
  const launch=mode==='descent'?.924:1
  const hold=(ticks:number)=>air>0&&air<=Math.abs(ticks)?Math.sign(ticks):0
  try{
    for(let i=1;i<=1160;i++){
      const car=sim.step({...neutral(),throttle:touch?0:launch,pitch:hold(pitch),roll:hold(roll),steer:hold(yaw)},[])
      assert(!car.wreck&&!car.tools.trim&&!car.tools.clamp)
      if(car.airborne&&!touch){
        air++
        const w=rotate(invert(car.q),car.omega)
        const deg=180/Math.PI/profile.hz
        angles.x+=w.x*deg
        angles.y+=w.y*deg
        angles.z+=w.z*deg
        up=Math.min(up,rotate(car.q,vec(0,1)).y)
        speed=Math.hypot(car.v.x,car.v.z)
      }
      if(!car.airborne&&air&&!touch)touch=i
      if(car.landing?.tick===i)judgements++
      if(car.flowBoost?.kind==='landing')pulses++
      if(touch&&i===touch+70){
        assert.equal(judgements,1)
        assert(car.wheels.every(w=>w.contact)&&!car.airborne)
        return {angles,up,pulses,speed,exit:Math.hypot(car.v.x,car.v.z),grade:car.landing!.grade}
      }
    }
    assert.fail('Did not reach the receiver')
  }finally{sim.dispose()}
}

async function patch(mode:Course,grass:boolean,kick:boolean){
  const track=course(mode)
  const floor=track.solids[0]
  floor.p.z=0
  floor.size.z=110
  track.solids=[floor,{...floor,id:'patch',surface:grass?'grass':'asphalt',p:vec(0,-.5,-110)}]
  const sim=await createPhysics(track)
  try{
    let c=sim.read(),pulses=0
    for(let i=0;i<650&&c.p.z>-57;i++)c=sim.step({...neutral(),throttle:1},[])
    assert(c.wheels.every(w=>w.surface===(grass?'grass':'asphalt')))
    const before=c.speed
    for(let i=0;i<50;i++){
      c=sim.step({...neutral(),throttle:1,kick:kick&&(i===0||i===44)},[])
      if(c.flowBoost?.kind==='boost')pulses++
    }
    assert.equal(pulses,kick?profile.tools.kick:0)
    assert.equal(c.tools.kick,!kick)
    return c.speed-before
  }finally{sim.dispose()}
}

for(const mode of ['descent','fare'] as const){
  test(mode+' rewards a matched bank and scrubs speed on off-angle touchdown',async()=>{
    // The stronger city launch requires one more tick of roll to balance
    // wheel loads on the bank. Both runs use the same throttle and pitch.
    const matched=await jump(mode,-21,mode==='fare'?-15:-14,0,.18)
    const missed=await jump(mode,-21,0,0,.18)
    assert.equal(matched.grade,'Clean')
    assert.notEqual(missed.grade,'Clean')
    assert(matched.pulses>0&&missed.pulses===0)
    assert(matched.exit>missed.exit+1.5)
  })

  test(mode+' uses angular momentum for flips, roll and graduated bumper yaw',async()=>{
    const flip=await jump(mode,-162),back=await jump(mode,156),roll=await jump(mode,-21,185)
    for(const run of [flip,back,roll]){
      assert(run.up<-.98&&run.grade==='Clean'&&run.pulses>0)
      assert(run.exit>run.speed*.95)
    }
    assert(flip.angles.x< -370&&back.angles.x>335&&roll.angles.z< -355)
    const tap=await jump(mode,-21,0,10),held=await jump(mode,-21,0,30)
    assert(tap.angles.y< -1&&tap.angles.y> -5&&tap.grade==='Clean')
    assert(held.angles.y< -17&&held.pulses===0&&held.exit<tap.exit-2)
  })

  test(mode+' loses speed on grass and can spend one timed boost crossing it',async()=>{
    assert(await patch(mode,false,false)>1)
    assert(await patch(mode,true,false)< -2)
    assert(await patch(mode,true,true)>4)
  })

  test(mode+' pays a recovered slide with thrust and half a boost charge',async()=>{
    const track=course(mode)
    track.solids=track.solids.slice(0,1)
    const sim=await createPhysics(track)
    try{
      let c=sim.read(),pulse=0,gain=0
      for(let i=1;i<=440&&c.speed<22;i++)c=sim.step({...neutral(),throttle:1,kick:i===30},[])
      for(let i=0;i<420;i++){
        const charge=c.boostCharge!
        c=sim.step({...neutral(),throttle:i<78?.85:i<110?.5:.85,
          handbrake:i<(mode==='descent'?28:44),steer:i<78?.85:i<110?-.5:0},[])
        if(c.flowBoost?.kind==='drift'){
          pulse++
          gain=Math.max(gain,c.boostCharge!-charge)
        }
      }
      assert.equal(pulse,profile.rally.boostTicks)
      assert(gain>=profile.course.skillCredit)
    }finally{sim.dispose()}
  })
}
