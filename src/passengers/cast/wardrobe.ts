import {tailor} from './tailoring'
import {Builder,type P,type Binding,type Row,TAU} from '../model/builder'
import type {Identity} from './identity'
import type {PassengerRig} from '../model'
const paper=0xffeaca
export function wardrobe(b:Builder,d:Identity,r:PassengerRig){
 const {id,skin,ink,coat,trim,shoulder:s,femme}=d
 const suit=[8,10,11].includes(id),sport=[0,1,4,6,7].includes(id),apron=[2,5,9].includes(id)
 const body=id===11||id===5||id===2?paper:id===9?0x17584e:coat
 const bind=(n:typeof r.root)=>b.joint(n.userData.joint,n.getWorldPosition(n.position.clone()).toArray())
 bind(r.spine)
 b.finish(.56)
 // The collar supports the trapezius; taper into the occiput behind
 // the jaw. Blend the upper rings toward the skull as it turns.
 const neck=femme?.039:.048
 const shaft:Row[]=[
  [.365,.092,.066],[.425,.072,.063],[.46,neck*1.49,.058,.008],
  [.469,neck*1.14,.049,.009],[.481,neck*.99,.046,.006],
  [.496,neck*1.01,.047,.004],[.51,neck*1.06,.051,.002],[.53,neck,.051]
 ]
 const rings:Binding[]=[1,1,[1,2,.55],2,[2,3,.44],[2,3,.85],[2,3,.98],3]
 const shapeAt=(u:number,t:number)=>{
  const [y,w,h,z=0]=shaft[Math.round(t*7)]
  const angle=u*TAU,front=Math.cos(angle)
  const ridge=Math.exp(-((Math.abs(Math.sin(angle))-(.21+.68*t))**2)/.032)*Math.max(0,front)
  return [Math.sin(angle)*(w+.004*ridge),y,z-h*front-.005*ridge] as P
 }
 b.grid(skin,36,7,shapeAt,(u,t)=>{
  const light=.73+.16*Math.cos(u*TAU)+.12*Math.sin(7*u*TAU)*Math.cos(u*TAU)
  return light*(1-.42*Math.max(0,t-.53)*2)
 },(_,t)=>rings[Math.round(7*t)],true)
 b.finish()
 tailor(b,id,coat,trim,ink,s*1000,femme,skin)
 bind(r.hips)
 b.oval(ink,[[-.101,.099,.088],[-.066,.165,.123],[.024,.167,.117],[.041,.15,.107]],20)
 const hands=[]
 for(const k of [-1,1] as const){
  const leg=k<0?r.left:r.right
  const a=leg.thigh.userData.joint,j=leg.shin.userData.joint,c=leg.arm.userData.joint,e=leg.forearm.userData.joint
  bind(leg.thigh)
  b.oval(ink,[[-.435,.069,.072],[-.4,.069,.082],[-.374,.071,.077],[-.312,.069,.082],[-.144,.095,.108],[-.062,.099,.111],[.014,.086,.095]],16,.94,[[a,j,.76],[a,j,.4],[a,j,.1],a,a,a,a])
  bind(leg.shin)
  b.oval(ink,[[-.407,.049,.055],[-.336,.053,.056],[-.3,.063,.058],[-.273,.056,.061],[-.158,.075,.084,.01],[-.089,.072,.079],[0,.069,.072]],14,.91,[j,j,j,j,j,j,[j,a,.35]])
  if(sport)b.oval(trim,[[-.321,.058,.062],[-.303,.064,.064]],14)
  bind(leg.foot)
  b.oval(suit?0x251626:coat,[[-.048,.062,.132,-.064],[-.026,.061,.127,-.062],[.003,.06,.114,-.05],[.024,.058,.077,-.015],[.054,.052,.057]],14,.72)
  b.oval(suit?0x43232a:paper,[[-.053,.062,.132,-.064],[-.032,.064,.134,-.064]],14,.71)
  bind(leg.arm)
  // A close-fitting gusset bridges the armhole. Deltoid cloth follows the
  // upper arm, returning to the shoulder seam across its top three rings.
  const w=s*(femme?.314:.329),short=apron||id===6
  const sleeve:Row[]=[[-.321,.052,.055],[-.288,w*.87,w*.92],[-.276,w*.8,w*.91],[-.26,w*.92,w*.99],[-.243,w*.88,w*.98],[-.212,w*.94,w],[-.177,w*.96,w],[-.12,w*.98,w*1.07],[-.092,w*1.05,w*1.12],[-.078,w,w*1.09],[-.05,w*1.05,w*1.15],[-.018,w*1.1,w*1.19],[.004,w*1.06,w*1.1],[.014,w*.87,w*.96,0,-k*.011],[.024,w*.63,w*.79,0,-k*.023],[.029,w*.32,w*.49,0,-k*.033],[.031,.004,.003,0,-k*.037]]
  const armBind:Binding[]=[[c,e,.66],[c,e,.33],[c,e,.22],c,c,c,c,c,c,c,c,c,[c,1,.1],[c,1,.24],[c,1,.43],[c,1,.66],[c,1,.78]]
  const sleeveAt=(a:number,j:number,out=0):P=>{
   const [y,w,d,z=0,x=0]=sleeve[j],fold=.0024*Math.sin(5*a+j)*Math.sin(1.5*j)
   return [x+(w+out+fold)*Math.sin(a),y+(j<11?.004*Math.sin(a*2+j*.6):-k*.19*w*Math.sin(a)),z-(d+out+fold)*Math.cos(a)]
  }
  b.grid(body,20,16,(u,v)=>sleeveAt(TAU*u,Math.round(v*16)),(u,v)=>.74+.18*v+.12*Math.sin(TAU*u*5+22*v),(_,t)=>armBind[Math.round(t*16)],true)
  if(sport||apron){
   b.grid(id===4?paper:trim,20,2,(u,v)=>sleeveAt(TAU*u,4+Math.round(2*v),.002),(_,v)=>.8+.16*v,undefined,true)
   b.tube(ink,Array.from({length:21},(_,j)=>sleeveAt(j*TAU/20,4,.002)),.002,5)
   b.tube(paper,Array.from({length:21},(_,j)=>sleeveAt(j*TAU/20,6,.002)),.002,5)
  }
  b.tube(ink,Array.from({length:10},(_,j)=>sleeveAt(.85*k,j+3,.0015)),.0017,5)
  if(short)b.oval(body,[[-.309,.057,.06],[-.303,.062,.065],[-.296,.061,.064],[-.282,.065,.066],[-.275,.059,.063]],20,1,[[c,e,.51],[c,e,.45],[c,e,.42],[c,e,.32],[c,e,.2]])
  bind(leg.forearm)
  b.oval(short?skin:body,[[-.265,.031,.038],[-.206,.039,.044],[-.141,.053,.055],[-.071,.062,.064],[-.016,.057,.057],[.021,.048,.05]],14,1,[e,e,e,e,[e,c,.28],[e,c,.76]])
  b.oval(ink,[[-.248,.038,.041],[-.243,.042,.045],[-.218,.045,.048],[-.209,.044,.048]],18)
  if(!short)for(let n=0;n<4;n++)b.oval(n%2?trim:body,[[-.244+n*.009,.043+n*.001,.046+n*.001],[-.241+n*.009,.043+n*.001,.046+n*.001]],16)
  bind(leg.hand)
  b.ball(skin,[0,-.045,0],[.027,.061,.041],12,8)
  b.tube(skin,[[-.008*k,-.016,-.024],[-.025*k,-.048,-.046],[-.036*k,-.068,-.041]],[.018,.015,.009],8)
  const start=b.pos.length
  for(let n=0;n<4;n++){
   const z=(n-1.5)*.019,len=[.063,.074,.067,.051][n]
   b.tube(skin,[[0,-.071,z],[-k*.003,-.095,z],[-k*.011,-.078-len*.72,z],[-k*.021,-.078-len,z]],[.012,.01,.009,.007],7)
  }
  hands.push({start,end:b.pos.length,k})
 }
 return hands
}
