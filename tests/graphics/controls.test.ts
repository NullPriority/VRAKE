import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Adapter,trigger,stick} from '../../src/input'
import {neutral} from '../../src/contracts'
import {parse,serialize,daylight,groups,ids,controls,builtins} from '../../src/dev/graphics/settings'

test('Six setting groups survive a portable round trip. Unknown keys and future schema rejected.',()=>{
 assert.equal(groups.length,6)
 for(const g of groups)assert.ok(ids.some(k=>controls[k].group===g))
 for(const [name,s] of Object.entries(builtins)){
  const doc=serialize(s,name)
  assert.deepEqual(parse(JSON.stringify(doc)),{settings:s,name,changed:[]})
 }
 const json=serialize(daylight,'Practice')
 assert.throws(()=>parse(JSON.stringify({...json,schemaVersion:5})))
 assert.throws(()=>parse(' '.repeat(65537)))
 assert.throws(()=>parse(JSON.stringify({...json,simulation:{speed:87}})))
 assert.throws(()=>parse(JSON.stringify(json).replace('"scale":1','"scale":"unsafe"')))
 assert.throws(()=>parse(JSON.stringify(json).replace('"scale":1','"scale":1e900')))
 assert.throws(()=>parse(JSON.stringify(json).replace('"scale":1','"scale":1,"shader":"executable"')))
 const clamped=parse(JSON.stringify(json).replace('"scale":1','"scale":900'))
 assert.deepEqual(clamped.changed,['scale']);assert.equal(clamped.settings.scale,1)
})
test('Keyboard throttle and contextual air pitch are independent',()=>{
 const input=new Adapter(()=>true,()=>{})
 const next=(air=false)=>input.sample(.016,air,null)
 input.press('KeyW')
 assert.equal(next().throttle,1)
 assert.equal(next(true).pitch,0)
 input.up('KeyW');input.press('KeyW')
 assert.equal(next(true).pitch,-1)
 input.up('KeyW');input.press('KeyS')
 assert.equal(next(true).pitch,1)
 assert.equal(next().pitch,0)
 assert.equal(next(true).pitch,0)
 input.press('Digit1')
 assert.ok(next().kick&&!next().kick)
 input.clear();assert.deepEqual(next(),neutral())
})
const gamepad=(id:string,index=2)=>({
 id,mapping:'standard',connected:true,index,axes:[0,0,0,0],
 buttons:Array.from({length:17},()=>({value:0,pressed:false,touched:false}))
}) as unknown as Gamepad
const button=(g:Gamepad,b:number,v=1)=>Object.assign(g.buttons[b],{value:v,pressed:v>.5})
for(const name of ['Xbox Wireless Controller','DualSense Wireless Controller']){
 test(name+' synthetic baseline, stale index, null slots and release guard',()=>{
  const g=gamepad(name)
  let play=true
  const nav:string[]=[]
  const input=new Adapter(()=>play,k=>nav.push(k))
  const next=(air=false)=>input.sample(.016,air,input.choose([null,null,g]))
  button(g,0)
  assert.deepEqual(next(),neutral())
  assert.deepEqual(next(),neutral())
  button(g,0,0);next()
  button(g,0)
  // Browser first exposed the controller with the activation press already held.
  // A fresh press after release must work without a second takeover gesture.
  assert.ok(next().kick)
  assert.ok(!next().kick)
  button(g,0,0);next();button(g,0)
  assert.ok(next().kick&&!next().kick)
  button(g,2);button(g,4);button(g,13);button(g,7,.51)
  ;(g.axes as number[])[0]=.56
  const f=next()
  assert.equal(f.roll,0);assert.equal(f.handbrake,true)
  assert.equal(f.recover,true);assert.ok(Math.abs(f.throttle-.5)<1e-5)
  assert.ok(Math.abs(f.steer-.5)<1e-5)
  button(g,1);button(g,3)
  const tools=next(true)
  assert.ok(tools.trim&&tools.clamp)
  assert.equal(tools.roll,0)
  assert.equal(tools.steer,-1)
  assert.ok(!next(true).trim&&!next().clamp)
  assert.equal(input.choose([null]),null)
  assert.deepEqual(next(),neutral())
  assert.ok(!next().recover)
  const h=gamepad('replacement');button(h,7)
  assert.deepEqual(input.sample(.016,false,input.choose([h])),neutral())
  ;(h.axes as number[])[0]=NaN
  assert.equal(input.choose([h]),null)
  play=false
  const clean=gamepad(name),poll=()=>input.sample(.016,false,input.choose([clean]))
  poll();button(clean,0);poll();button(clean,0,0);poll()
  button(clean,13);assert.deepEqual(poll(),neutral())
  assert.equal(nav.at(-1),'down')
  input.clear();play=true
  assert.equal(poll().recover,false)
 })
}
test('Deadzone and trigger endpoints',()=>{
 assert.deepEqual(stick(.05,-.1),[0,0])
 assert.equal(trigger(.02),0)
 assert.equal(trigger(1),1)
 assert.equal(trigger(NaN),0)
 const [a,b]=stick(1,1);assert.ok(Math.abs(1-Math.hypot(a,b))<1e-8)
})
