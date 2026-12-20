import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Haptics} from '../../src/input/haptics'
import type {Snapshot,Car,HUD,Wheel} from '../../src/contracts'

function fixture(index=0){
 const pulses:GamepadEffectParameters[]=[]
 let stops=0
 const motor={
  effects:['dual-rumble'],
  playEffect(kind:string,effect:GamepadEffectParameters){
   assert.equal(kind,'dual-rumble')
   pulses.push(effect)
   return Promise.resolve('complete')
  },
  reset(){stops++;return Promise.resolve('complete')}
 }
 const pad={index,connected:true,vibrationActuator:motor} as unknown as Gamepad
 return {pulses,pad,motor,stops:()=>stops}
}
const xyz=(z=0)=>({x:0,y:0,z})
function frame(tick:number,car:Partial<Car>={},hud:Partial<HUD>={}){
 return {car:{q:{...xyz(),w:1},p:xyz(),v:xyz(),speed:29,wheels:[],impacts:[],...car},
  hud:{tick,status:'driving',...hud}} as Snapshot
}
const hit=(z:number,speed:number)=>({point:xyz(z),id:'post',direct:true,speed,impulse:500})
const wheels=(surface:Wheel['surface'],lateralSlip=0)=>Array.from({length:4},()=>({surface,lateralSlip,contact:true} as Wheel))

test('Strongest direct contact wins, scales with speed and rotates with the vehicle',()=>{
 const h=new Haptics(),{pad,pulses}=fixture()
 h.update(pad,frame(1,{impacts:[hit(-2,4)]}))
 h.update(pad,frame(2,{impacts:[hit(-2,20)]}))
 h.update(pad,frame(34,{impacts:[hit(2,3),hit(-2,20)]}))
 h.update(pad,frame(67,{impacts:[hit(-2,20)],q:{x:0,y:1,z:0,w:0}}))
 h.update(pad,frame(110,{impacts:[{...hit(2,40),direct:false}]}))
 assert.equal(pulses.length,3)
 assert(pulses[0].duration!<pulses[1].duration!)
 assert(pulses[1].weakMagnitude!>pulses[2].weakMagnitude!)
 assert(pulses[1].strongMagnitude!<pulses[2].strongMagnitude!)
})

test('Boost, drift, touchdown and near miss are edges, including at repeated snapshot ticks',()=>{
 const h=new Haptics(),{pad,pulses}=fixture()
 for(let i=0;i<60;i++)h.update(pad,frame(i,{flowBoost:{kind:'boost',strength:.7}}))
 assert.equal(pulses.length,1)
 h.update(pad,frame(60,{airborne:true,v:{...xyz(),y:-15}}))
 for(let i=61;i<120;i++)h.update(pad,frame(i,{landing:{tick:61,grade:'Hard',angle:27}}))
 assert.equal(pulses.length,2)
 assert(pulses[1].strongMagnitude!>.6)
 for(let i=120;i<205;i++){
  h.update(pad,frame(i,{}, {credit:{tick:i<165?120:165,label:'Near miss',points:123}}))
 }
 assert.equal(pulses.length,3)
 assert(pulses[2].duration!<60)
 for(let i=205;i<270;i++){
  const f=frame(i,{drift:{active:true,slip:.7,boost:0,chain:1,cooldown:0,charge:0}})
  h.update(pad,f);h.update(pad,f)
 }
 assert.equal(pulses.length,4)
})

test('Texture duty stays low and skips the air, stopped vehicle and boarding',()=>{
 const h=new Haptics(),{pad,pulses}=fixture()
 for(let t=0;t<120;t+=2){
  const car={wheels:wheels('dirt')}
  h.update(pad,frame(t,{...car,speed:0}))
  h.update(pad,frame(t+1,{...car,airborne:true}))
 }
 h.update(pad,frame(121,{wheels:wheels('grass')},{service:{} as HUD['service']}))
 assert.equal(pulses.length,0)
 for(let t=122;t<722;t++)h.update(pad,frame(t,{wheels:t<422?wheels('snow'):wheels('asphalt',8)}))
 assert(pulses.length>=10&&pulses.length<=19)
 for(const p of pulses)assert(p.strongMagnitude!<.2&&p.weakMagnitude!<.21&&p.duration!<=42)
})

test('Countdown, mute, unplug and unsupported pads',()=>{
 const h=new Haptics(),f=fixture()
 for(const step of ['3','3','2','1','GO','GO'] as const)h.countdown(f.pad,step)
 assert.equal(f.pulses.length,4)
 assert(f.pulses[3].duration!>f.pulses[0].duration!)
 h.enabled=false
 h.countdown(f.pad,'1')
 assert.equal(f.pulses.length,4)
 assert.equal(f.stops(),1)
 h.enabled=true
 h.countdown(f.pad,'1')
 h.update(null,frame(1))
 assert.equal(f.stops(),2)
 f.motor.effects=['trigger-rumble']
 h.countdown(f.pad,'GO')
 assert.equal(h.info().supported,false)
 h.reset()
 h.update({connected:true,index:1} as Gamepad,frame(0,{impacts:[hit(2,9)]}))
 assert.equal(h.info().supported,false)
})

test('Rejected or throwing motors are silenced. A late failure cannot block the next pad',async()=>{
 const h=new Haptics(),f=fixture(),next=fixture(1)
 f.motor.playEffect=()=>Promise.reject(Error('unavailable'))
 f.motor.reset=()=>Promise.reject(Error('unplugged'))
 h.countdown(f.pad,'GO')
 await Promise.resolve()
 assert(h.info().blocked)
 h.countdown(f.pad,'1')
 assert.equal(h.info().attempted,1)
 h.reset()
 h.countdown(f.pad,'GO')
 h.countdown(next.pad,'GO')
 await Promise.resolve()
 assert(!h.info().blocked)
 assert.equal(next.pulses.length,1)
 f.motor.playEffect=()=>{throw Error('not supported')}
 h.countdown(f.pad,'2')
 assert(h.info().blocked)
})
