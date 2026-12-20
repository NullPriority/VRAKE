import type {Solid} from '../contracts'
import type {Link} from '../world/streets'
import {Pack,local,lemon,iron,steel,navy,burn,asphalt,rust,offwhite,type Frame} from './mesh'
import type {Print} from './graphics'

const brands:Print[]=['strake','works','port','racing']
export function wall(b:Pack,s:Solid,l:Link,side:number,slot:number){
 const f=local(s),h=s.size.y/2,w=s.size.x/2,len=s.size.z
 const outside=l.bend*side<0
 const stage=l.start<124||l.start>1440
 const mesh=outside||stage||(l.start>921&&l.start<1002)
 const covered=stage||outside||l.surface!=='asphalt'||slot%13<3
 const x=-side*w
 const face=(t:number,y:number,d=0)=>f(x-side*d,y,(t-.5)*len)
 // Profile the retaining concrete and bolt a corrugated steel rail over it.
 // The inner lip and top are copied from the actual OBB face.
 b.rubber.patch(1,3,(u,v)=>{
  const i=Math.round(v*3)
  return face(u,[-h,-.28,-.195,-.158][i],[-.016,0,-.042,-.109][i])
 },0xa8937e)
 b.rubber.patch(1,1,(u,v)=>f(w*side*(2*v-1),-h,(u-.5)*len),iron)
 if(covered){
  const bays=Math.max(1,Math.round(len/3.3))
  for(let i=0;i<bays;i++){
   const paint:Print=stage?(i===slot%2?brands[(slot+(side>0?2:0))%4]:'rail'):(i+slot*bays)%2?'wall':'rail'
   // Board lettering is upright and faces inward on both verges.
   b.signs.patch(1,1,(u,v)=>face((i+(side>0?u:1-u))/bays,-.215+v*.783),paint)
  }
  b.rubber.patch(1,1,(u,v)=>face(u,.568+.062*v,-.031*v),offwhite)
  b.rubber.patch(1,1,(u,v)=>face(u,h,-.031-v*(w*2-.031)),0xc1b19d)
  b.rubber.patch(1,1,(u,v)=>f(side*w,-h+v*h*2,(u-.5)*len),0x887461)
  for(const u of [0,1])b.rubber.patch(1,1,(x,y)=>face(u,-.212+.79*y,-.012-.415*x),0x837c72)
  if(!stage)for(let i=0;i<bays;i++){
   const a=face((i+.5)/bays,.553,-.058)
   b.metal.beam(a,face((i+.5)/bays,.624,-.058),.058,lemon)
  }
 }else{
  const row=[[-.18,-.086],[-.13,-.038],[-.045,0],[.01,-.054],[.076,-.054],[.145,0],[.212,-.054],[.25,-.082]]
  b.rubber.patch(1,row.length-1,(u,v)=>{
   const [y,d]=row[Math.round(v*(row.length-1))]
   return face(u,y,d)
  },steel)
  b.metal.beam(face(0,.49,-.073),face(1,.49,-.073),.1,iron)
  b.rubber.patch(1,2,(u,v)=>face(u,h-.119+v*.119,-.018-.078*v*v),0x9aa1a0)
  b.rubber.patch(1,1,(u,v)=>face(u,h,-.096-.075*v),0xbdc6c8)
 }
 const count=Math.ceil(len/3.7)
 for(let i=0;i<count;i++){
  const z=(i/count-.5)*len
  b.pole(f,side*.045,.116,z,.136,.99,iron)
  b.pole(f,side*.045,-.183,z,.165,.139,rust)
  if(!covered){
   const u=(i+.18)/count
   b.metal.beam(face(u,.35,-.02),face(u,.54,-.02),.109,slot%3?offwhite:lemon)
  }
  if(mesh){
   b.pole(f,side*.143,1.32,z,.066,1.78,iron)
   b.metal.beam(f(side*.143,2.18,z),f(side*.356,2.59,z),.057,steel)
  }
 }
 if(mesh){
  b.wire.patch(1,1,(u,v)=>f(side*.148,.58+1.57*v,(u-.5)*len),0xffffff,[len*3.34,5.24])
  b.metal.beam(f(side*.144,2.17,-len/2),f(side*.144,2.17,len/2),.052,iron)
  b.metal.beam(f(side*.356,2.59,-len/2),f(side*.356,2.59,len/2),.026,iron)
  b.metal.beam(f(side*.24,2.37,-len/2),f(side*.24,2.37,len/2),.022,iron)
 }
}

/** End walls and the two chicane blocks have a wide plinth and a sloped
 * concrete stem. Four faces carry different hazard and sponsor markings. */
