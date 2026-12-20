import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Run} from '../../src/run'
import {neutral} from '../../src/contracts'
import {unpack} from '../../src/tape'
import {decode,encode} from '../../src/codec'

test('The late left correction from the old floating gap hits the receiving street without an off-map reset',async()=>{
 const tape=JSON.parse(readFileSync('src/recordings/special-gap.json','utf8'))
 const input=unpack(tape)
 const run=await Run.start('fare',0,true,tape.options)
 let contact='',lastGround=0,air=0
 try{
  for(let i=0;i<3330;i++){
   const action=i<2300?input[i]:i<2420?{...neutral(),steer:-1,throttle:.8}:{...neutral(),brake:.25}
   const {hud,car}=run.step(decode(encode(action)))
   if(i<2300)continue
   if(car.airborne)air++
   if(!car.airborne)lastGround=hud.tick
   if(!contact&&car.impacts.length)contact=car.impacts[0].id
   if(i%120===0)console.log(i,car.p.x,car.p.y,car.p.z,contact,car.severity)
   assert.equal(hud.status,'driving')
   assert.equal(hud.passenger,'Nori')
   assert.equal(hud.roadReturn,undefined)
  }
  console.log({contact,lastGround,air})
  assert(air>20&&contact&&lastGround>3200)
  assert(run.frame.car.severity<.5,'the truss cannot turn a glancing correction into a wreck')
  assert(run.frame.car.p.z< -390,'car must keep progressing beyond the catch')
 }finally{run.dispose()}
})
