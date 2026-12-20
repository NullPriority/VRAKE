import {test} from 'node:test'
import assert from 'node:assert/strict'
import {HZ,neutral,type Car,type V} from '../../src/contracts'
import {Endless,shiftAward} from '../../src/modes/endless'
import {serviceTicks} from '../../src/modes/service'
import {stopTicks as dwellTicks} from '../../src/modes/curb'
import {createEndlessTrack} from '../../src/world'
import {stage} from '../../src/world/endless'
import {orient,v} from '../../src/world/streets'
import {createPhysics} from '../../src/sim'
import {Run} from '../../src/run'

const data=createEndlessTrack()
const first=stage(0)
const parts=data.solids.filter(o=>o.family==='rail')
const active=v(0,90,-13)
const at=(p:V,hit=false):Car=>({
  p,q:orient(0),speed:0,v:v(0,0,0),omega:v(0,0,0),damage:[0,0,0,0],severity:0,airborne:false,roof:false,reverse:false,
  wreck:false,broken:[],tools:{kick:true,clamp:true,trim:true},
  impacts:hit?parts.slice(0,3).map(s=>({id:s.id,speed:8,impulse:1000,direct:true,point:p})):[],
  wheels:Array.from({length:4},()=>({center:p,contact:true,load:3000,steer:0,spin:0,failed:false}))
})
function advance(f:Endless,p:V,n:number,hit=false){
  let h=f.initial()
  for(let i=0;i<n;i++)h=f.advance(at(p,hit),neutral()).hud
  return h
}
const board=(f:Endless)=>advance(f,first.pickup,serviceTicks)

