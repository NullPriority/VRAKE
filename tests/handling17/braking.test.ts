import {test} from 'node:test'
import assert from 'node:assert/strict'
import {neutral,HZ,type Car,type Actions} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {createPhysics} from '../../src/sim'
import {createYard} from '../../src/yard'
import {rotate,vec,invert} from '../../src/sim/math'
import {Skills} from '../../src/modes/skills'

async function launch(mph=60){
 const track=createYard()
 track.mode='fare';track.endless=true;track.plateau=true
 // One measured level braking strip. Launch from rest by the normal pedals.
 const floor=track.solids[0]
 floor.p=vec(0,-.5,-100);floor.size=vec(400,1,600)
 track.solids=[floor]
 const sim=await createPhysics(track)
 const step=(inputs:Partial<Actions>)=>sim.step(decode(encode({...neutral(),...inputs})),[])
 let c=sim.read(),ticks=0
 for(let i=0;i<1400&&c.speed<mph*.44704;i++){c=step({throttle:1});ticks++}
 assert(c.speed>=mph*.44704)
 return {sim,step,c,ticks}
}
async function stop(mph:number,dir:number,mode:'clean'|'late'|'early'='clean'){
 const {sim,step,c,ticks}=await launch(mph)
 const style=new Skills()
 const credits:string[]=[]
 let release=0,turn=0,catching=0
 let result:Car=c
 try{
  for(let tick=0;tick<520;tick++){
   const locked=!!dir&&tick<(mode==='early'?12:mode==='late'?250:release||500)
   const a={...neutral(),steer:locked?dir:0,brake:1,handbrake:locked}
   const car=result=step(a)
   if(car.spinStop?.phase==='release'&&car.spinStop.degrees>=270&&!release)release=tick+1
   if(car.spinStop?.phase==='catch')catching++
   if(car.spinStop)turn=car.spinStop.degrees
   credits.push(...style.update(tick+ticks,car,a,[],false,[]).map(e=>e.label))
   if(car.speed<=.65&&Math.abs(car.omega.y)<.45){
    return {entry:c.speed,seconds:(tick+1)/HZ,metres:Math.hypot(car.p.x-c.p.x,car.p.z-c.p.z),
     turn,catching,release,credits,damage:car.severity,car:result}
   }
  }
  assert.fail('Unable to settle')
 }finally{sim.dispose()}
}
test('Full 360 stop beats full straight brakes at matching entry speed, both directions',async()=>{
 for(const speed of [60,70]){
  const straight=await stop(speed,0)
  for(const dir of [-1,1]){
   const spin=await stop(speed,dir)
   assert.equal(spin.entry,straight.entry)
   assert.equal(spin.damage,0)
   assert.equal(spin.car.spinStop?.phase,'stopped')
   assert(Math.abs(spin.turn-360)<9)
   assert(spin.seconds+.25<straight.seconds&&spin.metres<straight.metres)
   assert.deepEqual(spin.credits,['360 stop'])
   console.log(JSON.stringify({speed,dir,stop:spin.seconds,brake:straight.seconds,
    distance:spin.metres,straight:straight.metres,turn:spin.turn}))
  }
 }
})
test('A tap, missed release or low-speed lock cannot trigger the stopping assist',async()=>{
 for(const trial of [await stop(60,1,'early'),await stop(60,1,'late'),await stop(30,1)]){
  assert.equal(trial.catching,0);assert.deepEqual(trial.credits,[])
 }
})
test('A 180 aimed at an exit retains rolling speed when the handbrake releases',async()=>{
 const {sim,step}=await launch()
 try{
  let c=sim.read(),yaw=0
  for(let i=0;i<248;i++){
   c=step({handbrake:i<78,steer:i<78?1:i<113?-1:0,throttle:i<78?0:1})
   assert(!['catch','stopped'].includes(c.spinStop?.phase??''))
   yaw-=c.omega.y*180/Math.PI/HZ
  }
  assert(Math.abs(yaw-180)<6&&c.speed>7)
 }finally{sim.dispose()}
})
test('Only the first aligned, settled tick per passenger pays, and impact or yaw invalidates it',async()=>{
 const {car}=await stop(60,1)
 const s=new Skills()
 const check=(tick:number,angle:number,hit:boolean)=>s.update(tick,{...car,spinStop:{...car.spinStop!,degrees:angle,tick:tick+1}},neutral(),[],hit,[])
 assert.equal(check(1,180,false).length,0)
 assert.equal(check(2,360,true).length,0)
 assert.deepEqual(check(3,360,false),[{label:'360 stop',points:360}])
 assert.equal(check(590,360,false).length,0)
 assert.equal(s.stunts,360)
})
test('Braking before turn-in cuts peak sideslip on the same hard-steer command',async()=>{
 async function entry(n:number){
  const {sim,step}=await launch()
  let peak=0,yaw=0
  try{
   for(let i=0;i<n+170;i++){
    const c=step({brake:i<n?1:0,steer:i<n?0:1})
    const slip=rotate(invert(c.q),c.v)
    peak=Math.max(peak,Math.abs(Math.atan2(slip.x,-slip.z)*180/Math.PI))
    yaw-=c.omega.y*180/Math.PI/HZ
   }
   return {peak,yaw}
  }finally{sim.dispose()}
 }
 const late=await entry(0),prepared=await entry(65)
 console.log(JSON.stringify({late,prepared}))
 assert(prepared.peak<late.peak*.6&&prepared.yaw>45)
})
