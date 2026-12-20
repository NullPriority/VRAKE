import assert from 'node:assert/strict'
import {test} from 'node:test'
import {HZ,neutral,type Car,type Solid} from '../../src/contracts'
import {Skills,skillAward} from '../../src/modes/skills'
import type {Endless} from '../../src/modes/endless'
import {orient,v} from '../../src/world/streets'

function moving(tick:number,advance=20,overrides:Partial<Car>={}):Car{
 return {
  p:v(100,20,-9876-tick*20/HZ),q:orient(0),v:v(0,0,-advance),speed:advance,omega:v(0,0,0),
  wheels:[0,1,2,3].map(()=>({center:v(0,0,0),contact:true,failed:false,load:3200,surface:'asphalt',steer:0,spin:0})),
  airborne:false,roof:false,reverse:false,damage:[0,0,0,0],severity:0,wreck:false,
  tools:{clamp:true,kick:true,trim:true},impacts:[],broken:[],...overrides
 }
}

test('Time, route and uncapped skill tips add to the displayed payout',()=>{
 assert.deepEqual(skillAward(900,30,60,1800,350,1.2),{base:1080,bonus:1080,tips:2025,pending:4185})
 assert.ok(skillAward(900,31,60,0,0,1).pending>skillAward(900,30,60,0,0,1).pending)
 assert.equal(skillAward(900,-1,60,0,0,1).bonus,0)
 assert.equal(skillAward(900,61,60,0,0,1).bonus,1800)
 assert.equal(skillAward(900,0,0,0,0,1).bonus,0)
})

test('A quick handbrake release, controlled angle and retained exit speed improve drift points',()=>{
 function score(degrees:number,exit:number,release=0,heavy=false){
  const s=new Skills()
  for(let i=0;i<100;i++){
   const sliding=i>=5&&i<75
   const c=moving(i,sliding?20:exit,{q:orient(sliding?degrees*Math.PI/180:0)})
   s.update(i,c,{...neutral(),handbrake:i<release},[],heavy&&i===71,[])
   if(i<85)assert.equal(s.stunts,0)
  }
  return s.stunts
 }
 const clean=score(30,20)
 assert.ok(clean>score(15,20)&&clean>score(30,15))
 assert.equal(score(30,20,30),clean+90)
 assert.equal(score(30,20,2),clean)
 assert.equal(score(30,20,100),0)
 assert.equal(score(30,11),0)
 assert.equal(score(65,20),0)
 assert.equal(score(30,20,0,true),0)
})

test('Repeated drift sites, stationary spins, duplicate ticks and consumed props cannot farm points',()=>{
 const s=new Skills()
 for(let lap=0;lap<3;lap++){
  const before=s.stunts
  for(let i=0;i<100;i++){
   const c=moving(lap===0?0:i,20,{q:orient(i<72?.5:0)})
   s.update(100*lap+i,c,neutral(),[],false,[])
   assert.deepEqual(s.update(100*lap+i,c,neutral(),[],false,['crate/1']),[])
  }
  if(!lap)assert.equal(s.stunts,0)
  if(lap===1)assert.ok(s.stunts>0)
  if(lap===2)assert.equal(s.stunts,before)
 }
 for(let i=300;i<304;i++)s.update(i,moving(i),neutral(),[],false,['crate/1','crate/1','sign/2'])
 assert.equal(s.property,80)
 assert.equal(s.variety,2)
 s.update(304+4*HZ,moving(304),neutral(),[],false,[])
 assert.equal(s.variety,0)
})

test('Moving traffic pays only after clearing it, once per ID, with no contact',()=>{
 function pass(offset:number,actorSpeed:number,hit=false,playerSpeed=20){
  const s=new Skills()
  for(let lap=0;lap<2;lap++){
   for(let i=0;i<110;i++){
    const c=moving(i,playerSpeed)
    const z=-9876-8-actorSpeed*i/HZ
    const other:Solid={id:'traffic/42/1',kind:'traffic',p:v(100+offset,21,z),size:v(1.8,1.6,4),
     q:orient(actorSpeed<0?Math.PI:0),velocity:v(0,0,-actorSpeed)}
    if(hit&&i===36)c.impacts.push({id:other.id,speed:2,point:c.p,impulse:110,direct:true})
    const credits=s.update(lap*110+i,c,neutral(),[other],false,[])
    if(credits.length){
     assert.ok(z-c.p.z>5&&lap===0)
     assert.equal(credits[0].label,'Near miss')
    }
   }
  }
  return s.stunts
 }
 assert.ok(pass(2.05,-10)>pass(2.7,-10))
 assert.ok(pass(2.7,-10)>0)
 assert.equal(pass(2.05,-10,true),0)
 assert.equal(pass(1.7,-10),0)
 assert.equal(pass(5,-10),0)
 assert.equal(pass(2.05,0),0)
 assert.equal(pass(2.05,-10,false,5),0)
})

