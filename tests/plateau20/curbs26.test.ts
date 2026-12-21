import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {V} from '../../src/contracts'
import {stage} from '../../src/world/endless'
import {roads} from '../../src/plateau/streets'
import {curbHeight,edgeWidth,offset,walkEdge} from '../../src/plateau/geo/ribbon'

const key=(p:V)=>[p.x,p.y,p.z].map(x=>Math.round(x*1e5)).join('/')

test('Every closed sidewalk has a bevel in the render and the tire surface, while drive-through mouths are flush',()=>{
 let intervals=0,bridges=0,apexes=0,cuts=0
 for(const [seed,i,theme] of [[42,0,'city'],[74,0,'city'],[57,3,'dirt'],[110,4,'snow']] as const){
  for(const f of roads(stage(i,10*i,theme,seed))){
   const points=f.solids!.find(s=>s.id===f.id+'/deck')!.points!
   const tires=new Set(points.map(key))
   const caps=new Set(f.decks.filter(d=>d.role==='curb').flatMap(d=>d.points.map(key)))
   const rows=f.sections
   for(let j=0;j<rows.length-1;j++)for(const side of [-1,1]){
    const p=rows[j],q=rows[j+1]
    const h=curbHeight(p,side),k=curbHeight(q,side)
    const label=[seed,i,f.id,j,side].join(' ')
    if(!(side<0?p.leftWall:p.rightWall)){
     assert.equal(h+k,0,label)
     continue
    }
    assert(h+k>0,label)
    intervals++
    if(p.span)bridges++
    if(p.apex)apexes++
    if(f.type==='cut')cuts++
    for(const row of [p,q]){
     const lip=walkEdge(row,side),room=edgeWidth(row,side)-lip
     const scale=Math.min(1,room/.48)
     assert(room>=0,label)
     const tip=offset(row,side*(lip+.36*scale),curbHeight(row,side))
     assert(tires.has(key(tip)),label)
     assert(caps.has(key({...tip,y:tip.y+.018})),label)
    }
   }
  }
 }
 assert(intervals>5000&&bridges>0&&apexes>0&&cuts>0)
})

test('Tightening curbs do not fold the pavement or produce zero-area tire triangles',()=>{
 for(const seed of [42,74,57,110])for(let n=0;n<4;n++){
  for(const f of roads(stage(n,n*10,'city',seed))){
   const points=f.solids!.find(s=>s.id===f.id+'/deck')!.points!
   for(let i=0;i<points.length;i+=3){
    const a=points[i],b=points[i+1],c=points[i+2]
    const y=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)
    if(!(y>0))assert.fail([seed,n,f.id,i,y].join(' '))
   }
  }
 }
})
