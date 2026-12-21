import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stage} from '../../src/world/endless'
import {roads} from '../../src/plateau/streets'
import {offset,walkEdge,curbHeight} from '../../src/plateau/geo/ribbon'
import type {PlateauRoad,Section} from '../../src/plateau/geometry'

// Follow the highest physical triangle under a tire instead of merely
// comparing route pins or the bounding box of a road.
function surface(f:PlateauRoad,x:number,z:number){
 const vertices=f.solids!.find(s=>s.id.endsWith('/deck'))!.points!
 let y=-Infinity
 for(let i=0;i<vertices.length;i+=3){
  const a=vertices[i],b=vertices[i+1],c=vertices[i+2]
  if(z<Math.min(a.z,b.z,c.z)-1e-6||z>Math.max(a.z,b.z,c.z)+1e-6)continue
  const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
  const d=bx*cz-bz*cx
  if(Math.abs(d)<1e-8)continue
  const u=((x-a.x)*cz-(z-a.z)*cx)/d,w=((z-a.z)*bx-(x-a.x)*bz)/d
  if(u>=-1e-6&&w>=-1e-6&&u+w<=1.000001)y=Math.max(y,a.y+u*(b.y-a.y)+w*(c.y-a.y))
 }
 return y
}
const grade=(a:Section,b:Section)=>Math.atan2(b.p.y-a.p.y,b.s-a.s)
test('Both tire lines and both curb caps meet at every two- and three-way seam',()=>{
 let count=0
 for(const [seed,i,theme] of [[42,0,'city'],[42,1,'city'],[57,3,'dirt'],[74,0,'snow'],[613,5,'city'],[300,2,'city']] as const){
  const all=roads(stage(i,31.75*i,theme,seed))
  for(const parent of all.filter(r=>r.junction)){
   const j=parent.junction!,end=j.start?0:-1
   const a=parent.sections.at(end)!,neighbor=parent.sections.at(j.start?1:-2)!
   for(const shift of j.offsets){
    const x=a.p.x+shift,z=a.p.z
    const branch=all.find(f=>f!==parent&&Math.hypot(f.sections.at(j.start?-1:0)!.p.x-x,f.sections.at(j.start?-1:0)!.p.z-z)<1e-5)!
    assert(branch,parent.id)
    const row=branch.sections.at(j.start?-1:0)!,next=branch.sections.at(j.start?-2:1)!
    const before=j.start?grade(a,neighbor):grade(neighbor,a)
    const after=j.start?grade(next,row):grade(row,next)
    assert(Math.abs(before-after)*180/Math.PI<3.1,branch.id+' pitch')
    for(const sign of [-1,1]){
     assert(Math.abs(walkEdge(row,sign)-j.half)<1e-5)
     for(const w of [0,.83,1.5,j.half-.06,j.half+.16,j.half+.36]){
      const y=surface(parent,x+sign*w,z),other=surface(branch,x+sign*w,z)
      assert(Math.abs(y-other)<.002,[seed,i,parent.id,branch.id,w,y,other].join(' '))
      assert(Math.abs(y-a.p.y-(w>j.half?curbHeight(row,sign)*(w<j.half+.3?.65:1):0))<.002)
     }
    }
    count++
   }
  }
 }
 assert.equal(count,60)
})
test('Seed 42 blue route offers two asphalt lines over both aprons',()=>{
 for(const f of roads(stage(0,0,'city',42)).filter(f=>f.junction?.offsets.length===2)){
  const j=f.junction!
  for(const p of f.sections){
   const d=j.start?p.s:f.sections.at(-1)!.s-p.s
   if(d>j.run)continue
   const t=1-d/j.run
   for(const side of [-1,1])for(const wheel of [-.9,.9]){
    const v=offset(p,side*13*t*t*(3-2*t)+wheel)
    assert(Math.abs(surface(f,v.x,v.z)-v.y)<.015,[f.id,d,side].join(' '))
   }
  }
 }
})
