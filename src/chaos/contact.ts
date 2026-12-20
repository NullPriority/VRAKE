import type {Car} from '../contracts'
import {rotate,vec,invert} from '../sim/math'
import type {PropKind,StreetProp} from './layout'

const value:Record<PropKind,number>={fence:12,hedge:10,shutter:18,hotdog:35,fruit:35,news:30,tree:20,pole:20,bench:20,bin:15,planter:15,sign:10,meter:10}
const height:Partial<Record<PropKind,number>>={fence:1.19,hedge:1.36,shutter:4.4,pole:6,hotdog:2.3,fruit:2.35,news:2.2,tree:3.3,bench:.85}
const cell=10
/** Lightweight fixtures break on the same fixed tick in a replay and during
 * play. Treat the vehicle as a moving box and the prop as a vertical capsule.
 * Only the visual fragments get velocity. Nothing is left in the tire solver. */
export class StreetHits {
 private lots=new Map<number,StreetProp[]>()
 private spent=new Set<string>()
 broken:readonly string[]=[]
 constructor(props:readonly StreetProp[]){
  for(const p of props){
   const k=Math.floor(p.z/cell)
   if(!this.lots.has(k))this.lots.set(k,[])
   this.lots.get(k)!.push(p)
  }
 }
 step(c:Car){
  if(c.wreck||c.speed<.25)return 0
  const moving=c.speed>=2.6
  const key=Math.floor(c.p.z/cell)
  let points=0
  for(let k=key-1;k<=key+1;k++){
   const group=this.lots.get(k)
   if(!group)continue
   for(const p of group){
    if(!moving&&p.kind!=='fence'&&p.kind!=='shutter'&&p.kind!=='hedge')continue
    const x=p.x-c.p.x,z=p.z-c.p.z
    if(x*x+z*z>13||this.spent.has(p.id))continue
    const h=height[p.kind]??1.23
    const y=Math.min(h,Math.max(.04,c.p.y+.7-p.y))
    const b=rotate(invert(c.q),vec(x,y+p.y-c.p.y,z))
    const dx=Math.max(0,Math.abs(b.x)-.955),dz=Math.max(0,Math.abs(b.z)-2.32)
    if(b.y<.08||b.y>1.52||dx*dx+dz*dz>p.r*p.r)continue
    if(moving)points+=value[p.kind]
    this.spent.add(p.id)
   }
  }
  if(this.spent.size!==this.broken.length)this.broken=[...this.spent]
  return points
 }
}
