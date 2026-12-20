import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Adapter} from '../../src/input'
import {neutral} from '../../src/contracts'

for(const [left,right] of [['KeyA','KeyD'],['ArrowLeft','ArrowRight']]){
 test(left+' / '+right+' steer on ground, roll after takeoff. Holding throttle or steer cannot rotate the car.',()=>{
  const a=new Adapter(()=>true,()=>{})
  const next=(air:boolean)=>a.sample(.016,air,null)
  a.press('KeyW');a.press(left)
  assert.deepEqual(next(false),{...neutral(),throttle:1,steer:-1})
  assert.deepEqual(next(true),{...neutral(),throttle:1})
  a.up(left);a.press(right);a.press('KeyQ')
  assert.deepEqual(next(true),{...neutral(),throttle:1,roll:1,steer:-1})
  a.up('KeyQ');a.press('KeyE')
  assert.equal(next(true).steer,1)
  a.up('KeyW');a.press('KeyW')
  assert.equal(next(true).pitch,-1)
  a.up(right);a.press(left)
  assert.deepEqual(next(false),{...neutral(),throttle:1,steer:-1})
  a.up(left);a.press(left)
  assert.equal(next(true).roll,-1,'fresh key coincident with first airborne poll is legal')
  a.clear();assert.deepEqual(next(true),neutral())
 })
}
test('Fresh keyboard roll on the first airborne frame keeps yaw and pitch isolated',()=>{
 const a=new Adapter(()=>true,()=>{})
 a.press('ArrowUp');a.sample(.016,false,null)
 a.press('KeyD')
 assert.deepEqual(a.sample(.016,true,null),{...neutral(),roll:1,throttle:1})
})
test('LS X steers then rolls after a release, shoulders yaw only in air',()=>{
 const pad={index:0,id:'DualSense fixture',mapping:'standard',connected:true,axes:[0,0,0,0],
  buttons:Array.from({length:17},()=>({value:0,pressed:false,touched:false}))}
 const a=new Adapter(()=>true,()=>{})
 const next=(air=false)=>a.sample(.016,air,a.choose([pad as unknown as Gamepad]))
 next();pad.buttons[7].value=1;pad.axes[0]=1
 assert.deepEqual(next(),{...neutral(),steer:1,throttle:1})
 assert.deepEqual(next(true),{...neutral(),throttle:1})
 pad.axes[0]=0;next(true)
 pad.axes[0]=1;pad.buttons[5].value=1
 assert.deepEqual(next(true),{...neutral(),roll:1,steer:1,throttle:1})
 pad.axes[0]=-1;pad.buttons[5].value=0;pad.buttons[4].value=1
 assert.equal(next(true).roll,-1)
 assert.equal(next(true).steer,-1)
 assert.deepEqual(next(),{...neutral(),steer:-1,throttle:1})
 a.clear();assert.deepEqual(next(true),neutral())
 pad.axes[0]=0;pad.buttons[7].value=pad.buttons[4].value=0;next(true)
 pad.axes[0]=-.56
 assert.ok(Math.abs(next(true).roll+.5)<1e-6)
 pad.connected=false
 assert.deepEqual(next(true),neutral())
})
