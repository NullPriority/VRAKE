import type {Solid} from '../../../contracts'
import type {Crossing,EndlessPiece} from '../../../world/endless'
import {streetPoint} from '../../../world/endless'
import type {batches} from '../modules/piece'
import {lerp} from '../ribbon'

type Layers=ReturnType<typeof batches>
const cream=0xfff0cf,ink=0x203646
const route={safe:0x319eff,fast:0xff3944,stunt:0xffd22a}

/** Two opposing sweeps of route paint. Each starts inside its own
 * entrance and follows the diagonal downhill to the other carriageway. */
export function crossPaint(b:Layers,m:EndlessPiece,c:Crossing){
 const i=(m.station-c.start)/6,n=c.pieces.length
 const mark=(u:number,f:number)=>streetPoint(m,f,(u-.5)*lerp(m.widthA,m.widthB,f),.027)
 for(const k of [-1,1]){
  const hue=k===c.side?route[c.branch]:route.fast
  const edge=k>0?0:1
  for(let j=0;j<3;j++){
   b.paint.grid(1,2,(u,t)=>{
    const f=(j+.12+.48*t)/3
    const p=mark(edge+k*(.9+u*1.32)/lerp(m.widthA,m.widthB,f),f)
    return [p,p.x,-p.z,i===0||i===n-1?cream:hue]
   },k<0)
  }
  if(i===0||i>=n-1)continue
  const x=(i-.5)/(n-2)
  const advance=.17+.66*x
  // Leave the middle clear where the two lines intersect.
  if(Math.abs(x-.5)<.14)continue
  const heading=Math.atan2(k*.66*m.width,(n-2)*6)
  const dx=Math.sin(heading),ds=Math.cos(heading)
  const center=mark(edge+k*advance,.5)
  for(const sign of [-1,1]){
   b.paint.grid(5,2,(u,t)=>{
    const lateral=sign*u*1.75,along=1.1-u*1.86+(t-.5)*.56
    const f=.5+(along*ds-lateral*dx)/6
    const offset=center.x+along*dx+lateral*ds-lerp(m.a.x,m.b.x,f)
    const p=streetPoint(m,f,offset,.028)
    return [p,p.x,-p.z,hue]
   },sign<0)
  }
 }
}

/** Coping, pilasters and direction bands share the sloped collision
 * frame, including the shallow uphill end of the first junction. */
export function crossWall(b:Layers,s:Solid){
 const {piece:x}=b.fixtures.local(s.p,Math.PI/2,2*Math.atan2(s.q.x,s.q.w))
 const length=s.size.z,h=s.size.y
 const side=s.id.endsWith('/0')?-1:1
 x(0,0,0,1,h,length,0xa48871)
 x(0,h/2-.115,0,1.09,.23,length,cream)
 x(side*.5,.14,0,.033,1.26,length,ink)
 const count=Math.ceil(length/4)
 for(let j=0;j<count;j++){
  const z=((j+.5)/count-.5)*length
  x(side*.515,0,z,.102,h,.18,0xdbc6a3)
  for(const k of [-1,1]){
   x(side*.526,.14,z+k*length/count*.24,.045,.22,length/count*.39,cream)
  }
 }
}
