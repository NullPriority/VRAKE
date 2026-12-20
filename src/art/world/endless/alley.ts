import type {Solid,V} from '../../../contracts'
import {streetPoint,type EndlessPiece} from '../../../world/endless'
import {local} from '../../../trackside/mesh'
import {mix} from '../../../world/streets'
import {ivory,amber,navy} from '../kit'
import type {batches} from '../modules/piece'

type Layers=ReturnType<typeof batches>

/** Clip each banked triangle against the 2.8 m shoulder. A rectangular
 * overlay across a widening wing could cut through the road on a bend. */
export function alleyPaving(b:Layers,m:EndlessPiece,side:number){
 type Cut={p:V,d:number}
 function cut(f:number,u:number):Cut{
  const w=f?m.widthB:m.widthA
  return {p:streetPoint(m,f,(u-.5)*w,.012),d:w*(.5+side*(u-.5))-2.8}
 }
 function clip(a:Cut,c:Cut,e:Cut){
  const polygon:V[]=[]
  let last=e
  for(const vertex of [a,c,e]){
   if((last.d>0)!==(vertex.d>0))polygon.push(mix(last.p,vertex.p,last.d/(last.d-vertex.d)))
   if(vertex.d>0)polygon.push(vertex.p)
   last=vertex
  }
  for(let i=2;i<polygon.length;i++)b.setts.tri(polygon[0],polygon[i-1],polygon[i],0xffe2b8)
 }
 // Short pairs of amber studs trace the change of surface at the
 // mouths. Leave the space between the two lines free for the driver.
 if(Math.min(m.widthA,m.widthB)>4.25){
  for(const f of [.1,.26]){
   b.paint.grid(1,2,(u,t)=>{
    const q=f+.097*t,w=m.widthA+(m.widthB-m.widthA)*q
    return [streetPoint(m,q,side*(2.86+u*.17-w*.5),.042),u,t,amber]
   })
  }
 }
 for(const u of [0,.5]){
  const a=cut(0,u),c=cut(0,u+.5),d=cut(1,u),e=cut(1,u+.5)
  clip(a,c,e)
  clip(a,e,d)
 }
}

/** Cover the actual oriented collision box. Alternating dark and amber
 * bands read from both the street and the alley at a grazing angle. */
export function alleyIsland(b:Layers,s:Solid){
 const at=local(s),w=s.size.x*.5,h=s.size.y*.5,l=s.size.z*.5
 const count=Math.ceil(s.size.z/.85)
 for(const k of [-1,1]){
  b.concrete.grid(1,1,(u,t)=>[at(k*w,(2*u-1)*h,(2*t-1)*l),u,t,ivory])
  b.concrete.grid(1,1,(u,t)=>[at((2*u-1)*w,(2*t-1)*h,k*l),u,t,amber])
  for(let i=0;i<count;i++){
   b.paint.grid(1,1,(u,t)=>{
    const r=(i+t)/count
    const z=(r*2-1)*l+Math.min(1,i+t,count-i-t)*u*.34
    return [at(k*u*w,h+.009,z),u,t,i%2?navy:amber]
   })
  }
 }
 b.concrete.grid(1,1,(u,t)=>[at((2*u-1)*w,h,(2*t-1)*l),u,t,navy])
 for(const k of [-1,1])b.paint.grid(1,1,(u,t)=>[at(k*w*(.87+.13*u),h+.018,(2*t-1)*l),u,t,ivory])
}
