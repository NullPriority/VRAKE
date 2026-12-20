import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {neutral,type Track,type Surface,type Actions,type Car} from '../../src/contracts'
import {createPhysics,profile,type Simulation} from '../../src/sim'
import {vec,identity,rotate} from '../../src/sim/math'
import {response} from './response'

function lot(surface:Surface='asphalt'):Track{
  return {mode:'descent',spawn:{p:vec(0,.04,0),q:identity},solids:[{
    id:'floor',kind:'road',surface,p:vec(0,-.5,0),q:identity,size:vec(600,1,600)}]}
}
const record:Record<string,unknown>={source:'Descent-only physical fixtures',profile}
const reading=(c:Car)=>({p:c.p,speedMps:c.speed,rollDeg:-Math.asin(rotate(c.q,vec(0,1)).x)*180/Math.PI,
  loadN:c.wheels.map(w=>w.load),surface:c.wheels.map(w=>w.surface),drift:c.drift})
const advance=(sim:Simulation,n:number,a:Partial<Actions>)=>{
  let c=sim.read()
  for(let i=0;i<n;i++)c=sim.step({...neutral(),...a},[])
  return c
}

test('R1 traction surfaces affect acceleration and braking through measured contact loads',async()=>{
  const rows=[]
  for(const surface of ['asphalt','rumble','gravel','dirt','paint'] as const){
    const sim=await createPhysics(lot(surface)) as Simulation
    const driving=reading(advance(sim,360,{throttle:1})),braking=reading(advance(sim,60,{brake:1}))
    assert(driving.surface.every(s=>s===surface))
    assert(driving.loadN[0]<driving.loadN[2]&&braking.loadN[0]>braking.loadN[2])
    rows.push({surface,driving,braking})
    sim.dispose()
  }
  for(let i=1;i<rows.length;i++)assert(rows[i].driving.speedMps<rows[i-1].driving.speedMps)
  const yard=await createPhysics({...lot(),mode:'yard'}) as Simulation
  const reference=reading(advance(yard,360,{throttle:1}))
  assert(rows[0].driving.speedMps>reference.speedMps+4)
  record.R1={rows,yard:reference}
  yard.dispose()
})

test('R2 split wheel contacts on a welded 16% berm cause measured roll and load transfer',async()=>{
  const track=lot()
  track.solids=[]
  track.spawn.p.y=.12
  for(const side of [-1,1]){
    const points=[]
    for(let i=0;i<22;i++){
      const z=6-i*4,slope=side>0?.16:0
      const point=(x:number,y:number)=>vec(x,slope*x,y)
      const a=point(side===1?0:-10,z),b=point(side===1?10:0,z)
      const c=point(side===1?10:0,z-4),d=point(side===1?0:-10,z-4)
      points.push(a,b,c,a,c,d)
    }
    track.solids.push({id:'bank'+side,kind:'road',surface:side===1?'rumble':'asphalt',
      points,p:vec(),size:vec(1,1,1),q:identity})
  }
  const sim=await createPhysics(track) as Simulation
  const resting=reading(advance(sim,100,{}))
  assert.deepEqual(resting.surface,['asphalt','rumble','asphalt','rumble'])
  assert(resting.rollDeg>4&&resting.rollDeg<6&&resting.loadN[0]>resting.loadN[1]+200)
  let c=sim.read(),unloaded=0
  for(let i=0;i<260;i++){
    c=advance(sim,1,{throttle:1})
    const contact=c.wheels.filter(w=>w.contact).length
    if(contact<4)unloaded++
    assert(!c.airborne&&contact>=3&&!c.wreck)
  }
  assert(c.p.z< -15&&unloaded<=2)
  record.R2={resting,driving:reading(c),oneWheelUnloadedTicks:unloaded}
  sim.dispose()
})