test('Flight settles before paying for actual axis rotation, side launch and alignment',()=>{
 function jump(axis:'flip'|'roll'|'spin'|'none',grade='Clean',sideways=false,retrace=false){
  const s=new Skills()
  const events:string[]=[]
  for(let i=0;i<150;i++){
   const air=i>=2&&i<122,u=(i-1)/120
   const angle=air?Math.PI*2*(retrace?Math.min(u,1-u):u):0
   const c=moving(i,20,{
    airborne:air,q:orient(i<2&&sideways?.55:axis==='spin'?angle:0,axis==='flip'?angle:0,axis==='roll'?angle:0),
    landing:i>=128?{grade,tick:128,angle:3}:undefined
   })
   if(air)c.wheels.forEach(w=>w.contact=false)
   for(const paid of s.update(i,c,neutral(),[],false,[])){
    assert.ok(i>=128)
    events.push(paid.label)
   }
  }
  return events
 }
 assert.deepEqual(jump('none'),['Airtime','Flush landing'])
 assert.deepEqual(jump('roll'),['Airtime','Roll','Flush landing'])
 assert.deepEqual(jump('flip'),['Airtime','Flip','Flush landing'])
 assert.deepEqual(jump('spin'),['Airtime','Spin','Flush landing'])
 assert.deepEqual(jump('spin','Rough',true,true),['Airtime','Sideways launch'])
 assert.deepEqual(jump('roll','Hard'),[])
})

test('A grass cut requires an actual timed boost, distance and a stable paved exit',()=>{
 function cut(button:number,activated:boolean,leave=85){
  const s=new Skills()
  for(let i=0;i<110;i++){
   const c=moving(i)
   if(i>=30&&i<leave)c.wheels.forEach(w=>w.surface='grass')
   if(i===button&&activated)c.flowBoost={kind:'boost',strength:1}
   s.update(i,c,{...neutral(),kick:i===button},[],false,[])
   if(i<leave+11)assert.equal(s.stunts,0)
  }
  return s.stunts
 }
 assert.ok(cut(25,true)>0)
 assert.ok(cut(35,true)>0)
 assert.equal(cut(25,false),0)
 assert.equal(cut(65,true),0)
 assert.equal(cut(25,true,57),0)
 assert.equal(cut(25,true,120),0)
})

test('A completed backflip accounts for the difference between the lip and landing slopes',()=>{
 function inclined(degrees:number,grade:string){
  const s=new Skills(),events:string[]=[]
  for(let i=0;i<145;i++){
   const pitch=(10+degrees*Math.min(i/120,1))*Math.PI/180
   const c=moving(i,20,{airborne:i>0&&i<=120,q:orient(0,pitch),
    landing:i>=126?{tick:126,angle:2,grade}:undefined})
   for(const event of s.update(i,c,neutral(),[],false,[]))events.push(event.label)
  }
  return events.includes('Flip')
 }
 assert.ok(inclined(334,'Clean'))
 assert.equal(inclined(334,'Rough'),false)
 assert.equal(inclined(300,'Clean'),false)
})

test('Diagonal departures and brief rebounds preserve one jump only when the hard wheel strike settles cleanly',()=>{
 function launch(grade:string){
  const s=new Skills()
  const labels:string[]=[]
  for(let i=0;i<185;i++){
   const air=i>=12&&i<132||i>=136&&i<143
   const c=moving(i,20,{airborne:air,landing:i>=148?{tick:148,angle:6,grade}:undefined})
   if(air||i<12)c.wheels.forEach((w,j)=>w.contact=i<9&&j===3)
   if(i===132)c.impacts=[{part:'wheel3',direct:true,id:'road',point:c.p,speed:11.5,impulse:2200}]
   for(const credit of s.update(i,c,neutral(),[],i===132,[]))labels.push(credit.label)
  }
  return labels
 }
 assert.deepEqual(launch('Clean'),['Airtime','Clean landing'])
 assert.deepEqual(launch('Rough'),[])
})

