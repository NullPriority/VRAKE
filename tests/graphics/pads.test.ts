import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {neutral} from '../../src/contracts'
import {Adapter} from '../../src/input'
import {centered,Mapper,normalize,standard,targets} from '../../src/input/profile'
function controller(index=0,mapping='standard'){
 const buttons=Array.from({length:17},()=>({pressed:false,value:0,touched:false}))
 const axes=[0,0,0,0]
 const raw={id:'Test '+index,connected:true,index,mapping,axes,buttons} as unknown as Gamepad
 const press=(i:number,v=1)=>{buttons[i].value=v;buttons[i].pressed=v>.5}
 return {raw,buttons,axes,press}
}
test('fresh analog pedal selects active device and carries through first sample; steering drift cannot grab it',()=>{
 const pad=controller(),input=new Adapter(()=>true,()=>{})
 const sample=()=>input.sample(.016,false,input.choose([null,pad.raw]))
 sample();pad.axes[0]=.28;sample();assert.ok(!input.pad)
 pad.press(7,.44);assert.ok(sample().throttle>.41)
 input.press('KeyS');assert.equal(sample().brake,1)
 input.up('KeyS');assert.deepEqual(sample(),neutral())
 pad.press(7,0);pad.axes[0]=0;sample();pad.press(0)
 assert.deepEqual(sample(),neutral());assert.ok(input.pad)
})
test('manual selection, neutral measurement, disconnect, raw input diagnostics',()=>{
 const one=controller(),two=controller(1)
 const input=new Adapter(()=>true,()=>{})
 const sample=()=>input.sample(.016,false,input.choose([one.raw,null,two.raw]))
 sample();input.cycleDevice();sample()
 assert.equal(input.device,1)
 one.press(7);assert.equal(sample().throttle,0)
 two.press(7);assert.equal(sample().throttle,1)
 assert.equal(centered(two.raw,standard()),null)
 two.press(7,0);two.axes[0]=.15;input.calibrate()
 assert.equal(sample().steer,0)
 input.setMode('Keyboard');sample();assert.equal(input.pad,false)
 two.press(7);assert.equal(sample().throttle,0)
 input.setMode('Controller');assert.equal(sample().throttle,0)
 two.press(7,0);sample();two.press(7);assert.equal(sample().throttle,1)
 input.choose([]);assert.equal(input.pad,false);input.press('KeyW')
 assert.equal(input.sample(.016,false,null).throttle,1)
})
test('guided raw layout maps axes, analog trigger and face buttons independently',()=>{
 const pad=controller(0,''),mapper=new Mapper(pad.raw)
 const adapter=new Adapter(()=>true,()=>{})
 assert.equal(adapter.choose([pad.raw]),null)
 for(const [id] of targets){
  mapper.read(pad.raw)
  const axis=id==='x'?1:id==='y'?0:id==='7'?2:-1
  const button=id==='0'?1:id==='1'?0:+id
  if(axis>=0)pad.axes[axis]=1
  else pad.press(button)
  mapper.read(pad.raw)
  if(axis>=0)pad.axes[axis]=0
  else pad.press(button,0)
  assert.equal(mapper.read(pad.raw),id==='10')
 }
 pad.axes[1]=-.6;pad.axes[2]=.38;pad.press(1)
 const adapted=normalize(pad.raw,mapper.profile)!
 assert.equal(adapted.axes[0],-.6);assert.equal(adapted.buttons[7].value,.38)
 assert.ok(adapted.buttons[0].pressed&&!adapted.buttons[1].pressed)
})
