import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Adapter} from '../../src/input'
test('D-pad up and down zoom exactly once, a recovery hold stays separate',()=>{
 const buttons=Array.from({length:17},()=>({pressed:false,value:0,touched:false}))
 const gp={id:'Controller',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons} as unknown as Gamepad
 const changes:number[]=[]
 const adapter=new Adapter(()=>true,()=>{},step=>changes.push(step))
 function poll(key:number=-1){
  buttons.forEach((b,i)=>{b.pressed=i===key;b.value=+(i===key)})
  return adapter.sample(.02,false,adapter.choose([gp]))
 }
 poll();poll(0);poll()
 for(let i=0;i<8;i++)poll(12)
 poll()
 for(let i=0;i<7;i++)poll(13)
 poll()
 assert.deepEqual(changes,[1,-1])
 for(let i=0;i<60;i++)assert.equal(poll(13).recover,true)
 poll()
 assert.deepEqual(changes,[1,-1])
})
