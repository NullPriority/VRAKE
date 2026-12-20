import {TAU,arc,mix,type Builder,type P,type Binding} from '../builder'
import {brass,ink,ivory,marina} from '../style'
import {berry,Form,hide,sides,soft,stitch,wheat} from './pattern'
import type {PassengerRig} from '../index'

function catchRing(b:Builder,x:number,y:number,z:number,w:number,h:number){
 b.finish(.32,.68,.14)
 b.tube(0xe5bd76,[[x-w,y+h,z],[x+w,y+h,z],[x+w,y-h,z],[x-w,y-h,z],[x-w,y+h,z]],.0029,5)
 b.tube(brass,[[x,y+h,z],[x,y-.004,z-.003]],.002,4)
 b.finish()
}

/** Leather satchel and brass-edged straps. Gear uses the spine's rest space. */
function satchel(b:Builder,mechanic:boolean){
 const x=mechanic?.152:.133,w=mechanic?.062:.103,h=mechanic?.063:.099
 const y=mechanic?-.049:-.074,z=mechanic?-.107:-.122
 const color=mechanic?0x84542c:0xc3822f
 const front=z-.057
 b.finish(.51,.014,.1)
 b.oval(hide,[[y-h,w*.75,.042,z,x],[y-h+.019,w,.055,z,x],[y+h-.022,w,.053,z,x],[y+h,w*.9,.042,z,x],[y+h,w*.01,.005,z,x]],16,.514)
 b.oval(color,[[y-h+.012,w*.92,.049,z-.008,x],[y-h+.02,w,.055,z-.005,x],[y+h*.8,w,.056,z-.007,x]],16,.5)
 const flap=(u:number,v:number):P=>[x+w*(2*u-1)*(.935+.043*v),y+h*(.109+.866*v)+.015*(2*u-1)**6,front-.017+.019*(2*u-1)**4+.028*v**6]
 b.grid(mechanic?0x9b6937:0xe6a13f,12,6,flap,(u,v)=>.85+.14*v+.055*Math.sin(17*u))
 b.tube(stitch,arc(10,t=>flap(t,.058)),.0014,4)
 b.tube(0x4c291f,arc(10,t=>flap(t,0)),.0026,4)
 for(const side of sides){
  const at=x+w*side*.605
  b.grid(hide,2,7,(u,v)=>[at+(u-.5)*.029,y+h*(-.625+1.65*v),front-.023+.017*v**8+.005*(2*u-1)**2])
  catchRing(b,at,y+h*.044,front-.024,.016,.011)
  b.ball(brass,[at,y-.024,front-.024],[.004,.004,.002],6,4)
  b.tube(0x472c1a,[[x+w*side*.91,y-h+.015,front+.014],[x+w*side,y-h+.023,z],[x+w*side,y+h-.02,z]],.0035,5)
 }
 if(mechanic){
  b.finish(.33,.68,.11)
  b.tube(0xd5c3a5,[[.079,.011,-.124],[.077,-.092,-.144]],.007,6)
  b.tube(0xe4ccad,arc(9,t=>[.077+.017*Math.sin(TAU*t*.81+.65),-.097+.017*Math.cos(TAU*t*.81+.65),-.146]),.0062,5)
  b.tube(hide,[[.077,.009,-.127],[.076,-.022,-.133]],.013,6)
  for(let j=0;j<2;j++){
   const px=.148+j*.028,py=.077-j*.026
   b.tube(0xb6bab8,[[px,0,-.106],[px,py,-.106]],.005,6)
   b.ball(j?0xe16928:0x4b3425,[px,py,-.106],[.011,.027,.011],8,4)
  }
 }
}
function mailbag(b:Builder){
 const f=new Form(b,1)
 const strap=(u:number,v:number):P=>{
  const y=mix(.017,.433,v),a=mix(.702,-.869,v)
  const p=f.at(a+(2*u-1)*.087,y,.022)
  p[2]-=.061*(1-soft(v/.256))
  return p
 }
 b.finish(.492,.038,.048)
 b.grid(hide,3,25,strap,(_,v)=>.8+.2*Math.sin(v*Math.PI))
 for(const u of [.059,.941])b.tube(0xc58552,arc(23,v=>strap(u,v)),.00125,4)
 const back=(u:number,v:number)=>f.at(Math.PI-.89+v*1.74+(u-.5)*.16,mix(.024,.43,v),.011)
 b.grid(hide,3,14,back)
 b.grid(hide,3,9,(u,v)=>{
  const a=strap(u,1),c=back(1-u,1)
  return [mix(a[0],c[0],v),mix(a[1],c[1],v)+.008*Math.sin(Math.PI*v),mix(a[2],c[2],v)]
 })
 b.grid(hide,3,10,(u,v)=>f.at(mix(Math.PI-.89,.727,v)+(u-.5)*.21,.024,.018))
 for(const q of [.192,.607,.805]){
  const pt=(u:number,v:number):P=>{
   const p=strap(u,v)
   return [p[0],p[1],p[2]-.007]
  }
  b.finish(.33,.63,.1)
  b.tube(0xe8b869,[pt(-.093,q),pt(1.12,q),pt(1.12,q+.05),pt(-.093,q+.05),pt(-.093,q)],.0038,6)
 }
 satchel(b,false)
}

