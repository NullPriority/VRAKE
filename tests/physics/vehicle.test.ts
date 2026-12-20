import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {neutral,type Actions,type Solid} from '../../src/contracts'
import {createYard} from '../../src/yard'
import {createPhysics,profile,Simulation} from '../../src/sim'
import {identity,invert,norm,rotate,sub,vec} from '../../src/sim/math'
import {Contacts} from '../../src/sim/contacts'

async function rig(x=0){
  const y=createYard()
  y.spawn.p.x=x
  return await createPhysics(y) as Simulation
}
const advance=(s:Simulation,n:number,a:Partial<Actions>={})=>{
  let c=s.read()
  for(let i=0;i<n;i++)c=s.step({...neutral(),...a},[])
  return c
}
const fixtures:Record<string,unknown>={profile}
test('V2 mass is counted once, sag, acceleration, braking, steering, service reverse and tools',async()=>{
  const s=await rig(-35)
  // Rapier applies additional mass properties during the first world.step().
  const rest=advance(s,240)
  const kg=s.cell.mass()+s.rails.reduce((n,r)=>n+r.body.mass(),0)
  assert(Math.abs(kg-1250)<.001)
  assert(rest.speed<.02&&rest.wheels.every(w=>w.contact&&Math.abs(w.center.y-profile.spring.radius)<.004))
  const accelerate=advance(s,190,{throttle:1})
  assert(accelerate.speed>10&&accelerate.wheels[2].load>accelerate.wheels[0].load)
  const steer=advance(s,65,{steer:1})
  assert(steer.p.x>-34.6)
  const brake=advance(s,35,{brake:1})
  assert(brake.wheels[0].load>brake.wheels[2].load&&brake.speed<steer.speed-1)
  const backing=advance(s,220,{brake:1})
  assert(backing.reverse&&backing.speed>1)
  const tools=advance(s,1,{kick:true,trim:true,clamp:true})
  assert(!tools.tools.kick&&!tools.tools.clamp&&tools.tools.trim&&!tools.reverse)
  fixtures.V2={kg,sagCenters:rest.wheels.map(w=>w.center),accelerate,steer,brake,backing}
  s.dispose()
})
test('V5C offset bumper impact, recovery keeps plastic state, then matched-input drive',async()=>{
  const a=await rig(12), b=await rig(12)
  const before=advance(a,800,{throttle:.2})
  let impact
  for(let i=0;i<160;i++){
    const c=advance(a,1,{throttle:.2})
    if(!impact&&c.impacts.some(v=>v.id==='pole'))impact=c
  }
  const after=a.read()
  assert(impact&&!after.wreck&&after.damage[1]>.3&&after.wheels[1].contact)
  advance(b,960)
  for(const s of [a,b])s.recover({...s.track.spawn,p:vec(-35,.04,0)})
  const recovered=advance(a,100)
  advance(b,100)
  assert.deepEqual(after.damage,recovered.damage)
  const damaged=advance(a,320,{throttle:1})
  const intact=advance(b,320,{throttle:1})
  assert(Math.abs(damaged.p.x-intact.p.x)>.5)
  fixtures.V5C={before,impact,after,recovered,damaged,intact,deviationM:damaged.p.x-intact.p.x}
  a.dispose();b.dispose()
})
test('V5D intentional barrel roll, torque budget, landing and collision-induced tumble',async()=>{
  const s=await rig()
  let flight=0,roll=0,minUp=1,peakWork=0,peakImpulse=0,landing
  for(let i=0;i<1100;i++){
    const c=advance(s,1,{throttle:i<950?1:0,brake:i>=950?1:0,trim:flight===1,roll:flight>0&&flight<=185?1:0})
    if(c.airborne){
      flight++;roll-=rotate(invert(c.q),c.omega).z*180/(Math.PI*120)
      minUp=Math.min(minUp,rotate(c.q,vec(0,1,0)).y)
      peakWork=Math.max(peakWork,s.air.work);peakImpulse=Math.max(peakImpulse,s.air.impulse)
    }else if(flight>0&&!landing)landing=c
  }
  const result=s.read()
  assert(roll>=360&&roll<366&&minUp<-.96&&result.wheels.every(w=>w.contact)&&!result.wreck)
  assert(peakWork<=profile.air.maxWork&&peakImpulse<=profile.air.maxImpulse)
  s.dispose()
  const t=await rig(6.3)
  let minTumble=1
  for(let i=0;i<1100;i++){
    const c=advance(t,1,{throttle:i<690?1:0})
    minTumble=Math.min(minTumble,rotate(c.q,vec(0,1,0)).y)
  }
  assert(minTumble<-.5)
  const comparisons=[]
  for(const [ticks,trim] of [[165,true],[185,false]] as const){
    const alternate=await rig()
    let air=0,degrees=0
    for(let i=0;i<1040;i++){
      const c=advance(alternate,1,{throttle:1,trim:trim&&air===1,roll:air>0&&air<=ticks?1:0})
      if(!c.airborne){if(air>0)break;continue}
      air++
      degrees-=rotate(invert(c.q),c.omega).z*180/(Math.PI*120)
    }
    assert(degrees<340&&degrees>295)
    comparisons.push({ticks,trim,degrees,air})
    alternate.dispose()
  }
  fixtures.V5D={commandTicks:185,rollDegrees:roll,minUp,peakWork,peakImpulse,flightTicks:flight,landing,result,minTumble,comparisons}
  t.dispose()
})
test('V3 roof support excludes air assistance and TRIM',async()=>{
  const t=createYard()
  t.spawn={p:vec(0,1.58,0),q:{x:0,y:0,z:1,w:0}}
  const s=await createPhysics(t) as Simulation
  advance(s,256)
  const c=advance(s,120,{roll:1,trim:true})
  assert(c.roof&&!c.airborne&&c.tools.trim&&c.speed<.01)
  fixtures.V3=c
  s.dispose()
})
test('V5E release transfers mass and momentum, recovery moves only attached parts',async()=>{
  const s=await rig(12)
  const release=advance(s,381,{throttle:1})
  assert.equal(release.detached?.length,1)
  const first=release.detached![0]
  assert(first.index===1&&first.epoch===1&&first.tick===380&&norm(first.omega)>1&&norm(first.v)>1)
  const failed=advance(s,99,{throttle:1})
  assert(failed.wheels[1].failed&&!failed.wheels[1].contact&&failed.wheels[1].load===0&&!failed.wreck)
  assert(norm(sub(first.p,failed.detached![0].p))>1)
  assert.equal(s.debris[0].clear,true)
  const verify=(sim:Simulation)=>{
    let mass=sim.cell.mass()
    for(const r of sim.rails)mass+=r.body.mass()
    for(const d of sim.debris){
      assert.equal(sim.rails[d.index].body.mass(),82)
      assert.equal(d.body.mass(),18)
      mass+=d.body.mass()
      assert(norm(d.release.momentumError)<.001)
      assert(norm(d.release.angularError)<.001)
      assert(d.release.workJ<=profile.wheel.releaseWorkFraction*d.release.plasticJ)
    }
    assert(Math.abs(mass-1250)<.001)
    return mass
  }
  const mass=verify(s)
  s.recover({...s.track.spawn,p:vec(-35,.04,0)})
  assert.deepEqual(s.read().detached,failed.detached)
  assert.deepEqual(s.read().damage,failed.damage)
  const afterward=advance(s,250,{throttle:1})
  assert(afterward.speed>3&&afterward.p.z< -5)
  assert(afterward.wheels[1].load===0&&afterward.wheels[1].contactPoint===undefined)
  assert(afterward.detached![0].p.x>10&&afterward.detached![0].p.y>.08)
  const t=await rig(24)
  const terminal=advance(t,700,{throttle:1})
  assert(terminal.wreck&&terminal.detached?.length===2)
  assert.deepEqual(terminal.detached!.map(d=>d.epoch),[1,2])
  assert.deepEqual(terminal.detached!.map(d=>d.index).sort(),[0,1])
  const terminalMass=verify(t)
  t.recover(t.track.spawn)
  assert.deepEqual(t.read(),terminal)
  const fresh=await rig(12)
  assert.deepEqual(fresh.read().detached,[])
  assert.equal(fresh.epoch,0)
  fixtures.V5E={mass,release,failed,afterward,terminalMass,terminal,
    measurements:[...s.debris,...t.debris].map(d=>d.release)}
  s.dispose(); t.dispose();fresh.dispose()
})
test('V5F complete WASM bytes and controller state repeat from tick zero',async()=>{
  async function replay(){
    const s=await rig(12)
    const digest=createHash('sha256')
    const checkpoints=[]
    const t=performance.now()
    for(let i=0;i<660;i++){
      const c=advance(s,1,{throttle:i<400?1:0,brake:i>=400?1:0,steer:i>530?1:0})
      if(i%60===59||i>=375&&i<=384||c.impacts.length){
        const bytes=s.snapshot()
        digest.update(bytes)
        checkpoints.push({tick:s.tick,contact:c.impacts.some(e=>e.id==='pole'),rest:s.rails[1].rest,epoch:s.epoch,
          bytes:bytes.length,digest:createHash('sha256').update(bytes).digest('hex')})
      }
    }
    const elapsed=performance.now()-t
    assert(checkpoints.some(e=>e.contact&&e.rest>0))
    assert(checkpoints.some(e=>e.tick===381&&e.epoch===1))
    assert.equal(checkpoints.at(-1)!.tick,660)
    // A changed application-only state must be detectable without any
    // change to Rapier's serialized bytes or the visible pose.
    const baseline=s.snapshot()
    assert.deepEqual(s.snapshot(),baseline)
    s.qualification++
    const changed=s.snapshot(), end=4+new DataView(baseline.buffer).getUint32(0,true)
    assert.deepEqual(changed.slice(0,end),baseline.slice(0,end))
    assert.notDeepEqual(changed.slice(end),baseline.slice(end))
    s.dispose()
    return {digest:digest.digest('hex'),elapsed,checkpoints}
  }
  const first=await replay(),second=await replay()
  assert.equal(first.digest,second.digest)
  assert.deepEqual(first.checkpoints,second.checkpoints)
  fixtures.V5F={first,second,units:'elapsed milliseconds per 660 physics ticks including checkpoints'}
})
test('episode hysteresis and rearm prevent repeated heavy events',()=>{
  const c=new Contacts()
  function emit(speed:number){
    c.observe('FL','road',speed,vec(),0)
    return c.reduce()
  }
  assert.equal(emit(11.2).length,1)
  assert.equal(emit(11.3).length,0)
  for(let i=0;i<12;i++)assert.equal(emit(.1).length,0)
  assert.equal(emit(8).length,1)
})
test('V1 tire datum, one-wheel curb, and loaded/unloaded travel',async()=>{
  const sim=await rig(-24)
  const {radius,rideLength,maxBump,extension}=profile.spring
  const socket=radius+rideLength
  const minY=socket-extension,maxY=socket-maxBump
  const rest=advance(sim,160)
  assert(Math.abs(rest.p.y)<.002)
  let peak=0,low=Infinity,maxDifference=0
  const curbHits:string[]=[]
  for(let i=0;i<500;i++){
    const c=advance(sim,1,{throttle:1})
    const [left,right]=c.wheels
    peak=Math.max(peak,left.center.y)
    low=Math.min(low,left.center.y)
    maxDifference=Math.max(maxDifference,left.center.y-right.center.y)
    for(const impact of c.impacts)if(impact.id==='curb'&&'part' in impact)curbHits.push(String(impact.part))
    assert(c.wheels.every(w=>w.center.y>=minY-.005&&w.center.y<=maxY+.005))
  }
  // The front is unloaded under acceleration, so check the rise relative
  // to the unaffected wheel rather than adding the curb to static ride.
  assert(peak>radius&&low<minY+.002&&maxDifference>.08)
  assert.deepEqual(curbHits,['wheel0','wheel2'])
  fixtures.V1={radius,socket,minY,maxY,peak,low,maxDifference,curbHits,restDatum:rest.p}
  sim.dispose()
})
test('SI2 first prop hit uses closing velocity, traffic gets no player impact, spent survives recovery',async()=>{
  const cases=[]
  for(const npc of [false,true]){
    const y=createYard()
    y.spawn.p.x=npc?-6:0
    const traffic:Solid={id:'traffic1',kind:'traffic',size:vec(1.8,1.6,4.1),q:identity,p:vec(0,.89,0)}
    y.solids.push({id:'crate-1',family:'crate',kind:'prop',p:vec(0,.5,-16),size:vec(1,1,1),q:identity})
    if(npc)y.solids.push(traffic)
    const s=await createPhysics(y) as Simulation
    let emitted=0
    for(let i=0;i<400;i++){
      const c=s.step({...neutral(),throttle:1},npc?[{...traffic,p:vec(0,.89,-8*(i+1)/120)}]:[])
      emitted+=c.impacts.filter(e=>e.id==='crate-1'&&e.direct).length
      if(s.pendingRemoval.length)assert(s.props.get('crate-1')?.isEnabled())
    }
    assert.equal(emitted,npc?0:1)
    assert.equal(s.breaks.length,1)
    assert.equal(s.breaks[0].direct,!npc)
    assert(s.breaks[0].speed>3&&!s.props.size)
    s.recover({...y.spawn,p:vec(0,.04,0)})
    const post=advance(s,320,{throttle:1})
    assert.equal(s.breaks.length,1)
    assert.deepEqual(post.broken,['crate-1'])
    cases.push({npc,emitted,first:s.breaks[0]})
    s.dispose()
  }
  fixtures.SI2=cases
})
test('SI2 detached wheel can break a sign but cannot credit the player',async()=>{
  const y=createYard()
  y.spawn.p.x=12
  y.solids.push({id:'sign-0',family:'sign',kind:'prop',p:vec(13.25,.5,-36.24),q:identity,size:vec(.2,1,1.2)})
  const s=await createPhysics(y) as Simulation
  for(let i=0;i<500;i++){
    const c=advance(s,1,{throttle:1})
    assert(!c.impacts.some(e=>e.id==='sign-0'))
  }
  assert.deepEqual(s.read().broken,['sign-0'])
  assert.equal(s.breaks.length,1)
  const [hit]=s.breaks
  assert(hit.part==='detached1'&&!hit.direct&&hit.epoch===1&&hit.tick>s.debris[0].tick)
  fixtures.detachedProperty=hit
  s.dispose()
})
test('FX contact/slip follows support and actual handbrake lock',async()=>{
  const s=await rig(-35)
  const steady=advance(s,180,{throttle:1})
  assert(steady.wheels.every(w=>w.contact&&w.contactPoint&&Math.abs(w.contactPoint.y)<.002&&!w.locked))
  const skid=advance(s,10,{handbrake:true,steer:.7})
  assert(skid.wheels.slice(2).every(w=>w.locked&&w.slipSpeed!>5))
  assert(skid.wheels.slice(0,2).every(w=>!w.locked&&Math.abs(w.lateralSlip!)>.1))
  s.dispose()
})
test.after(()=>{if(process.env.VRAKE_RECORD_PHYSICS==='1')writeFileSync('docs/work/evidence/physics/fixtures-v5.json',JSON.stringify(fixtures,null,2)+'\n')})
