import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stage} from '../../src/world/endless'
import {roads} from '../../src/plateau/streets'
import {lip,offset} from '../../src/plateau/geo/ribbon'
import {Field} from '../../src/plateau/art/terrain'
import {crossing} from '../../src/plateau/art/creek'
import {Group,MeshBasicMaterial} from 'three/webgpu'

const length=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z)
test('The planted splits keep the three routes open and the seeded inside line saves distance',()=>{
 let apices=0,blocks=0,metres=0,links=0,remaining=0,total=0
 const patterns=new Set<string>()
 for(const seed of [42,57,74,110])for(let leg=0;leg<4;leg++){
  const s=stage(leg,leg*19+5,'city',seed)
  const choices:number[]=[]
  for(const f of roads(s)){
   const a=f.sections
   if(f.type==='start'||f.type==='finish'){
    const obstacles=f.solids!.filter(o=>o.id.includes('/block/')&&o.id.endsWith('/bed'))
    assert(obstacles.length)
    for(const o of obstacles){
     blocks++
     for(const r of s.routes)for(const p of r.via){
      if(Math.abs(o.p.z-p.z)>o.size.z/2+2.6)continue
      assert(Math.abs(o.p.x-p.x)>o.size.x/2+1.15,'route pinched by planting')
     }
    }
   }
   if(f.id.endsWith('/blue-out'))for(const o of f.solids!){
    if(o.id.includes('/block/'))assert(a[Number(o.id.split('/block/')[1].split('/')[0])].s>=72)
   }
   if(f.type==='cross')links++
   if(f.type!=='main'&&f.type!=='out')continue
   let run=0,regular=0,inside=0
   for(let i=0;i<a.length-1;i++){
    const p=a[i],q=a[i+1]
    if(p.curb!<=4.2)remaining++
    total++
    if(p.apex){
     assert(p.leftWall&&p.rightWall&&!p.median)
     assert(lip(p,Math.sign(p.apex))<=p.width/2-1.04)
     assert.equal(lip(p,-Math.sign(p.apex)),p.curb)
    }
    if((p.apex||q.apex)&&(!p.apex||!q.apex||p.apex*q.apex>0)){
     run=Math.max(run,Math.abs(p.apex??0))
     regular+=length(p.p,q.p)
     inside+=length(offset(p,p.apex??0),offset(q,q.apex??0))
    }else if(run){
     if(run>=1.5&&regular-inside>.25){metres+=regular-inside;apices++;choices.push(Math.round(p.s))}
     regular=inside=run=0
    }
   }
  }
  patterns.add(choices.join(','))
 }
 console.log({apices,blocks,metres,links,patterns:patterns.size,narrow:remaining/total})
 assert(apices>32&&blocks>48&&metres>40&&patterns.size>12&&remaining/total>.63)
})

test('Every bridge has an open span and a creek below the wheels',()=>{
 const m=new MeshBasicMaterial(),palette={paint:m,fixtures:m}
 let n=0
 try{
  for(const seed of [42,74,61]){
   const s=stage(0,0,'city',seed),field=new Field(s),root=new Group()
   for(const f of roads(s))field.cut(f)
   const jobs=roads(s).map(f=>crossing(field,f,root,palette))
   field.grade()
   for(const job of jobs)job?.()
   for(const f of roads(s)){
    if(!f.sections.some(p=>p.span))continue
    n++
    const group=root.getObjectByName('Creek • '+f.name)
    assert(group&&group.getObjectByName('Trestle and lanterns'))
    const water=group.getObjectByName('Tidal creek')
    assert(water&&f.landing)
    const y=field.at(f.landing.x,f.landing.z)
    assert(y<f.landing.y)
    const centre=f.sections.find(q=>q.arch&&q.arch>4)
    assert(centre)
    assert(f.boxes!.every(b=>b.size.y<2.1))
    group.traverse(part=>{if('geometry' in part)(part.geometry as {dispose():void}).dispose()})
   }
  }
  assert(n>=2)
 }finally{m.dispose()}
})
