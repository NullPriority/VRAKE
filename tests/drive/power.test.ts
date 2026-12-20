import {test} from 'node:test'
import assert from 'node:assert/strict'
import {slide} from '../../tools/power21'
import {powerOversteer} from '../../src/sim/drive'
import {Adapter} from '../../src/input'

test('Shift feathers W and arrows without changing airborne pitch or braking',()=>{
 const pad=new Adapter(()=>true,()=>{})
 pad.press('KeyW');assert.equal(pad.sample(.01,false).throttle,1)
 pad.press('ShiftLeft')
 assert.equal(pad.sample(.01,false).throttle,.45)
 assert.equal(pad.sample(.01,false).brake,0)
 pad.up('ShiftLeft');assert.equal(pad.sample(.01,false).throttle,1)
 pad.clear();pad.press('ShiftRight');pad.press('ArrowUp')
 assert.equal(pad.sample(.01,false).throttle,.45)
 assert.equal(pad.sample(.01,true).throttle,1)
})
test('Coasting, backing up, braking and driving straight leave the tire budget intact',()=>{
 for(const [long,gas,steer,brake] of [[20,0,1,0],[-7,1,1,0],[22,1,1,.4],[22,1,0,0],[4,1,1,0]]){
  const tire={side:-1400,longitudinal:3400,grip:4200}
  powerOversteer(tire,long,gas,steer,0,brake)
  assert.equal(tire.side,-1400)
 }
})
test('RWD can initiate and catch on power alone, and a short handbrake input sheds speed',async()=>{
 for(const dir of [-1,1]){
  const take=(gas:number,hand=0,catchGas=.45)=>slide(gas,hand,dir,'rwd',.88,82,'fare',catchGas,106)
  const grip=await take(.45),feather=await take(1),full=await take(1,0,1),braked=await take(1,20)
  assert(grip.peak<12)
  assert(feather.peak>16&&feather.peak<32&&feather.chain>=48)
  assert(feather.boost&&Math.abs(feather.final!)<4)
  assert(full.peak>feather.peak+8)
  assert(braked.exit<feather.exit-1&&braked.peak>15)
  console.log({dir,grip:grip.peak,feather:feather.peak,full:full.peak,braked:braked.peak,slowdown:feather.exit-braked.exit})
 }
})
