import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeFileSync } from 'node:fs'
import { neutral } from '../../src/contracts'
import { createPhysics } from '../../src/sim'
import { at, buildStreets, distance, orient, point, ribbonPoint } from '../../src/world/streets'

const t=buildStreets('descent')
const deck=t.links.filter(l=>!l.id.startsWith('leap'))
const surfaces=t.solids.filter(s=>s.points)
const values:Record<string,unknown>={}

test('Follows the designed right hairpin and separates its return from the entry',()=>{
  const hairpin=deck.filter(l=>l.id.startsWith('arc7.'))
  const turn=hairpin.reduce((r,l)=>r+l.bend,0)
  const diameter=distance(hairpin[0].a,hairpin.at(-1)!.b)
  assert.ok(Math.abs(174-turn*180/Math.PI)<.001)
  assert.ok(diameter>35&&diameter<36)
  assert.ok(Math.min(...hairpin.map(l=>l.bank))<-.15)
  values.geometry={length:t.finish-18,drop:t.spawn.p.y-.12-at(t,t.finish).p.y,
    minimumGrade:Math.min(...deck.map(l=>Math.tan(l.grade))),hairpinTurnDeg:turn*180/Math.PI,
    foldSpacingM:diameter,maximumBankDeg:Math.max(...deck.map(l=>Math.abs(l.bank)))*180/Math.PI,
    surfaces:surfaces.map(s=>s.surface),objects:t.solids.length,links:deck.length}
})

test('Every bank shares its complete edge and each support triangle faces upward',()=>{
  for(let i=1;i<deck.length;i++)for(const edge of [-7,0,7]){
    const p=ribbonPoint(deck[i-1],1,edge),q=ribbonPoint(deck[i],0,edge)
    assert.deepEqual(p,q)
  }
  let triangles=0
  for(const solid of surfaces){
    const points=solid.points!
    for(let j=0;j<points.length;j+=3){
      const a=points[j],b=points[j+1],c=points[j+2]
      const up=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)
      assert.ok(up>0)
      triangles++
    }
  }
  const apron=deck.filter(l=>l.gallery)
  assert(apron.length>12)
  assert.equal(triangles,(deck.length+apron.length)*4)
  assert.equal(t.solids.filter(s=>s.family==='facade').length,2*apron.length)
  assert(Math.max(...apron.map(l=>l.gallery![0]))>24)
})

test('Four-wheel probes resolve asphalt, split-grip curbs, outside berm, gravel and dirt',async()=>{
  const trials=[{s:48,x:0,wanted:'asphalt'},{s:185,x:5.23,wanted:'rumble'},
    {s:185,x:-5.25,wanted:'dirt'},{s:263,x:0,wanted:'gravel'},{s:960,x:0,wanted:'dirt'}]
  for(const {s,x,wanted} of trials){
    const {l,p,h,g}=at(t,s,x)
    const sim=await createPhysics({...t,spawn:{p:point(p,h,0,0,.24),q:orient(h,g,l.bank)}})
    try{
      const input={...neutral(),brake:1,handbrake:true}
      let car=sim.read()
      for(let i=0;i<84;i++)car=sim.step(input,[])
      const wheels=car.wheels.map(w=>({surface:w.surface,forceN:Math.round(w.load)}))
      values[s+'/'+x]={wheels,damage:car.severity}
      assert.ok(wheels.some(w=>w.surface===wanted&&w.forceN>0),JSON.stringify({s,x,wheels}))
      if(x!==0)assert.ok(wheels.some(w=>w.surface==='asphalt'&&w.forceN>0))
      assert.equal(car.wreck,false)
    }finally{sim.dispose()}
  }
})

test.after(()=>{
  if(process.env.RIBBON_RECEIPT==='1')writeFileSync('docs/work/evidence/world/terrain.json',JSON.stringify(values,null,2)+'\n')
})
