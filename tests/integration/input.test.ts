import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {encode,decode,FRAME_BYTES} from '../../src/codec'
import {neutral} from '../../src/contracts'
import {ruleId,unpack,type Recording} from '../../src/tape'

test('all button states and signed endpoints survive frame encoding',()=>{
 for(let mask=0;mask<32;mask++){
  const action={...neutral(),steer:-1,roll:1,throttle:1,brake:0,handbrake:!!(mask&1),kick:!!(mask&2),clamp:!!(mask&4),trim:!!(mask&8),recover:!!(mask&16)}
  const view=encode(action)
  assert.equal(view.byteLength,FRAME_BYTES)
  assert.equal(view.getUint8(10),mask)
  assert.deepEqual(decode(view),action)
 }
})
test('reject wrong challenge, reserved bits, truncated frames and non-finite controls',()=>{
 assert.throws(()=>encode({...neutral(),pitch:Infinity}))
 const a=encode(neutral())
 const recording={rules:ruleId,scope:'personal/local',mode:'fare',inputs:Buffer.from(a.buffer).toString('base64'),ticks:1} as Recording
 assert.deepEqual(unpack(recording),[neutral()])
 for(const edit of [{ticks:2},{ticks:10801},{rules:'unknown'},{inputs:'a'}, {mode:'online'}])assert.throws(()=>unpack({...recording,...edit} as Recording))
 a.setUint8(10,32);assert.throws(()=>decode(a))
})
