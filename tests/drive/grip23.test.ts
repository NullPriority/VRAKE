import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hairpin} from '../../tools/grip23'
import {slide} from '../../tools/power21'

test('RWD catches a late lift before the rear comes around and can earn the drift exit reward',async()=>{
 for(const dir of [-1,1]){
  const attempt=(duration:number)=>slide(1,0,dir,'rwd',.88,duration,'fare',.45,106)
  const ordinary=await attempt(82),late=await attempt(96),deep=await attempt(110)
  assert(ordinary.peak>17&&ordinary.peak<21)
  assert(late.peak>23&&late.peak<31&&late.boost&&Math.abs(late.final!)<3)
  assert(deep.peak>31&&deep.peak<40&&Math.abs(deep.final!)<7)
 }
})

test('A handbrake tap and feathering through the apex sustain a full U-turn in both directions',async()=>{
 for(const dir of [-1,1]){
  const h=await hairpin(dir)
  assert(h.heading>175&&h.turn<185&&Math.abs(h.final!)<3)
  assert(h.chain>100&&h.peak>20&&h.peak<30)
  assert(h.lowest>7&&h.speed>9&&dir*h.x<24&&dir*h.x>18)
 }
})
