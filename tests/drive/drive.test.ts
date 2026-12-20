import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {writeFileSync} from 'node:fs'
import {decode,encode} from '../../src/codec'
import {neutral,type Mode,type SetupOptions} from '../../src/contracts'
import {Run} from '../../src/run'
import {createPhysics,profile} from '../../src/sim'
import {lockedTire,roadForces} from '../../src/sim/drive'
import {Rally} from '../../src/sim/rally'
import {rotate,vec} from '../../src/sim/math'
import {createYard} from '../../src/yard'
import {handbrakeTurn} from './turn'

type Drive=SetupOptions['drivetrain']
const evidence:unknown[]=[]

test('RWD has a free front axle in both gears, with service braking on all four wheels',()=>{
  const wheel={load:3200,center:vec(),steer:0,spin:0,contact:true,failed:false}
  const rally=new Rally()
  for(const rear of [false,true]){
    for(const rwd of [false,true]){
      const powered=!rwd||rear
      const gas={...neutral(),throttle:1},stop={...neutral(),brake:1}
      for(const smooth of [false,true]){
        const drive=roadForces(3200,0,0,rear,rwd,false,false,gas,smooth?gas:undefined)
        const brake=roadForces(3200,12,0,rear,rwd,false,false,stop,smooth?stop:undefined)
        const reverse=roadForces(3200,0,0,rear,rwd,false,true,stop,smooth?stop:undefined)
        assert.equal(drive.longitudinal>0,powered)
        assert.equal(reverse.longitudinal<0,powered)
        assert(brake.longitudinal<0)
      }
      assert.equal(rally.forces(wheel,'asphalt',rear,gas,0,0,false,rwd).longitudinal>0,powered)
      assert(rally.forces(wheel,'asphalt',rear,stop,12,0,false,rwd).longitudinal<0)
    }
  }
})

test('A locked tire dissipates energy along the slip vector through sideways and reverse motion',()=>{
  for(const long of [-12,-.01,0,.01,12])for(const side of [-6,0,6]){
    const f=lockedTire(1600,long,side)
    assert(f.longitudinal*long+f.side*side<=0)
    assert(Math.abs(f.longitudinal*side-f.side*long)<1e-6)
    assert(Math.hypot(f.longitudinal,f.side)<=f.grip+1e-6)
  }
})

async function turn(mode:Mode,drivetrain:Drive,direction:number,apply=true){
  const track=createYard()
  track.drivetrain=drivetrain
  track.mode=mode
  // Match surfaces in the control runs, clear of the adjacent crash lane.
  track.solids=track.solids.filter(s=>s.id==='testbed')
  const sim=await createPhysics(track)
  const launch=mode==='descent'?(drivetrain==='awd'?183:216):mode==='fare'?256:undefined
  const tape=handbrakeTurn(drivetrain,direction,launch)
  let c=sim.read(),angle=0,prev=0,maxStep=0,maxYawChange=0,locked=0,entry=0,peakRearSlip=0
  try{
    for(const input of tape){
      const a=decode(encode(input)),before=c
      if(input.handbrake&&!entry)entry=before.speed
      if(!apply)a.handbrake=false
      c=sim.step(a,[])
      assert(!c.wreck&&!c.airborne&&!c.reverse&&!c.drift?.boost&&!c.severity)
      const nose=rotate(c.q,vec(0,0,-1))
      const heading=Math.atan2(nose.x,-nose.z)
      const delta=Math.atan2(Math.sin(heading-prev),Math.cos(heading-prev))*180/Math.PI
      angle+=delta
      prev=heading
      maxStep=Math.max(maxStep,Math.abs(delta))
      maxYawChange=Math.max(maxYawChange,Math.abs(c.omega.y-before.omega.y))
      if(input.handbrake)for(const w of c.wheels.slice(2))peakRearSlip=Math.max(peakRearSlip,Math.abs(w.lateralSlip!))
      if(a.handbrake){
        locked++
        for(const [i,w] of c.wheels.entries()){
          assert(w.contact)
          assert.equal(w.locked,i>=2)
          assert.equal(w.spin===before.wheels[i].spin,i>=2)
        }
      }else assert(c.wheels.every(w=>!w.locked))
    }
    if(apply){
      assert.equal(locked,100)
      assert(entry>=15&&entry<15.1&&peakRearSlip>6)
      assert(Math.abs(angle*direction-180)<6)
      assert(maxStep<1.5&&maxYawChange<.08)
      assert(c.v.z>11&&Math.abs(c.omega.y)<.02&&c.wheels.every(w=>w.contact))
    }else assert(Math.abs(angle)<65)
    evidence.push({mode,drivetrain,direction,locked,entry,peakRearSlip,angle,maxStep,maxYawChange,exit:c.v})
  }finally{sim.dispose()}
}
for(const drive of ['awd','rwd'] as const){
  test(drive+' completes a controlled 180 in both directions and accelerates out',async()=>{
    await turn('yard',drive,1)
    await turn('yard',drive,-1)
    await turn('yard',drive,1,false)
    await turn('descent',drive,1)
    await turn('fare',drive,1)
  })
}

test('A new Run reproduces each complete yard maneuver from the encoded tape',async()=>{
  for(const drivetrain of ['awd','rwd'] as const){
    const tape=handbrakeTurn(drivetrain)
    const first=await Run.start('yard',0,false,{drivetrain,seed:42})
    const replay=await Run.start('yard',0,false,drivetrain==='awd'?undefined:{drivetrain,seed:42})
    try{
      for(const a of tape){
        first.step(a)
        replay.step(decode(encode(a)))
      }
      const c=first.frame.car
      assert.equal(first.frame.hud.tick,tape.length)
      assert(c.v.z>11&&rotate(c.q,vec(0,0,-1)).z>.999&&!c.severity)
      assert.deepEqual(first.sim.snapshot!(),replay.sim.snapshot!())
    }finally{first.dispose();replay.dispose()}
  }
})

test.after(()=>{
  if(process.env.VRAKE_RECORD_PHYSICS==='1')
    writeFileSync('docs/work/evidence/drivetrain/turns.json',JSON.stringify({id:profile.id,hz:profile.hz,evidence},null,2)+'\n')
})
