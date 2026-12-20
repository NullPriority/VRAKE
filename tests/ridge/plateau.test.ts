import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildPlateau,type PlateauRoad} from '../../src/plateau/geometry'
import {offset} from '../../src/plateau/geo/ribbon'
import type {V} from '../../src/contracts'

const distance=(a:V,b:V)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const streets=(i:number,x:number,theme:'city'|'dirt'|'snow',seed:number)=>{
 const leg=buildPlateau(i,x,theme,seed)
 return {...leg,roads:leg.features as PlateauRoad[]}
}

test('One common dispatch plateau and continuous next district seam on every generation',()=>{
 for(const theme of ['city','snow','dirt'] as const)for(const seed of [42,43,44,999999]){
  const a=streets(0,0,theme,seed)
  assert.equal(a.routes.length,3)
  const end=a.routes[0].nextPickup
  for(const r of a.routes){
   assert.deepEqual(r.destination,a.drop)
   assert(distance(r.via.at(-1)!,a.drop)<.0001)
   assert.deepEqual(r.nextPickup,end)
   assert.deepEqual(r.connector.at(-1),end)
   assert(r.via.every((p,i)=>!i||distance(p,r.via[i-1])<6.5))
  }
  const b=streets(1,end.x,theme,seed)
  assert.deepEqual(end,b.pickup)
  const before=a.roads.at(-1)!.sections.at(-1)!,after=b.roads[0].sections[0]
  for(const side of [-1,1])assert(distance(offset(before,side*before.width/2),offset(after,side*after.width/2))<1e-6)
 }
})
test('Modular chutes and switchbacks assemble independently of jump placement and color',()=>{
 const names=new Set<string>(),slots=new Set<number>(),lips=new Set<number>()
 const patterns=new Set<string>()
 for(let seed=42;seed<=80;seed++){
  const a=streets(0,0,'city',seed)
  const yellow=a.roads.find(f=>f.branch==='stunt'&&f.type==='main')!
  const red=a.roads.find(f=>f.branch==='fast'&&f.type==='main')!
  const blue=a.roads.find(f=>f.type==='cut'&&f.branch==='safe')!
  for(const r of a.routes)names.add(r.name)
  slots.add(Math.sign(yellow.sections[0].p.x))
  if(blue.launch){
   lips.add(blue.launch.z)
   assert(blue.landing&&blue.launch.y-blue.landing.y>15)
   assert(blue.sections.filter(x=>x.gap).length>15)
  }
  const folds=(f:typeof yellow)=>f.sections.filter((q,i)=>i>0&&q.right.x<0&&f.sections[i-1].right.x>=0).length
  patterns.add([folds(red),folds(yellow),blue.launch?.z].join('/'))
  if(seed===42){
   assert(yellow.sections.filter(x=>x.right.x<-.99).length>=8)
   assert(red.sections.some((q,i,rows)=>i>0&&(rows[i-1].p.y-q.p.y)/(q.s-rows[i-1].s)>.35))
  }
  if(seed===74){
   assert(folds(red)===1&&!folds(yellow))
   assert(a.routes[2].distance<770&&a.routes[1].distance>1000)
   assert(a.roads.some(f=>f.type==='cut'&&f.from==='fast'))
  }
  assert(Math.max(...yellow.sections.map(x=>Math.abs(x.right.y)))>.1)
  assert.equal(a.roads.filter(f=>f.type==='cross'&&f.to==='fast').length,2)
 }
 assert.equal(lips.size,3)
 assert.equal(slots.size,2)
 assert(names.size>=12)
 assert(patterns.size>=12)
})
test('Swept bends retain positive inside radii and floor normals across mirror, seed and surface',()=>{
 for(let i=0;i<36;i++){
  const a=streets(i,63.126*i,(['city','dirt','snow'] as const)[i%3],(3822+i*113)%1000000)
  assert.equal(a.solids.length,new Set(a.solids.map(s=>s.id)).size)
  for(const f of a.roads){
   for(let j=1;j<f.sections.length;j++){
    const u=f.sections[j-1],v=f.sections[j]
    const turning=Math.hypot(v.right.x-u.right.x,v.right.z-u.right.z)
    assert(v.s-u.s>Math.max(u.width,v.width)*turning*.5,f.id+' '+j)
   }
   const p=f.decks.find(d=>d.role==='paving')!.points
   for(let k=0;k<p.length;k+=3){
    const [a,b,c]=[p[k],p[k+1],p[k+2]]
    const up=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)
    assert(Number.isFinite(a.y+b.y+c.y+up)&&up>0)
   }
  }
 }
})
