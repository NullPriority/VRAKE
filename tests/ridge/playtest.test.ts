import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stage} from '../../src/world/endless'
import {Orbit} from '../../src/camera/orbit'
import {Adapter} from '../../src/input'
import {neutral} from '../../src/contracts'
import {ladderKey,bracket} from '../../src/score/runline'
import {Run} from '../../src/run'
import {unpack} from '../../src/tape'
import {readFileSync} from 'node:fs'
import {grid} from '../../server/challenge'
test('Right stick click holds, ignores continuing stick motion and resets after release',()=>{
 const orbit=new Orbit()
 const pad={index:0,connected:true,id:'Standard Gamepad',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))} as unknown as Gamepad
 const input=new Adapter(()=>true,()=>{},()=>{},()=>orbit.toggle())
 const poll=(click=false)=>{Object.assign(pad.buttons[11],{pressed:click,value:Number(click)})
  assert.deepEqual(input.sample(1/60,false,input.choose([pad])),neutral());orbit.step(1/60,input.look)}
 poll();poll()
 ;(pad.axes as number[])[3]=.46
 for(let i=0;i<15;i++)poll()
 assert(orbit.pitch>.08)
 poll(true)
 const held=orbit.pitch
 for(let i=0;i<120;i++)poll(i<70)
 assert.equal(orbit.pitch,held)
 assert.equal(orbit.locked,true)
 poll(true)
 ;(pad.axes as number[])[3]=0
 for(let i=0;i<120;i++)poll()
 assert.equal(orbit.locked,false)
 assert(Math.abs(orbit.pitch)<.01)
 input.press('KeyC');assert(orbit.locked)
 orbit.reset();assert(!orbit.locked)
})
test('Plateau is distinct from classic on the device and on the server',()=>{
 const same={seed:42,drivetrain:'awd' as const,theme:'city' as const}
 assert.notEqual(ladderKey(bracket('fare',same)),ladderKey(bracket('fare',{...same,plateau:true})))
 assert.notEqual(grid('fare','city','awd',true),grid('fare','city','awd'))
})
test('The intuitive main line is not fixed across legs, common destination stays exact',()=>{
 const combinations=new Set<string>(),shortest=new Set<string>()
 for(let i=0;i<36;i++){
  const s=stage(i,0,'city',42)
  const {routes}=s
  assert.equal(routes.length,3)
  for(const route of routes){
   assert.deepEqual(route.destination,s.drop)
   assert.deepEqual(route.nextPickup,routes[0].nextPickup)
   assert.equal(route.connector[0].z,s.drop.z)
   assert(route.brief&&route.brief.grade>0)
  }
  shortest.add(routes.slice().sort((a,b)=>a.distance-b.distance)[0].risk)
  combinations.add(routes.map(r=>r.name+'-'+r.brief?.pins+'-'+r.brief?.jump).join('/'))
 }
 assert(combinations.size>15)
 assert(shortest.size>=2)
 const trio=stage(0,0,'city',74).routes
 assert(trio[2].distance<trio[1].distance&&trio[1].brief!.cut>200)
})
for(const id of ['hairpins','gap','transfer'])test('Stock '+id+' reaches the shared plateau with the recorded score',async()=>{
 const t=JSON.parse(readFileSync('src/recordings/special-'+id+'.json','utf8'))
 const run=await Run.start('fare',0,true,t.options)
 try{
  let airborne=0,left=false,right=false
  for(const a of unpack(t)){
   const f=run.step(a)
   if(f.car.airborne)airborne++
   left||=f.hud.routeHint?.startsWith('Hairpin left')??false
   right||=f.hud.routeHint?.startsWith('Hairpin right')??false
  }
  const h=run.frame.hud
  assert.equal(h.deliveries,1)
  assert.equal(h.score,t.score)
  assert.equal(h.tick,t.ticks)
  if(id==='hairpins')assert(left&&right)
  if(id==='gap')assert(airborne>=220)
  if(id==='transfer')assert((run.rules as any).ledger.some((e:any)=>e.event==='switch'&&e.source==='fast'))
 }finally{run.dispose()}
})
