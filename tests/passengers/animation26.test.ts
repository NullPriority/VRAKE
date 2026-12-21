import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decodeHead} from '../../src/passengers/cast/head'
import {roster} from '../../src/passengers/cast/identity'
import {strict as assert} from 'node:assert'
import * as T from 'three/webgpu'
import type {Sedan} from '../../src/assets'
import {Run} from '../../src/run'
import {neutral} from '../../src/contracts'
import {createPassengers} from '../../src/passengers/animation'
import {greetings,selectGreeting} from '../../src/passengers/animation/greetings'
import {doorFraction,handle} from '../../src/passengers/door'

for(const [name] of roster){
 const id=name.toLowerCase()
 const bin=gunzipSync(readFileSync(new URL('../../public/cast26/'+id+'.bin',import.meta.url)))
 const g=decodeHead(id,Uint8Array.from(bin).buffer)
 assert(g.attributes.position.count>1500)
 assert.equal(g.morphAttributes.position!.length,2+(g.userData.hair?.n??0))
 assert.deepEqual(g.morphAttributes.position!.slice(0,2).map(m=>m.name),['blink','call'])
 assert(g.morphAttributes.position!.every(a=>a.array.some(v=>v!==0)))
}

for(const endless of [true,false])test('All 24 pickup performances stay planted and reach the '+(endless?'right':'left')+' door',async()=>{
 const run=await Run.start('fare',0,endless)
 for(let i=0;!run.frame.hud.service&&i<60;i++)run.step(neutral())
 const scene=new T.Scene(),passengers=createPassengers(scene,{} as Sedan)
 const frame=run.frame,s=frame.hud.service!
 const seen=new Set<string>(),signatures=new Set<string>(),replies=new Set<string>()
 try{
  for(let i=0;i<24;i++){
   const rider=i%12
   const cue=selectGreeting(rider,i,42)
   assert.equal(cue,selectGreeting(rider,i+24,42))
   assert.notEqual(cue,selectGreeting(rider,i,43))
   seen.add(cue[0])
   const marks:number[]=[],free:number[]=[]
   let plants=0,walks=0
   let prev:T.Vector3|undefined
   for(let j=0;j<=480;j+=4){
    const t=j/480
    passengers.apply({...frame,hud:{...frame.hud,tick:j,stage:i,riders:[],plateauSeed:endless?42:42+Math.floor(i/12),service:{...s,bay:endless?i:s.bay,rider,elapsed:j}}})
    const model=scene.children.find(c=>c.visible&&c instanceof T.Group)!
    model.updateMatrixWorld(true)
    const headMesh=model.getObjectByName('Cast / '+roster[rider][0].toLowerCase()) as T.Mesh
    assert(headMesh?.isMesh)
    assert(headMesh.morphTargetInfluences!.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
    const joint=(name:string,p=new T.Vector3())=>model.getObjectByName(name)!.localToWorld(p)
    const head=joint('head')
    assert(Number.isFinite(head.length()))
    if(prev)assert(prev.distanceTo(head)<.28,cue[0]+' discontinuous head')
    prev=head
    if(t>.13&&t<.39){
     walks++
     if(Math.abs(Math.min(joint('left.foot').y,joint('right.foot').y)-s.door.y-.053)<.009)plants++
    }
    if(t>.03&&t<.29&&j%16===0){
     for(const name of ['left.hand','right.hand'])marks.push(...joint(name).toArray().map(n=>Math.round(n*100)))
    }
    if(t>=.4&&t<=.53){
     free.push(...joint(s.side===1?'left.hand':'right.hand').toArray().map(n=>Math.round(n*1000)))
     const palm=joint(s.side===1?'right.hand':'left.hand',new T.Vector3(0,-.079,0))
     palm.sub(frame.car.p).applyQuaternion(new T.Quaternion().copy(frame.car.q).invert())
     assert(palm.distanceTo(handle(s.side,doorFraction(t)))<.01,cue[0]+' handle contact')
    }
   }
   assert(plants>=walks*.9,cue[0]+' support foot')
   signatures.add(marks.join(','))
   replies.add(free.join(','))
  }
  assert.equal(seen.size,greetings.length)
  assert.equal(signatures.size,24)
  assert.equal(replies.size,24)
 }finally{
  passengers.dispose()
  assert(!scene.children.length)
  run.dispose()
 }
})
