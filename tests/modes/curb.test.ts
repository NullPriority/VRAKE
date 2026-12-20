import {test} from 'node:test'
import assert from 'node:assert/strict'
import {neutral,HZ,type Car,type V} from '../../src/contracts'
import {stage} from '../../src/world/endless'
import {createEndlessTrack} from '../../src/world'
import {orient,v} from '../../src/world/streets'
import {Endless} from '../../src/modes/endless'
import {stopTicks,inDispatch} from '../../src/modes/curb'
import {serviceTicks} from '../../src/modes/service'
import {Run} from '../../src/run'
import {createPhysics,Simulation} from '../../src/sim'

const first=stage(0),route=first.routes[0]
const state=(p:V,speed=0):Car=>({
 p,q:orient(0),speed,v:v(0,0,-speed),omega:v(0,0,0),damage:[0,0,0,0],severity:0,
 airborne:false,roof:false,reverse:false,wreck:false,broken:[],tools:{kick:true,clamp:false,trim:false},impacts:[],
 wheels:Array.from({length:4},()=>({center:p,contact:true,load:3000,steer:0,spin:0,failed:false}))
})
function ride(free=false){
 const track=createEndlessTrack(0,{drivetrain:'awd',seed:42,sandbox:free})
 const r=new Endless(track)
 for(let i=0;i<serviceTicks;i++)r.advance(state(first.pickup),neutral())
 r.advance(state(route.via.find(p=>p.z<-110)!),neutral())
 return r
}

test('Curb capture takes the last few mph only after a deliberate lift',()=>{
 const r=ride(),p=route.destination
 const rolling=state(p,6)
 assert(!r.advance(rolling,{...neutral(),throttle:1}).hud.stopHint)
 assert(!r.advance(state(p,10),neutral()).hud.stopHint)
 assert(r.advance(rolling,neutral()).hud.stopHint)
 assert(r.before(rolling,neutral()).braking)
 assert(!r.before(rolling,{...neutral(),throttle:1}).braking)
 assert(inDispatch(v(3.4,90,-6.8),first.pickup,false))
 assert(!inDispatch(v(3.6,90,-6.8),first.pickup,false))
})
test('Straight, centered service earns 125 more points than a wide but valid stop',()=>{
 function score(x:number){
  const r=ride()
  let h=r.initial()
  for(let i=0;i<stopTicks;i++)h=r.advance(state({...route.destination,x:route.destination.x+x}),neutral()).hud
  assert.equal(h.deliveries,1)
  return h.score
 }
 assert.equal(score(0)-score(5),125)
})
test('Sandbox keeps playing after the ordinary deadline and incident count',()=>{
 const r=ride(true),c=state(route.via[3])
 let h=r.initial()
 for(let i=0;i<67*HZ;i++)h=r.advance({...c,roof:i%(2*HZ)===0},neutral()).hud
 assert(h.sandbox&&h.mistakes!>2&&h.passenger&&h.status==='driving'&&!h.legTicks)
})

test('Changing streets keeps the fare, weights the road already driven and awards clean crossing once',()=>{
 const r=ride()
 const link=first.crossings.find(x=>x.branch==='safe')!
 const to=first.routes.find(x=>x.risk==='fast')!
 const change=(p:V)=>r.advance(state(p,8),neutral()).hud
 const original=change(link.via[2])
 assert.equal(original.choice,'safe')
 const red=change(link.via[0])
 assert.equal(red.choice,'fast')
 assert.equal(red.passenger,original.passenger)
 assert.equal(red.credit?.label,'Cross street')
 assert(red.base!>first.base&&red.base!<first.base*to.multiplier)
 assert.deepEqual(red.targets[0].p,to.destination)
 change(link.via[2]);change(link.via[0])
 assert.equal(r.ledger.filter(e=>e.event==='cross street').length,1)
})

test('A slow rolling arrival comes to rest inside the drop-off using actual brake force',async()=>{
 const t=createEndlessTrack()
 const s=await createPhysics(t) as Simulation
 const r=new Run(t,s,new Endless(t))
 try{
  for(let i=0;i<serviceTicks;i++)r.step(neutral())
  const m=first.routes[1]
  // Arrange an approach at the far end of this shift. Only the starting
  // conditions are controlled, then both pedals stay released.
  s.recover({p:{...m.destination,z:m.destination.z+8,y:m.destination.y+.01},q:orient(0)})
  for(const b of [s.cell,...s.rails.map(t=>t.body)])b.setLinvel(v(0,0,-5.8),true)
  let hinted=false,peakStep=0,last=s.read()
  for(let i=0;i<200&&!r.frame.hud.deliveries;i++){
    const {car,hud}=r.step(neutral())
    hinted||=!!hud.stopHint
    peakStep=Math.max(peakStep,Math.abs(car.p.z-last.p.z))
    last=car
  }
  assert.equal(r.frame.hud.deliveries,1)
  assert(hinted&&peakStep<.055&&last.speed<1.4&&last.p.z>m.destination.z+2)
 }finally{r.dispose()}
})
test('A true void miss returns to the last supported street with passenger, clock and wear retained',async()=>{
 const t=createEndlessTrack(),s=await createPhysics(t) as Simulation
 const r=new Run(t,s,new Endless(t))
 try{
  for(let i=0;i<serviceTicks+5;i++)r.step(neutral())
  const bank=r.frame.hud.score,remaining=r.frame.hud.legTicks!
  s.skin.wear[8]=.33
  s.recover({p:v(-360,65,-90),q:orient(0)})
  for(const b of [s.cell,...s.rails.map(r=>r.body)])b.setLinvel(v(0,-6,-2),true)
  for(let i=0;i<12&&!r.frame.hud.roadReturn;i++)r.step(neutral())
  const {hud,car}=r.frame
  assert(hud.roadReturn&&hud.legTicks!<remaining)
  assert.equal(hud.passenger,'Nori')
  assert.equal(hud.score,bank)
  assert.equal(hud.mistakes,1)
  assert.equal(car.sections![8],.33)
  assert(car.p.y>89&&Math.abs(car.p.x)<3)
 }finally{r.dispose()}
})
