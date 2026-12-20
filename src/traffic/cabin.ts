import {lerp,rect,samples,scale,tau,type P} from '../art/vehicles/forge'
import {Coach,ivory,sides,type Face,type Coat} from './coachwork'

/** Frame and pane share a curved patch. A separate, single-pass glazed batch
 * leaves the seat, steering wheel and driver visible through every opening. */
export function cabin(b:Coach){
 const {deck,start,end,frontTop,rearTop,roofInset,color}=b.recipe
 const base=b.w-.143,top=b.w-roofInset-.062
 const roof=b.y-.055
 const x=(v:number)=>lerp(base,top,v)+.012*Math.sin(v*Math.PI)
 const z=(u:number,v:number)=>lerp(lerp(start,frontTop,v),lerp(end,rearTop,v),u)
 const y=(v:number)=>lerp(deck-.009,roof,v)
 const trim=b.pickup||b.wagon?color:b.coupe?'graphite':ivory
 const window=(at:Face,a:number,c:number,left:Coat,right:Coat,across:number)=>{
  const frame=(finish:Coat,lo:number,hi:number,u0:number,u1:number,d:number)=>{
   b.skin(finish,across===6?4:1,2,(u,v)=>at(lerp(u0,u1,u),lerp(lo,hi,v),d))
  }
  const jamb=Math.min((c-a)*.081,.032)
  frame(left,0,1,a,a+jamb,.004)
  frame(right,0,1,c-jamb,c,.004)
  frame(trim,0,.058,a,c,.005)
  frame(trim,.915,1,a,c,.005)
  const l=a+jamb,r=c-jamb
  const ring=(d:number,inset:number)=>rect((l+r)*.5,.486,r-l-inset*.45,.864-inset,.046).map(([u,v])=>at(u,v,d))
  b.band('graphite',ring(.003,-.015),ring(.013,.045))
  b.skin('graphite',across,1,(u,v)=>at(lerp(l,r,u),.88+.046*v,.008))
  b.skin('aluminum',across,1,(u,v)=>at(lerp(a,c,u),.038+.021*v,.012))
  b.panes.grid('glass',across,4,(u,v)=>at(lerp(l,r,u),.05+.869*v,-.001))
 }
 const cuts=b.bus?[0,.207,.391,.58,.782,1]:b.pickup?[0,1]:b.wagon?[0,.365,.664,1]:b.coupe?[0,.632,1]:[0,.548,1]
 for(const s of sides){
  const side:Face=(u,v,d)=>[s*(x(v)+d),y(v),z(u,v)]
  for(let i=1;i<cuts.length;i++){
   const a=cuts[i-1],c=cuts[i]
   window(side,a,c,i===1?trim:'graphite',i===cuts.length-1?trim:'graphite',2)
   if(b.bus)b.skin('graphite',1,1,(u,v)=>side(lerp(a,c,u),.714+.02*v,.014))
  }
  const body=b.flank(s)
  const doors=b.wagon||b.bus?2:1
  for(let i=0;i<=doors;i++){
   if(b.bus&&i===0)continue
   const seam=z(cuts[i],0),joint=b.bus?seam:Math.max(-b.recipe.axle+.452,Math.min(b.recipe.axle-.458,seam))
   b.skin('graphite',1,7,(u,v)=>body(lerp(joint,seam,v*v)+.011*u,lerp(.294,b.shoulder,v),.011))
   if(!i||b.bus&&i===1)continue
   const handleX=Math.min(seam-.129,b.recipe.axle-.39)
   b.round('graphite',body,handleX,b.shoulder-.119,.185,.055,.019)
   b.round('aluminum',body,handleX,b.shoulder-.114,.146,.022,.031)
  }
  const pos=z(.059,.197)
  b.tube('graphite',[[s*(base-.014),deck+.034,pos],[s*(b.w-.061),deck+.142,pos]],.025,5)
  const mirror:Face=(u,v,d)=>[u,v,pos+d]
  const h=b.bus?.208:.117
  b.round(color,mirror,s*(b.w-.102),deck+.15,.192,h,.035,.053,.095)
  b.cap(color,rect(s*(b.w-.102),deck+.15,.192,h,.053).map(([u,v])=>mirror(u,v,-.06)))
  b.round('steel',mirror,s*(b.w-.102),deck+.15,.155,h-.031,.04,.039,.014)
  const glass:Face=(u,v,d)=>[(2*u-1)*x(v),y(v),z(s<0?0:1,v)+s*(d+.024*(1-(u*2-1)**2))]
  window(glass,0,1,trim,trim,6)
  if(s<0)for(const i of [0,.45])b.tube('rubber',[glass(.083+i,.104,.019),glass(.469+i,.144,.019)],.011,4)
  else if(!b.pickup&&!b.coupe)b.tube('rubber',[glass(.381,.101,.019),glass(.844,.219,.019)],.013,4)
 }
 const a=frontTop-.033,c=rearTop+.033
 const rings=samples(4,v=>{
  const t=v*Math.PI*.5,k=1-Math.cos(t)
  return rect(0,(a+c)/2,2*top+.058-.162*k,c-a+.035-.159*k,.116).map(([u,w]):P=>[u,roof-.025+.071*Math.sin(t),w])
 })
 b.skin(trim,16,4,(u,v)=>rings[Math.round(v*4)][Math.round(u*16)%16])
 b.cap(trim,rings[4])
 b.cap('seat',rings[0])
 if(b.bus){
  b.slab(ivory,[0,roof+.101,.854],[1.082,.108,1.262])
  for(let i=0;i<8;i++)b.slab('graphite',[0,roof+.16,.44+i*.119],[.764,.017,.057])
 }
 interior(b)
}