test('Endless uses the actual curb, holds still and starts the fare only after seating',async()=>{
  const sim=await createPhysics(data)
  const f=new Endless(data),run=new Run(data,sim,f)
  try{
    assert.equal(run.frame.hud.tick,0)
    const h=run.frame.hud
    assert.equal(h.shiftTicks,90*HZ)
    assert.equal(h.service?.phase,'boarding')
    assert.equal(h.service.side,1)
    assert.deepEqual(h.service.path[0],first.curb)
    assert.ok(h.service.path.at(-1)!.x>1.28)
    for(let i=0;i<serviceTicks-1;i++)run.step({...neutral(),throttle:1,kick:true})
    assert.ok(run.frame.car.tools.kick)
    assert.equal(run.frame.hud.fareTicks,0)
    assert.ok(Math.hypot(run.frame.car.p.x,run.frame.car.p.z)<.2)
    run.step(neutral())
    assert.equal(run.frame.hud.passenger,'Nori')
    assert.equal(run.frame.hud.legTicks,run.frame.hud.legTotal)
    assert.equal(run.frame.hud.fareTicks,45*HZ)
    assert.equal(run.frame.hud.routes?.length,3)
  }finally{run.dispose()}
})
test('The timed shift pays five 40s fares then loses two seconds per rider down to 20s',()=>{
  const f=new Endless(data)
  const expected=[40,40,40,40,40,38,36,34,32,30,28,26,24,22,20,20,20]
  assert.equal(shiftAward(1000),20)
  let s=first
  for(const [index,seconds] of expected.entries()){
    if(index)advance(f,s.pickup,dwellTicks)
    const before=advance(f,s.pickup,serviceTicks)
    assert.equal(before.shiftAward,seconds)
    const drop=advance(f,s.drop,dwellTicks)
    assert.equal(drop.deliveries,index+1)
    assert.equal(drop.shiftAward,seconds)
    assert.equal(drop.shiftTicks,before.shiftTicks!-dwellTicks+seconds*HZ)
    const next=advance(f,s.drop,serviceTicks)
    assert.equal(next.shiftTicks,drop.shiftTicks)
    assert.equal(next.shiftAward,expected[index+1]??20)
    s=stage(index+1,next.stageX)
  }
  assert.deepEqual(f.ledger.filter(e=>e.event==='shift time').map(e=>e.value/HZ),expected)
})
test('A shift pays 40s for the first delivery, pauses for doors and counts the next pickup drive',()=>{
  const f=new Endless(data)
  board(f)
  const delivered=advance(f,first.drop,dwellTicks)
  assert.equal(delivered.deliveries,1)
  assert.equal(delivered.stage,0)
  assert.equal(delivered.service?.phase,'alighting')
  assert.ok(delivered.score>first.base)
  const next=advance(f,first.drop,serviceTicks)
  assert.equal(next.stage,1)
  assert.equal(next.legTicks,next.legTotal)
  assert.equal(next.shiftTicks,130*HZ-dwellTicks)
  assert.equal(next.shiftTicks,delivered.shiftTicks)
  assert.equal(next.targets[0].type,'pickup')
  const missed=advance(f,first.drop,next.shiftTicks!)
  assert.equal(missed.status,'timeout')
  assert.equal(missed.score,delivered.score)
  assert.equal(missed.pending,0)
  assert.deepEqual(f.advance(at(first.drop),neutral()).hud,missed)
})
test('Multiple contacts in one crash count once, a third incident costs driving time without ending the run',()=>{
  const f=new Endless(data)
  board(f)
  assert.equal(advance(f,active,35,true).mistakes,1)
  advance(f,active,HZ*2)
  assert.equal(advance(f,active,2,true).mistakes,2)
  advance(f,active,HZ*2)
  const out=advance(f,active,1,true)
  assert.equal(out.mistakes,3)
  assert.equal(out.status,'driving')
  assert.ok(out.shiftTicks!<90*HZ)
  const late=advance(f,active,46*HZ)
  assert.equal(late.bonus,0)
  assert.ok(late.pending>0)
  assert.equal(late.status,'driving')
  assert.equal(advance(f,first.drop,dwellTicks).deliveries,1)
})
test('A completed leg clears incident counts. Wreck takes priority over the same-tick delivery.',()=>{
  const f=new Endless(data)
  board(f)
  advance(f,active,1,true)
  advance(f,first.drop,dwellTicks)
  const next=advance(f,first.drop,serviceTicks)
  assert.equal(next.mistakes,0)
  const second=stage(1,next.stageX)
  const ride=advance(f,second.pickup,dwellTicks+serviceTicks)
  assert.equal(ride.passenger,'Kei')
  advance(f,second.drop,dwellTicks-1)
  const wreck=f.advance({...at(second.drop),wreck:true},neutral())
  assert.ok(!wreck.refill)
  assert.equal(wreck.hud.status,'wrecked')
  assert.equal(wreck.hud.score,next.score)
  assert.equal(wreck.hud.pending,0)
})
test('Running the shift clock out while carrying a passenger never creates a new offer or salvages pending tips',()=>{
  const f=new Endless(data)
  const start=board(f)
  const out=advance(f,active,start.shiftTicks!)
  assert.equal(out.status,'timeout')
  assert.equal(out.targets.length,0)
  assert.equal(out.score,0)
  assert.equal(out.pending,0)
  assert.equal(out.deliveries,0)
})

test('Each road commits once and only its own stop creates the next playable block',()=>{
  const starts=new Set<number>(),scores:number[]=[]
  for(const [i,r] of first.routes.entries()){
    const f=new Endless(data)
    board(f)
    const h=advance(f,r.via.find(p=>p.z< -110)!,1)
    assert(h.locked&&h.choice===r.risk&&h.nextX===r.nextPickup.x)
    const wrong=advance(f,first.routes[(i+1)%3].destination,dwellTicks)
    assert.equal(wrong.deliveries,0)
    assert.equal(wrong.choice,r.risk)
    assert.deepEqual(wrong.targets[0].p,r.destination)
    const drop=advance(f,r.destination,dwellTicks)
    assert.equal(drop.deliveries,1)
    scores.push(drop.score)
    const next=advance(f,r.destination,serviceTicks)
    assert.deepEqual(next.targets[0].p,r.nextPickup)
    assert.deepEqual(next.connector,r.connector)
    assert.equal(next.stageX,r.nextPickup.x)
    assert(!next.locked&&next.nextX===undefined)
    starts.add(next.stageX!)
    const offer=advance(f,r.nextPickup,dwellTicks+serviceTicks)
    assert(offer.passenger&&offer.routes?.every(x=>x.via[0].x===next.stageX))
  }
  assert.equal(starts.size,3)
  assert(scores[2]>scores[1]&&scores[1]>scores[0])
})
