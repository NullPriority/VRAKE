import {test} from 'node:test'
import assert from 'node:assert/strict'
import {channels,levels,defaults,mixer} from '../../src/dev/graphics/mix'

test('Audio controls recover invalid values independently and clamp range',()=>{
 assert.deepEqual(levels({master:104,voices:-1,wind:43.8,engine:'nan',turbo:Infinity,extra:0}),{...defaults,wind:44,voices:0})
 assert.deepEqual(levels(null),defaults)
})
test('The session mix is retained even without storage',()=>{
 const saved=mixer.set({...defaults,impact:0})
 assert.equal(mixer.values.impact,0)
 assert.equal(defaults.impact,100)
 assert.equal(Object.keys(mixer.values).length,channels.length)
 if(typeof localStorage==='undefined')assert.equal(saved,false)
 mixer.set(defaults)
})