/** Upper cabin only. Driver sits to the left of the steering axis. Trim the
 * seat base below the parcel shelf since no camera sees through the belt. */
function interior(b:Coach){
 const {deck,start,end,frontTop,color}=b.recipe
 const x=b.bus?-.477:-.362
 const eye=b.y-(b.bus?.469:b.coupe?.248:.286)
 const z=b.bus?-1.698:b.pickup?-.085:frontTop+.372
 const skin=b.wagon||b.hatch?0x9e573b:0xe99d68
 const cap=b.hatch?0xf25827:b.coupe?0xdb1e32:b.bus?0x1e4056:ivory
 const head=(c:Coat,dx:number,dy:number,dz:number,w:number,h:number,l:number,segments=10)=>{
  b.skin(c,segments,5,(u,v)=>{
   const r=Math.sin(Math.PI*v)
   return [x+dx+w*r*Math.cos(tau*u),eye+dy-h*Math.cos(Math.PI*v),z+dz+l*r*Math.sin(tau*u)]
  })
 }
 b.slab('tread',[0,deck+.022,(start+end)*.5],[b.w*2-.321,.048,end-start-.045])
 for(const side of sides)b.slab('seat',[side*(b.w-.225),deck+.049,(start+end)*.5],[.07,.077,end-start-.371])
 b.slab('rubber',[0,deck+.069,start+.283],[b.w*2-.437,.052,.345])
 const seat=(s:number,d:number,back:number)=>{
  if(b.bus&&d>-.8){
   b.slab(0x204857,[s,(deck+back)*.5,d],[.443,back-deck,.086])
   b.slab(0xb57a44,[s,back-.026,d],[.452,.052,.09])
   b.slab('graphite',[s,back+.038,d],[.244,.108,.096])
   b.slab('seat',[s,deck+.141,d-.051],[.415,.2,.091])
   return
  }
  const outer=(u:number)=>rect(s,(deck+back)*.5,.437,back-deck,.084).map(([p,q]):P=>[p,q,d+u+.12*(q-deck)])
  b.band('graphite',outer(-.052),outer(.055))
  b.cap('seat',outer(-.052));b.cap('seat',outer(.055))
  b.slab('trim',[s,back+.052,d+.04],[.238,.142,.097])
 }
 for(const s of sides)seat(s*Math.abs(x),z+.166,eye-.126)
 if(b.bus){
  for(const side of sides){
   for(const row of [-.629,.281,1.24,1.992])seat(.54*side,row,eye-.255)
   b.tube('aluminum',[[.385*side,deck,-1.212],[.385*side,b.y-.196,-1.212],[.385*side,b.y-.196,1.967],[.385*side,deck,1.967]],.018,5)
  }
 }else if(b.hatch||b.wagon)b.slab('seat',[0,deck+.111,z+.818],[1.054,.188,.146])
 const shirt=b.bus?0x31b6b3:b.pickup?0xff7a16:b.wagon?ivory:color
 head(shirt,0,-.346,.019,.236,.214,.147)
 if(b.bus)b.slab(shirt,[x,deck+.147,z],[.335,.296,.186])
 head(skin,0,-.158,.008,.073,.09,.07,6)
 head(skin,0,-.018,0,.119,.145,.13)
 head(0x292029,0,.026,.061,.127,.133,.095)
 head(cap,0,.097,-.001,.139,.084,.152)
 head(cap,0,.069,-.137,.133,.017,.103,8)
 head(skin,0,-.034,-.125,.024,.032,.034,5)
 b.slab('seat',[x,eye-.069,z-.118],[.067,.012,.014])
 b.slab('lens',[x,eye,z-.114],[.182,.047,.037])
 const hub=deck+(b.bus?.245:b.coupe?.098:.147)
 const wheel=samples(12,u=>[x+.157*Math.cos(u*tau),hub+.131*Math.sin(u*tau),z-.375-.068*Math.sin(u*tau)] as P)
 b.tube('rubber',wheel,.017,5)
 b.tube('graphite',[[x,hub,z-.363],[x,deck+.048,start+.231]],.043,6)
 for(const s of sides){
  head('graphite',.064*s,.002,-.11,.052,.035,.028,6)
  head(skin,.116*s,-.045,.012,.027,.044,.029,5)
  const hand:P=[x+s*.147,hub+.045,z-.401]
  const elbow:P=[x+s*.194,hub-.056,z-.184]
  b.coat(shirt,f=>b.tube(f,[[x+s*.136,eye-.259,z-.007],elbow],.076,7))
  head(shirt,s*.138,-.271,-.016,.083,.088,.079,6)
  b.tube('soft',[elbow,hand],.053,6)
  head(skin,s*.147,hand[1]-eye,-.401,.052,.057,.058,6)
 }
}
