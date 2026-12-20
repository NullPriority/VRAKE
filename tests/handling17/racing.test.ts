import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stage} from '../../src/world/endless'
import {advice,bakeLine,command,sample,racingEnabled,setRacingEnabled} from '../../src/plateau/racing'
import {roads} from '../../src/plateau/streets'
import type {Snapshot} from '../../src/contracts'

test('A rolling descent needs earlier braking than a level corner, snow lowers entry speed',()=>{
 const points=Array.from({length:33},(_,i)=>({x:0,y:0,z:-i*3}))
 for(let i=1;i<33;i++){
  const a=i*Math.PI/32
  points.push({x:24*(1-Math.cos(a)),y:0,z:-96-24*Math.sin(a)})
 }
 const flat=bakeLine(points,'city',undefined,false)
 const downhill=bakeLine(points.map(p=>({...p,y:Math.min(0,p.z)*.22})),'city',undefined,false)
 const snow=bakeLine(points,'snow',undefined,false)
 assert(sample(downhill,58).limit<sample(flat,58).limit)
 assert(sample(snow,126).limit<sample(flat,126).limit)
 assert(sample(flat,78).offset<0&&sample(flat,126).offset>0)
 const m=sample(flat,126)
 assert.equal(command(m,m.limit+2),'Brake')
 assert.equal(command(m,m.limit-.5),'Release')
 assert.equal(command(m,m.limit-5),'Power')
})
test('Plateau guidance respects the chosen route, toggle, flight, reverse and pre-fork choice',()=>{
 const leg=stage(0,0,'city',42)
 const p=leg.routes[2].via.find(v=>Math.abs(v.z+291)<2)!
 const frame={car:{p,speed:28,v:{x:0,y:0,z:-28},q:{x:0,y:0,z:0,w:1}},hud:{passenger:'Nori',stage:0,stageX:0,theme:'city',plateauSeed:42,choice:'stunt',locked:true}} as Snapshot
 assert(advice(frame))
 assert(!advice({...frame,hud:{...frame.hud,locked:false}}))
 assert(!advice({...frame,car:{...frame.car,airborne:true}}))
 assert(!advice({...frame,car:{...frame.car,reverse:true}}))
 assert(!advice({...frame,hud:{...frame.hud,choice:'fast'}}))
 const jump=roads(leg).find(f=>f.type==='cut'&&f.launch)!
 assert(!advice({...frame,hud:{...frame.hud,choice:jump.from},car:{...frame.car,p:jump.launch!}}))
 setRacingEnabled(false)
 assert(!racingEnabled()&&!advice(frame))
 setRacingEnabled(true)
 assert(advice(frame))
})