type Case='straight-entry'|'flick'|'handbrake'|'flick-no-pulse'|'flick-no-counter'|'held'
async function corner(kind:Case,power=.85){
  const sim=await createPhysics(lot()) as Simulation
  const flick=kind.startsWith('flick')
  let c=sim.read()
  while(c.speed<22&&sim.tick<500)c=advance(sim,1,{throttle:1})
  assert(c.speed>=22)
  const launch=sim.tick
  const tape=createHash('sha256')
  const states=createHash('sha256')
  const samples=[]
  const pulses:number[]=[]
  let peak=0,chain=0,tilt=0,work=0,maxFlick=0,outsideMin=0,outsideMax=0
  let measuredAt=0,exitSpeed=0,recovery=0
  for(let i=flick?-25:0;i<400;i++){
    const a=neutral()
    a.throttle=i<78?power:i<110?.5:.85
    a.handbrake=kind==='handbrake'&&i<25
    a.steer=kind==='held'?.85:i<0?-.9:i<78?.85:i<110&&kind!=='flick-no-counter'?-.5:0
    // A/B intervention on an isolated control run only. Identical inputs and steering.
    if(kind==='flick-no-pulse')sim.rally!.pulse=0
    c=sim.step(a,[])
    const d=c.drift!,r=sim.rally!
    peak=Math.max(peak,d.slip)
    chain=Math.max(chain,d.chain)
    maxFlick=Math.max(maxFlick,r.flickStrength)
    outsideMin=Math.min(outsideMin,r.outside)
    outsideMax=Math.max(outsideMax,r.outside)
    tilt=Math.max(tilt,Math.abs(reading(c).rollDeg))
    if(d.boost===1){
      pulses.push(i)
      measuredAt=i+profile.rally.boostTicks
      recovery=d.slip
    }
    if(i===measuredAt)exitSpeed=c.speed
    if(d.boost>0)work++
    if(i%30===0||d.boost===1||i===measuredAt)samples.push({i,...reading(c)})
    if(i%60===0)states.update(sim.snapshot())
    tape.update(JSON.stringify(a))
    assert(!c.wreck)
  }
  sim.dispose()
  return {kind,power,launch,peak,chain,tilt,maxFlick,outsideMin,outsideMax,pulses,measuredAt,exitSpeed,
    recovery,pulseTicks:work,samples,inputSha:tape.digest('hex'),digest:states.digest('hex')}
}

test('R3 loaded reversal and handbrake initiate recoverable slides and finite throttle-dependent boosts',async()=>{
  const plain=await corner('straight-entry'),flick=await corner('flick'),lock=await corner('handbrake')
  const coast=await corner('flick-no-counter'),control=await corner('flick-no-pulse')
  const held=await corner('held'),repeat=await corner('flick')
  const light=await corner('flick',.3),prior=await corner('flick',.6),full=await corner('flick',1)
  // Continuous grip release can respond a little to unwinding the steering.
  assert(plain.peak<10&&plain.pulses.length===0&&plain.maxFlick<.4)
  assert(light.peak<prior.peak&&prior.peak<flick.peak&&flick.peak<full.peak)
  assert(!light.pulses.length&&!prior.pulses.length)
  assert(flick.peak>18&&flick.maxFlick>.75&&flick.chain>=48)
  assert(flick.outsideMin<-.35&&flick.outsideMax>.5&&flick.tilt>3)
  assert(lock.peak>15&&lock.pulses.length===1)
  assert(flick.peak+3<coast.peak&&flick.pulses[0]<coast.pulses[0])
  assert(flick.pulses.length===1&&Math.abs(flick.recovery)<7)
  assert.equal(flick.pulseTicks,profile.rally.boostTicks)
  assert.equal(control.inputSha,flick.inputSha)
  assert.equal(control.measuredAt,flick.measuredAt)
  const delta=flick.exitSpeed-control.exitSpeed
  assert(delta>.6&&delta<2.3)
  assert(!held.pulses.length)
  assert.deepEqual(repeat,flick)
  record.R3={plain,flick,lock,coast,control,held,light,prior,full,pulseDeltaMps:delta}
})

test('R4 stationary reversals, taps and handbrake loops cannot earn a pulse',async()=>{
  const sim=await createPhysics(lot()) as Simulation
  for(let tick=0;tick<240;tick++){
    const c=advance(sim,1,{steer:tick%2?1:-1,handbrake:true})
    assert.equal(c.drift?.charge,0)
    assert.equal(c.drift?.boost,0)
    assert.equal(sim.rally?.flick,0)
  }
  advance(sim,300,{throttle:1})
  for(let i=0;i<600;i++){
    const c=advance(sim,1,{steer:1,handbrake:true,throttle:1})
    assert.equal(c.drift?.boost,0)
  }
  record.R4=reading(sim.read())
  sim.dispose()
})
test('R5 both modes lean, brake dive and pitch at finite pedal slew',async()=>{
  for(const mode of ['descent','fare'] as const){
    const r=await response(mode)
    assert(r.peakRoll>5&&r.peakRoll<8)
    assert(r.launchPitch>1.5&&r.brakeDive>1.8)
    assert(r.maxTransfer>.65&&r.maxTransfer<.95)
    assert(r.peakAccelerationChange<4)
    assert(r.ticksTo2Degrees>10&&r.ticksTo2Degrees<30)
  }
})
test.after(()=>{
  if(process.env.VRAKE_RECORD_PHYSICS==='1')
    writeFileSync('docs/work/evidence/physics/rally-v5.json',JSON.stringify(record,null,2)+'\n')
})
