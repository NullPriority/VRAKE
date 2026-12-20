import {test} from 'node:test'
import assert from 'node:assert/strict'
import {streetProps} from '../../src/chaos/layout'
import {stage} from '../../src/world/endless'
import {terrainCut} from '../../src/art/world/endless/avenue'

test('The walking corridor behind carts clears actual wall boxes around corners',()=>{
 let checked=0,minimum=Infinity
 for(const theme of ['city','dirt','snow'] as const)for(const i of [0,1,5,32]){
  const x=-265*i,leg=stage(i,x,theme)
  const walls=leg.solids.filter(o=>o.id.endsWith('/facade'))
  for(const cart of streetProps(i,x,theme,42)){
   if(!['hotdog','fruit','news'].includes(cart.kind))continue

   let closest=Infinity
   for(const o of walls){
    const dz=cart.z-o.p.z
    if(Math.abs(dz)>20)continue
    const dx=cart.x-o.p.x,theta=-2*Math.atan2(o.q.y,o.q.w)
    const c=Math.cos(theta),s=Math.sin(theta)
    const side=Math.max(0,Math.abs(c*dx+s*dz)-o.size.x/2)
    const length=Math.max(0,Math.abs(c*dz-s*dx)-o.size.z/2)
    closest=Math.min(closest,Math.hypot(side,length)-cart.r)
   }
   assert(closest>3&&Number.isFinite(closest),cart.id+' clearance '+closest)
   minimum=Math.min(closest,minimum);checked++
  }
 }
 assert(checked>100)
 console.log(checked,'carts / minimum free passage in metres',minimum)
})

test('Terrain cut keeps channel, transfer and split deck triangles above the verge',()=>{
 let checked=0
 for(const i of [0,1,9]){
  const s=stage(i,i*749)
  const cut=terrainCut(s)
  for(const f of s.features??[])for(const deck of f.decks){
   if(deck.visualOnly||deck.role==='paint'||deck.role==='wall')continue
   for(let j=0;j<deck.points.length;j+=3){
    const [a,b,c]=deck.points.slice(j,j+3)
    const q=cut({x:(a.x+b.x+c.x)/3,y:1000,z:(a.z+b.z+c.z)/3})
    assert(q.y<Math.min(a.y,b.y,c.y)-.25,f.id)
    checked++
   }
  }
 }
 assert(checked>1000)
 console.log(checked,'infrastructure triangles')
})
