import assert from 'node:assert/strict'
import {test} from 'node:test'
import {HZ,neutral,type Car,type V} from '../../src/contracts'
import {bays,stops,buildStreets,orient,v} from '../../src/world/streets'
import {award,Style} from '../../src/modes/style'
import {Fare,dwellTicks,jobs,shiftTicks,waypoint} from '../../src/modes/fare'

const car=(p:V,change:Partial<Car>={}):Car=>({
  p,q:orient(0),v:v(0,0,0),omega:v(0,0,0),speed:0,airborne:false,roof:false,
  wheels:Array.from({length:4},()=>({center:v(0,0,0),steer:0,spin:0,contact:true,failed:false,load:3200})),
  damage:[0,0,0,0],severity:0,wreck:false,tools:{kick:true,trim:true,clamp:true},reverse:false,
  impacts:[],broken:[],...change
})
const create=()=>new Fare(buildStreets('fare'))
function dwell(f:Fare,p:V,n=dwellTicks){
  let h=f.initial()
  for(let i=0;i<n;i++)h=f.advance(car(p),neutral()).hud
  return h
}
const hit={id:'crate-1',speed:9,impulse:32,point:v(0,0,0),direct:true}
test('Fare formula and nested ceilings',()=>{
  assert.equal(award(900,18,60,380,120).pending,1535)
  assert.equal(award(900,18,60,900,400).pending,1710)
  assert.equal(award(900,60,60,0,400).pending,1575)
})
test('Stance and heavy impact break dwell. No award on boarding tick, wreck precedes delivery',()=>{
  const f=create()
  dwell(f,bays[0],47)
  assert.equal(f.advance(car(bays[0],{roof:true}),neutral()).hud.dwell,0)
  dwell(f,bays[0],47)
  assert.equal(f.advance(car(bays[0],{impacts:[{...hit,id:'rail',speed:11}]}),neutral()).hud.dwell,0)
  dwell(f,bays[0],47)
  const ride=f.advance(car(bays[0],{broken:['crate-1'],impacts:[hit]}),neutral())
  assert.equal(ride.hud.passenger,'Nori');assert.equal(ride.hud.tips,0)
  dwell(f,stops[1],47)
  const wreck=f.advance(car(stops[1],{wreck:true}),neutral())
  assert.equal(wreck.hud.status,'wrecked');assert.equal(wreck.hud.pending,0);assert.ok(!wreck.refill)
  assert.equal(dwell(f,stops[1]).score,0)
})
test('Property pays once, direct first break only. Delivery alone refills. Later wreck keeps bank',()=>{
  const f=create()
  dwell(f,bays[0])
  for(let i=0;i<2;i++){
    const earned=f.advance(car(stops[1],{broken:['crate-1','sign-2'],impacts:[hit,{...hit,id:'sign-2',direct:false}]}),neutral())
    assert.equal(earned.hud.tips,35)
  }
  dwell(f,stops[1],45)
  const done=f.advance(car(stops[1]),neutral())
  assert.equal(done.refill,true)
  assert.equal(done.hud.score,award(600,jobs[0].duration-48,jobs[0].duration,0,35).pending)
  dwell(f,bays[1])
  const wreck=f.advance(car(stops[2],{wreck:true}),neutral())
  assert.equal(wreck.hud.score,done.hud.score)
  assert.equal(wreck.hud.pending,0)
})
test('Deadline equality is late. Tick N-1 eligible and cutoff freezes bank',()=>{
  const f=create()
  dwell(f,bays[0])
  f.tick=f.active!.deadline-dwellTicks+1
  assert.equal(dwell(f,stops[1]).score,0)
  dwell(f,bays[0])
  assert.equal(f.active,undefined)
  f.tick=shiftTicks-2*dwellTicks
  dwell(f,bays[1])
  const paid=dwell(f,stops[2])
  assert.equal(paid.status,'finished')
  assert.ok(paid.score>600)
  assert.equal(dwell(f,bays[3]).tick,shiftTicks)
})
test('Recovery requires qualification, costs exactly eight seconds after acceptance',()=>{
  const f=create()
  dwell(f,bays[0])
  const still=car(bays[0]),roof=car(bays[0],{roof:true}),hold={...neutral(),recover:true}
  function check(c:Car){
    const b=f.before(c,hold)
    f.advance(c,hold)
    return b
  }
  for(let i=0;i<5*HZ;i++)assert.ok(!check(still).neutral)
  assert.ok(f.active)
  while(!check(roof).neutral)assert.ok(f.tick<12*HZ)
  const r=f.tick-1
  assert.equal(f.active,undefined)
  while(f.tick<r+8*HZ)assert.ok(check(roof).neutral)
  const end=check(roof)
  assert.ok(!end.neutral&&'recover' in end&&end.recover)
  assert.equal(f.bank,0)
})
test('Air and full quaternion roll settle once per region after actual support hysteresis',()=>{
  const s=new Style()
  const sample=(tick:number,airborne=false,k=0)=>{
    const q={x:0,y:0,z:Math.sin(-Math.PI*k),w:Math.cos(-Math.PI*k)}
    return car(v(0,12,-tick*.1),{airborne,q,v:v(0,0,-12),speed:12})
  }
  s.update(0,sample(0),false,[])
  s.update(1,{...sample(1),wheels:[]},false,[])
  for(let t=2;t<=121;t++)s.update(t,sample(t,true,(t-1)/120),false,[])
  assert.equal(s.stunts,0)
  for(let t=122;t<=151;t++)s.update(t,sample(t),false,[])
  assert.equal(s.stunts,120+225)
  assert.deepEqual([...s.paid],['air/wharf-upper','rotation/wharf-upper'])
})
test('Drift settles after sustained net progress, then property adds variety',()=>{
  const s=new Style()
  for(let t=0;t<=60;t++)s.update(t,car(v(0,12,-t*.15),{v:v(0,0,-18),speed:18,q:orient(.45)}),false,[])
  for(let t=61;t<=90;t++)s.update(t,car(v(0,12,-t*.15),{v:v(0,0,-18),speed:18}),false,t===90?['sign-1']:[])
  assert.equal(s.stunts,108)
  assert.equal(s.property,56)
})
test('Cross-district guidance routes around solids',()=>{
  assert.notDeepEqual(waypoint(bays[2],stops[0]),stops[0])
})