export function concrete(b:Pack,s:Solid){
 const f=local(s),w=s.size.x/2,d=s.size.z/2,h=s.size.y/2
 for(const side of [-1,1])for(const ends of [true,false]){
  const a=ends?w:d,z=ends?d:w
  const width=a*2
  const row=[[-h,0],[-.38,0],[-.31,.021],[-.056,.132],[h-.054,.163],[h,.217]]
  const pt=(u:number,j:number)=>{
   const [y,r]=row[j]
   const k=(2*u-1)*(a-r)
   return ends?f(side*k,y,side*(z-r)):f(side*(z-r),y,-side*k)
  }
  const n=Math.max(1,Math.round(width/1.98))
  for(let i=0;i<n;i++){
   b.signs.patch(1,5,(u,v)=>pt((i+u)/n,Math.round(5*v)),(i+Number(!ends))%2?'rail':'wall')
   if(ends||width>1.5){
    b.signs.patch(1,1,(u,v)=>{
     const p=pt((i+.18+.64*u)/n,3).lerp(pt((i+.18+.64*u)/n,4),v)
     if(ends)p.z+=side*.01
     else p.x+=side*.01
     return p
    },'hazard')
   }
  }
 }
 b.rubber.patch(1,1,(u,v)=>f((u-.5)*(2*w-.434),h,(v-.5)*(2*d-.434)),0xdc8e63)
 for(const k of [-1,1]){
  const x=k*(w-.35)
  b.lathe(f,x,h,0,8,[[.103,0],[.113,.035],[.083,.051]],navy)
  b.lathe(f,x,h,0,8,[[.08,.051],[.073,.141],[.06,.159],[0,.159]],lemon)
 }
}

/** Rubber pods use the matching collider footprint. Tire shoulders catch
 * the sun, while the hole and retaining bands stay visibly darker. */
export function tires(b:Pack,s:Solid){
 const f=local(s),w=s.size.x,d=s.size.z,h=s.size.y
 const nx=Math.max(2,Math.round(w/.826)),nz=Math.max(2,Math.round(d/.826)),r=w/nx*.499
 const ratio=(d/nz)/(w/nx),height=h/4
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const x=(i+.5-nx/2)*w/nx,z=(j+.5-nz/2)*d/nz
  for(let k=0;k<4;k++){
   const y=k*height-h*.5
   const c=k===2&&!(i%2)?0xb73e20:k%2?0x34353a:0x232429
   b.lathe(f,x,y,z,12,[[r*.78,0],[r*.965,.029],[r,.065],[r,height-.062],[r*.955,height-.025],[r*.779,height-.004],[r*.527,height-.004]],c,ratio)
   if(k===3)b.lathe(f,x,y,z,12,[[r*.527,height-.004],[r*.48,height-.032],[r*.48,.001],[0,0]],0x10161c,ratio)
   if(j===0||j===nz-1||i===0||i===nx-1)b.lathe(f,x,y,z,12,[[r*1.004,height*.44],[r*1.004,height*.52]],0x111418,ratio)
  }
 }
 // A rubber footing supports the lower row on sloped shoulders.
 b.rubber.patch(1,1,(u,v)=>f((u-.5)*w*.965,-h*.84,(v-.5)*d*.965),0x14151a)
 // Steel straps hold the independent stacks together.
 for(const side of [-1,1]){
  for(const t of [-.28,.28]){
   b.metal.beam(f(t*w,-h*.45,side*d*.5),f(t*w,h*.47,side*d*.5),.048,steel)
   b.metal.beam(f(t*w,h*.47,side*d*.5),f(t*w,h*.5,side*d*.452),.048,steel)
   if(side<0)b.metal.beam(f(t*w,h*.5,-d*.452),f(t*w,h*.5,d*.452),.048,steel)
  }
  b.rubber.patch(1,1,(u,v)=>f((u-.5)*w*.602,(v-.43)*.56,side*(d*.5+.028)),asphalt)
  b.signs.patch(1,1,(u,v)=>f((u-.5)*w*.568,(v-.43)*.507,side*(d*.5+.034)),'hazard')
 }
}

export function drum(b:Pack,f:Frame,x:number,z:number){
 b.lathe(f,x,0,z,12,[[.28,0],[.333,.03],[.35,.12],[.3,.87],[.284,.935],[.27,.946],[0,.946]],burn)
 for(const h of [.188,.55])b.lathe(f,x,0,z,12,[[.369-.06*h,h],[.357-.06*h,h+.166]],offwhite)
 for(const h of [.045,.854])b.lathe(f,x,0,z,12,[[.364-.06*h,h],[.359-.06*h,h+.038]],asphalt)
 b.lathe(f,x+.122,.947,z,8,[[.04,0],[.04,.019],[0,.02]],iron)
}