function camera(b:Builder){
 const f=new Form(b,3)
 for(const s of sides){
  const strap=(t:number):P=>{
   const p=f.at(s*mix(.626,.361,t),mix(.44,.151,t),.016)
   p[2]-=.039*soft((t-.708)/.292)
   return p
  }
  b.tube(0x211b21,arc(14,strap),.0087,6)
  b.tube(0xc48b45,arc(14,t=>{const [x,y,z]=strap(t);return [x+s*.002,y,z-.007]}),.0012,4)
  const q=strap(.8)
  catchRing(b,q[0],q[1],q[2]-.006,.009,.012)
 }
 b.finish(.469,.13,.1)
 b.oval(0x252126,[[.096,.063,.035,-.169],[.102,.086,.045,-.169],[.178,.086,.045,-.169],[.184,.078,.043,-.169],[.184,.002,.002,-.169]],14,.372)
 b.oval(ink,[[.171,.038,.035,-.17],[.202,.031,.026,-.17],[.209,.018,.022,-.17]],10,.556)
 b.oval(0x35343c,[[.12,.018,.017,-.207,.063],[.162,.019,.021,-.207,.063],[.186,.014,.016,-.207,.063]],8,.54)
 b.finish(.38,.61,.22)
 for(const x of [-.058,.059])b.ball(0x84735d,[x,.185,-.17],[.015,.009,.015],8,5)
 for(const [i,c] of [0x23252e,0x70655a,0x121018,0x63534d,0x16141b].entries()){
  const z=-.205-.011*i
  b.tube(c,[[0,.144,z],[0,.144,z-.012]],i===2?.051:.048,18)
 }
 b.finish(.128,.341,.93)
 b.ball(0x115478,[0,.144,-.263],[.041,.012,.013],8,5)
 b.patch(0x0f3145,arc(16,t=>[.048*Math.cos(t*TAU),.144+.048*Math.sin(t*TAU),-.263]))
 b.ball(0x1a5772,[0,.144,-.266],[.035,.035,.007],12,6)
 b.ball(0xa3ddf1,[.014,.159,-.273],[.011,.006,.002],7,4,.7)
 b.patch(ivory,[[-.019,.195,-.197],[.013,.195,-.197],[.011,.188,-.198],[-.018,.188,-.198]])
}
export function apron(b:Builder,rig:PassengerRig){
 const hip=rig.hips.userData.joint
 /** Two overlapping panels share a split at the knees, allowing independent thigh motion. */
 for(const s of sides){
  const thigh=(s>0?rig.right:rig.left).thigh.userData.joint
  const point=(u:number,v:number,lift=0):P=>{
   const taper=soft((v-.666)/.334)
   const width=.243-.018*v-.045*taper*taper
   const deep=.137+.034*soft(v/.47)-.029*taper*taper
   const a=mix(-.044,2.07,u)
   const crease=.009*Math.sin(a*11+v*1.07)*(1-.68*v)
   const pow=(q:number)=>Math.sign(q)*Math.abs(q)**.81
   return [s*pow(Math.sin(a))*(width+crease+lift),mix(-.243+.021*u+.011*Math.cos(11*u),.148,v),
    -pow(Math.cos(a))*(deep+crease+lift)+(s===1?.003:0)]
  }
  const move=(u:number,v:number):Binding=>[thigh,hip,soft((v-.41)/.376)]
  b.grid(berry,21,13,(u,v)=>point(u,v),(u,v)=>.77+.17*Math.sin(21*u+v*1.3)+.18*v,move)
  for(const v0 of [.028,.61])b.grid(v0>.5?0x781a25:0xeb965d,21,1,(u,v)=>point(u,v0+v*.006,.003),undefined,(u,v)=>move(u,v0))
  const attach=(u:number,v:number)=>point(.114+.305*u,.37+.32*v,.006+.011*Math.sin(u*Math.PI)*v)
  b.grid(0xab282b,7,5,attach,(u,v)=>.798+.17*v,(u,v)=>move(u,.37+.32*v))
  for(const p of [0,1])b.grid(0xbd764e,1,6,(u,v)=>point(.114+.305*p+.004*u,.37+.32*v,.011),undefined,(u,v)=>move(u,.37+.32*v))
 }
}

function towel(b:Builder){
 const cloth=(u:number,v:number,lift=0):P=>[
  .084+(u-.5)*mix(.119,.044,v)-.019*(1-v),
  -.252+.025*Math.cos(u*5)*(1-v)+v*.279,
  -.219+.013*Math.sin(u*15+v*.8)*(.66+.34*v)+.067*v**7-lift
 ]
 b.grid(ivory,14,9,(u,v)=>cloth(u,v),(u,v)=>.85+.21*Math.sin(u*15))
 for(const k of [.13,.208])b.grid(berry,14,1,(u,v)=>cloth(u,k+v*.038,.003))
 b.ball(0xbc3424,[-.116,.062,-.131],[.036,.027,.03],9,6)
 for(const s of sides){
  b.grid(berry,4,9,(u,v)=>[-.113+s*.036*v+(u-.5)*.04,.056-.18*v+.026*u,-.145-.014*Math.sin(5*u+v)-.032*soft(v*3)],(u,v)=>.75+.22*Math.sin(4*u+v))
  b.tube(stitch,arc(8,t=>[-.105+s*.036*t,.063-.18*t,-.159+.009*t-.032*soft(t*3)]),.001,4)
 }
}
export function bag(b:Builder,i:number){
 if(i===0)satchel(b,true)
 if(i===1)mailbag(b)
 if(i===2)towel(b)
 if(i===3)camera(b)
 b.finish()
}
