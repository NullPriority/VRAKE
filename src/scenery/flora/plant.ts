import type {V} from '../../contracts'
import {mix,v} from '../../world/streets'
import {shift,type Ribbon} from '../../art/world/ribbon'

export type Seed=()=>number
const TAU=Math.PI*2
function uv(tile:number,u:number,w:number):[number,number]{
 return [(tile%4+.016+.968*u)*.25,1-(Math.floor(tile/4)+.984-.968*w)*.25]
}
function bark(b:Ribbon,start:V,end:V,r0:number,r1:number,n=5){
 const x=end.x-start.x,y=end.y-start.y,z=end.z-start.z
 const size=Math.hypot(x,y,z),rise=Math.hypot(x,z)
 const cos=rise>1e-5?x/rise:1,sin=rise>1e-5?z/rise:0
 b.grid(n,1,(u,w)=>{
  const radius=w?r1:r0
  const a=Math.sin(u*TAU)*radius,c=Math.cos(u*TAU)*radius
  const p=shift(w?end:start,-a*sin-c*cos*y/size,c*rise/size,a*cos-c*sin*y/size)
  return [p,...uv(15,u,w),w?0xfee9c2:0x927065]
 })
}

/** Local upright blades and inclined boughs have different slopes on the
 * cross planes. No normal or position faces the active camera. */
function crown(b:Ribbon,p:V,r:Seed,d:number,h:number,tile:number,planes:number,tint:number,shade:number,spine=false){
 const theta=r()*Math.PI
 for(let i=0;i<planes;i++){
  const a=theta+Math.PI*i/planes
  const width=d*(.93+r()*.12),height=h*(.96+r()*.13)
  const spill=(i%2?1:-1)*height*(tile<2?.46:tile<8?.14:.023)
  const drift=h*.081
  const cx=Math.cos(a),sz=Math.sin(a)
  // One face bends at the central rib on broad sprays.
  b.grid(tile<8?2:1,1,(u,w)=>{
   const span=width*(u-.5)
   const inset=(.5-Math.abs(u-.5))*width*.4
   const depth=spine?-width*.18*Math.abs(u-.5):spill*(w-.5)+inset
   const q=shift(p,span*cx+depth*sz+(spine?.02*h:drift)*w,w*(spine?h:height),span*sz-depth*cx)
   return [q,...uv(tile,u,w),w?tint:shade]
  })
 }
}

/** Sprays cross the trunk at several oblique angles. */
export function spruce(b:Ribbon,base:V,r:Seed,h:number){
 const p=shift(base,0,-.31,0)
 bark(b,p,shift(p,0,h*.88,0),.031*h,.009*h,6)
 crown(b,p,r,h*.56,h,2,3,0xffffff,0xa5bfce,true)
 crown(b,shift(p,h*.014,h*.32,0),r,h*.365,h*.69,3,2,0xfffdfa,0xb6ccda,true)
}

export function cypress(b:Ribbon,base:V,r:Seed,h:number){
 const p=shift(base,0,-.21,0)
 const spread=h*(.204+r()*.081),lean=h*(.017+r()*.045)
 const mid=shift(p,lean*.44,h*.54,-.015*h)
 bark(b,p,mid,.028*h,.011*h,6)
 crown(b,shift(p,0,.049*h,0),r,spread,h*.81,2,3,0xa2b379,0x797c89)
 crown(b,shift(p,lean*.38,.42*h,0),r,spread*.71,h*.62,3,3,0xe6edae,0x94adb0)
}

/** Maritime pines fork toward the same inland wind. A curved trunk feeds
 * asymmetrical, individually pitched sprays instead of a single cone. */
export function pine(b:Ribbon,base:V,r:Seed,h:number){
 const p=shift(base,0,-.29,0)
 const lean=h*(.082+r()*.125)
 const knee=shift(p,-lean*.11,h*.203,0)
 const fork=shift(p,lean*.47,h*.476,-.04*h)
 const top=shift(p,lean,h*.751,-.096*h)
 bark(b,p,knee,.041*h,.033*h,7)
 bark(b,knee,fork,.035*h,.024*h,6)
 bark(b,fork,top,.025*h,.012*h,6)
 const a0=r()*TAU
 for(let i=0;i<5;i++){
  const a=a0+i*2.39996,d=(.145+r()*.115)*h
  const q=shift(top,Math.sin(a)*d-lean*.263,h*(r()*.165-.068),Math.cos(a)*d)
  const joint=mix(fork,q,.62)
  joint.y-=.063*h
  const stem=mix(fork,top,.29*(i%2))
  bark(b,stem,joint,.016*h,.009*h,4)
  bark(b,joint,q,.0098*h,.005*h,4)
  const span=h*(.374+r()*.079)
  crown(b,shift(q,-.025*h,-.092*h,0),r,span,.309*h,0,3,0xd6dbab,0x738b9c)
 }
 crown(b,shift(top,0,.018*h,-.03*h),r,h*.573,.34*h,1,3,0xf6f0c9,0x76967f)
}
export function undergrowth(b:Ribbon,p:V,r:Seed,size:number,flowers=false){
 const tile=flowers?(r()>.45?6:7):(r()>.51?4:5)
 crown(b,shift(p,0,-size*.205,0),r,size*1.64,size*1.24,tile,3,0xe7efcf,0x6e8775)
}
export function bunch(b:Ribbon,p:V,r:Seed,size:number,tile:number){
 crown(b,shift(p,0,-.082,0),r,size*1.19,size,tile,2,0xf3e4c7,0x889387)
}
export function outward(base:V,angle:number,d:number,h=0){
 return v(base.x+d*Math.sin(angle),base.y+h,base.z+d*Math.cos(angle))
}