// SKILL_ROAD=1 node --import tsx --test tests/modes/skills.test.ts
// This takes three complete physical deliveries. Only the pilot's aiming
// points change. The roads, tires, contacts and service rules stay live.
if(process.env.SKILL_ROAD==='1')test('Yellow shortcut pays for a timed boost through actual grass',async()=>{
 const {Run}=await import('../../src/run')
 const {encode,decode}=await import('../../src/codec')
 const {endlessPilot}=await import('../endless/pilot')
 async function trial(press:number){
  const run=await Run.start('fare',0,true,{seed:42,drivetrain:'awd'})
  const pilot=endlessPilot(['stunt'],false)
  let kick=0,entry=0,exit=0,grass=0,points=0,clean=0
  try{
   while(run.frame.hud.status==='driving'&&run.frame.hud.tick<60*HZ){
    const {hud,car}=run.frame,s=-car.p.z
    const routes=hud.routes?.map(r=>{
     if(r.risk!=='stunt')return r
     const x=r.via.find(p=>p.z===-330)!.x
     return {...r,via:r.via.map(p=>p.z<=-330&&p.z>=-402?{...p,x}:p)}
    })
    const a=pilot({...run.frame,hud:{...hud,routes}})
    if(s>269&&s<278){a.brake=.75;a.throttle=0}
    if(s>315&&s<388){a.throttle=1;a.brake=0;a.handbrake=false}
    a.kick=!kick&&s>=press&&!car.airborne
    const {car:c,hud:h}=run.step(decode(encode(a)))
    if(a.kick){
     assert.equal(c.flowBoost?.kind,'boost')
     kick=h.tick
    }
    if(c.wheels.filter(w=>w.contact&&w.surface==='grass').length>=2){
     if(!grass)entry=car.speed
     grass++
     exit=c.speed
    }
    if(h.credit?.tick===h.tick&&h.credit.label==='Boost cut')points+=h.credit.points
    if(c.landing?.tick===h.tick&&c.landing.grade==='Clean')clean++
    if(h.deliveries){
     assert.equal(h.locked,true)
     assert.equal(h.score,hud.pending)
     assert.equal(h.mistakes,0)
     assert.ok(grass>0&&clean>0)
     return {kick,entry,exit,grass,points,clean,bank:h.score,tick:h.tick}
    }
   }
   throw Error('Yellow delivery failed at station '+(-run.frame.car.p.z))
  }finally{run.dispose()}
 }
 const none=await trial(Infinity),early=await trial(329),timed=await trial(345)
 console.table({none,early,timed})
 assert.equal(none.points+early.points,0)
 assert.equal(timed.points,185)
 assert.ok(timed.exit>early.exit&&timed.exit>none.exit)
 assert.ok(timed.grass<early.grass&&timed.grass<none.grass)
 assert.ok(timed.bank>early.bank&&timed.bank>none.bank)
})

// SKILL_AIR=1 node --import tsx --test tests/modes/skills.test.ts
if(process.env.SKILL_AIR==='1')test('Blue jump credits a landed backflip and a separate horizontal spin',async()=>{
 const {Run}=await import('../../src/run')
 const {encode,decode}=await import('../../src/codec')
 const {endlessPilot}=await import('../endless/pilot')
 for(const [axis,hold,label,points] of [['pitch',157,'Flip',360],['steer',180,'Spin',240]] as const){
  const run=await Run.start('fare',0,true,{seed:42,drivetrain:'awd'})
  const pilot=endlessPilot(['safe'])
  let flight=0
  try{
   while(run.frame.hud.tick<2400&&run.frame.hud.status==='driving'){
    const c=run.frame.car,a=pilot(run.frame)
    if(c.airborne&&-c.p.z>220){
     if(flight<hold+40)a.pitch=a.roll=a.steer=0
     if(flight<hold)a[axis]=1
     if(axis==='steer'&&flight<36)a.pitch=-.72
     flight++
    }
    run.step(decode(encode(a)))
   }
   const ledger=(run.rules as Endless).ledger
   assert.equal(run.frame.car.landing?.grade,'Clean')
   assert.equal(ledger.find(item=>item.event===label)?.value,points)
  }finally{run.dispose()}
 }
})
