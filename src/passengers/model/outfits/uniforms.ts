import {TAU,arc,mix,type P} from '../builder'
import {palette,ink,ivory,brass,marina} from '../style'
import {Form,soft,sides,hide,stitch,wheat,berry} from './pattern'

function garageMark(f:Form){
 // Crossed open-ended spanners on Nori's race-shop patch. The passenger
 // turns their back to the camera while pulling the door open.
 const at=(x:number,y:number,d=.012):P=>f.at(Math.PI+x/.149,.233+y,d)
 const circle=(color:number,r:number,d:number)=>f.b.grid(color,36,6,(u,v)=>
  at(v*r*Math.cos(TAU*u),v*r*Math.sin(TAU*u),d),(_,v)=>1-.17*v,undefined,true)
 circle(0x933d19,.079,.006)
 circle(0xffb340,.075,.008)
 circle(0x123744,.07,.01)
 const ring=(x:number,y:number,r:number,span:number,s:number)=>f.b.tube(ivory,arc(15,t=>{
  const angle=TAU*(.25+s*.123+span*(t-.5))
  return at(x+r*Math.cos(angle),y+r*Math.sin(angle),.017)
 }),.0054,5)
 for(const s of sides){
  const pt=(t:number)=>at(s*t*.032,-t*.035,s===1?.021:.016)
  f.b.tube(ivory,arc(12,t=>pt(1.52*t-.767)),.0064,7)
  ring(s*.032,-.035,.009,1,s)
  ring(-s*.032,.035,.013,.71,s)
 }
 for(const sign of sides)f.b.tube(wheat,arc(7,t=>at(sign*(.079+.026*t),.029-.014*t,.01)),.004,6)
}

function breast(f:Form,s:number){
 const mechanic=f.who===0
 const cloth=mechanic?0xd94a16:0x155877
 const border=mechanic?0x9b421a:0x16475c
 const thread=mechanic?0xed9234:0x739e96
 const a=(u:number)=>s*mix(.222,.839,u)
 const base=(u:number)=>(mechanic?.226:.217)+.018*soft((Math.abs(u-.5)-.308)/.192)
 const top=mechanic?.333:.318
 f.fabric(border,6,6,(u,v)=>[a(u),mix(base(u)-.002,top,v),.005])
 f.fabric(cloth,6,6,(u,v)=>[a(.025+u*.95),mix(base(u),top,v),.006+.006*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)])
 for(const k of [.068,.931])f.seam(thread,t=>[a(k),mix(base(k),top,t),.009],.001,7)
 f.seam(thread,t=>[a(t),base(t)+.005,.009],.001,7)
 if(mechanic){
  f.edge(ink,a(0),a(1),top-.028,top-.009,.011)
  f.edge(0xd3b59a,a(.045),a(.95),top-.021,top-.016,.013)
  f.stud(brass,a(.173),top-.02,.007,.012)
  f.seam(brass,t=>[a(.173+.043*t),top-.02-t*.021,.019],.0029,3)
 }else{
  f.fabric(0x1b7181,6,3,(u,v)=>[a(u),top-.033-.014*(1-2*Math.abs(u-.5))+.039*v,.017])
  f.seam(thread,t=>[a(t),top-.03-.014*(1-2*Math.abs(t-.5)),.019],.0014,6)
  f.stud(brass,a(.48),top-.031,.007,.018)
  f.seam(border,t=>[a(.515),mix(base(.5)+.01,top-.055,t),.014],.0011,4)
 }
}
function petal(f:Form,angle:number,y:number,r:number,c:number){
 for(let j=0;j<5;j++){
  const a=TAU*j/5+.152
  f.fabric(c,3,3,(u,v)=>{
   const spread=.37*Math.sin(Math.PI*v)**.6*(2*u-1)
   return [angle+(Math.cos(a)*v+Math.sin(a)*spread)*r/.162,
    y+r*(Math.sin(a)*v-Math.cos(a)*spread),.008+.002*Math.sin(u*Math.PI)]
  })
  const x=angle+Math.cos(a)*r*.37/.162
  f.seam(marina,t=>[mix(angle,x,t),y+Math.sin(a)*r*.44*t,.011],.0009,2)
 }
 f.b.ball(wheat,f.at(angle,y,.012),[.005,.005,.003],6,3)
}

function shirt(f:Form,open:number,c:number){
 f.fabric(c,9,13,(u,v)=>[(u*2-1)*(.027+v*.41),mix(open,.445,v),.006])
 const high=mix(open,.445,.723)
 f.fabric(palette[f.who].skin,8,5,(u,v)=>[(u*2-1)*(.31+.035*v),mix(high+.014*(u-.5)**2,.46,v),.008])
 f.seam(c,t=>[(t*2-1)*.315,high+.014*(t-.5)**2,.009],.0035,9)
}
function fly(f:Form,s:number,opening:number){
 const dark=f.who===0?0x743922:0x0b4559
 const color=f.who===0?0xb54114:0x237886
 // Lapels roll away from the open neck, leaving a dark underfold visible.
 f.fabric(dark,5,4,(u,v)=>[s*mix(.251+.176*v,.521+.296*v,u),mix(opening+.026+.046*u,.444,v),.011])
 f.fabric(color,6,5,(u,v)=>[
   s*mix(.312+.103*v,.672+.127*v,u),
   mix(.401-.038*u,.448-.003*u,v),.015+.015*Math.sin(v*Math.PI)*u
 ])
 f.seam(f.who===0?0xe8a657:0x94a9ab,t=>[s*mix(.312,.672,t),.404-.038*t,.018],.001,6)
}
export function mechanic(f:Form){
 const {b}=f
 const panel=0x163f49
 shirt(f,.221,0xece4cf)
 garageMark(f)
 for(const s of sides){
  f.fabric(panel,12,25,(u,v)=>[s*mix(.965+.081*Math.sin(v*5),2.184,u),mix(-.004,.256,v),.007])
  f.seam(0xff9431,t=>[s*(.965+.081*Math.sin(t*5)),mix(.008,.256,t),.007],.0023,16)
  breast(f,s)
  fly(f,s,.312)
  const opening=(t:number)=>.023+soft((t-.53)/.47)*.372
  f.seam(ink,t=>[s*opening(t),mix(.017,.427,t),.013],.0052,20)
  b.finish(.32,.48,.11)
  f.seam(0xf0c495,t=>[s*(opening(t)+.006),mix(.017,.427,t),.016],.0025,20)
  b.finish()
 }
 // Rear pit-crew yoke, edged in high-visibility thread.
 f.fabric(panel,16,7,(u,v)=>[mix(2.206,TAU-2.206,u),.31+.052*Math.abs(u-.5)+.098*v,.007])
 for(const s of sides){
  f.fabric(wheat,5,1,(u,v)=>[Math.PI+s*(.054+.657*u),.334+.021*u+v*.012,.012])
  f.fabric(stitch,5,1,(u,v)=>[Math.PI+s*(.054+.453*u),.357+.019*u+v*.007,.012])
 }
 f.stud(brass,0,.238,.007,.017)
 f.seam(brass,t=>[.046*t,.233-.019*t,.02],.0035,3)
 f.collar(0x482826,0xf59342,.46,.017)
}
export function courier(f:Form){
 const {b}=f
 const sea=0x0e5061
 shirt(f,.323,palette[1].skin)
 f.fabric(0x267883,4,10,(u,v)=>[(u-.5)*.148,mix(-.041,.372,v),.006])
 f.seam(0xc4c29a,t=>[.068,mix(-.041,.375,t),.008],.0011,14)
 for(const y of [.049,.126,.199,.275,.349])f.stud(0xb5773f,0,y,.0065,.012)
 // Reflective band and shoulder webbing, shaped over the shirt.
 for(const [y0,y1,c] of [[.114,.166,0xdde959],[.121,.158,0xaeb8b9]]){
  b.finish(.445,.21)
  f.edge(c,.092,TAU-.092,y0,y1,y0===.114?.005:.009,40)
 }
 b.finish()
 f.edge(sea,2.207,TAU-2.207,.347,.396,.007,19)
 for(let n=0;n<3;n++)f.fabric(n===1?0x8ec4c8:ivory,27,2,(u,v)=>[
   Math.PI+1.46*(u-.5),.29+n*.017+.008*Math.cos(18.85*u)+v*.007,.006])
 for(const s of sides){
  f.fabric(0xbadc41,5,6,(u,v)=>[s*(.756+.181*u),.318+.11*v,.006])
  f.fabric(0xa8bdbe,5,6,(u,v)=>[s*(.794+.102*u),.318+.11*v,.009])
  breast(f,s)
  petal(f,s*.525,.356,.036,ivory)
  petal(f,s*.755,.382,.022,0xbeebe2)
  fly(f,s,.324)
 }
 f.collar(sea,0x739993,.408,.009)
 b.finish(.32,.44,.21)
 f.seam(brass,t=>[(t-.5)*.51,.376+.035*(2*t-1)**2,.013],.00175,10)
 b.finish()
}

export function chef(f:Form){
 const {b}=f
 const dark=0x8b2532
 f.fabric(palette[2].skin,9,5,(u,v)=>[(u-.5)*.621,.39+v*.069,.011])
 f.fabric(0xfff0d9,13,13,(u,v)=>[mix(-.672,.672,v>.87?u*1.04:u),mix(.088,.382+.006*Math.cos(u*Math.PI*2),v),.009])
 f.seam(dark,t=>[.655+.136*t**4,mix(.09,.386,t),.014],.0036,15)
 f.seam(dark,t=>[mix(-.665,.79,t),.382+.006*Math.cos(t*Math.PI*2),.015],.0035,15)
 for(const s of sides){
  for(let j=0;j<4;j++)f.stud(0x83512e,s*(.39+.021*j),.127+j*.071,.011,.011)
  f.seam(0xd3a88c,t=>[s*(.785+.12*Math.sin(Math.PI*t)),mix(.09,.366,t),.005],.0012,14)
 }
 f.collar(ivory,dark,.574,.014)
 for(const s of sides){
  f.fabric(ivory,5,4,(u,v)=>[s*mix(.309+.13*v,.839,u),.391+.052*v,.014])
  f.seam(dark,t=>[s*mix(.416,.838,t),.441,.017],.0027,7)
 }
 // Belt is gathered around the waist, with puckering near the off-centre knot.
 f.fabric(berry,34,6,(u,v)=>[u*TAU,.018+v*.079+.004*Math.sin(TAU*u*3),
  .012+.005*Math.sin(v*11+u*5)])
 for(const i of [.03,.082])f.seam(0x741427,t=>[t*TAU,i+.012*Math.sin(t*TAU),.018],.003,30)
 // The apron ties overlap across the back, covering the join at the hips.
 f.fabric(berry,32,7,(u,v)=>[mix(1.85,TAU-1.85,u),.018+.079*v,.021-.012*v])
 f.seam(0x7c1923,t=>[mix(1.85,TAU-1.85,t),.028,.022],.003,30)
 b.finish()
}

export function student(f:Form){
 const {b}=f,navy=0x421540,gold=0xfacd68
 const rear=(u:number,v:number):P=>f.at(Math.PI+.67*u,.245+.101*v,.008)
 for(let j=0;j<8;j++){
  const y=-.872+j*.196
  b.grid(j<3?0xff874a:gold,14,2,(u,v)=>{
   const h=y+v*(j<3?.093:.148)
   return rear((2*u-1)*Math.sqrt(1-h*h),h)
  })
 }
 for(const [offset,r] of [[-.38,.87],[.19,.59]]){
  const pt=(x:number,y:number):P=>{
   const p=rear(offset+x*r,-.91+y*r)
   p[2]+=.009
   return p
  }
  b.tube(navy,arc(9,t=>pt(.17*t*t,1.31*t)),.007,7)
  for(let j=0;j<6;j++){
   const a=j*.78-.26
   b.tube(navy,arc(7,t=>pt(.17-.62*t*Math.cos(a),1.31+.66*t*Math.sin(a)-.413*t*t)),[.004,.009,.012,.012,.01,.007,.004,.0001],5)
  }
 }
 // The ochre jersey fills a slightly flared opening between two canvas plackets.
 f.fabric(0xe6a032,12,28,(u,v)=>[(u*2-1)*(.394+.075*Math.sin(4.5*v)),mix(-.016,.437,v),.004])
 f.fabric(0xbd6819,9,2,(u,v)=>[(2*u-1)*.311,.384+.019*(u-.5)**2+v*.013,.009])
 f.fabric(palette[3].skin,9,4,(u,v)=>[(2*u-1)*.284,.397+.019*(u-.5)**2+v*.06,.01])
 for(const [y0,y1,c] of [[-.021,.047,navy],[-.009,.002,gold],[.022,.033,gold]]){
  f.edge(c,.43,TAU-.43,y0,y1,c===navy?.008:.013,44)
 }
 for(const s of sides){
  const cut=(v:number)=>.385+.078*Math.sin(4.5*v)
  f.fabric(0x531b58,3,27,(u,v)=>[s*(cut(v)+u*.127),mix(-.017,.437,v),.01])
  for(const border of [0,.127])f.fabric(navy,1,27,(u,v)=>[s*(cut(v)+border),mix(-.017,.437,v),u*.01])
  f.seam(0x9c6296,t=>[s*cut(t),mix(-.017,.437,t),.012],.0025,27)
  for(let k=0;k<6;k++){
   const q=(k+.23)/6
   f.stud(stitch,s*(cut(q)+.071),mix(-.017,.437,q),.0062,.012)
  }
  f.fabric(gold,2,8,(u,v)=>[s*(.824+.33*v+.071*u),.087+.106*v,.01])
  f.seam(navy,t=>[s*(.797+.33*t),.087+.106*t,.012],.0035,11)
 }
 // Embroidered sunset and island palm on the character's right breast.
 const point=(x:number,y:number,d=.016)=>f.at(.722+x/.138,.268+y,d)
 b.patch(gold,arc(13,t=>point(.036*Math.cos(TAU*t),.036*Math.sin(TAU*t))))
 for(let i=0;i<3;i++)b.tube(navy,arc(6,t=>point((t-.5)*.071,.002-i*.012+.003*Math.sin(7*t),.021)),.003,4)
 b.tube(gold,[point(.049,-.036),point(.052,.031),point(.031,.08)],.005,5)
 for(let j=0;j<5;j++){
  const angle=.841*j-.19
  b.tube(gold,arc(5,t=>point(.03-.055*t*Math.cos(angle),.08+.036*t*Math.sin(angle)-.022*t*t,.02)),[.002,.006,.007,.006,.004,.001],4)
 }
 f.collar(navy,navy,.359,.019)
 for(const y of [.452,.462])b.tube(gold,arc(20,t=>{
  const a=mix(.38,TAU-.38,t)
  return [.091*Math.sin(a),y-.04*Math.max(0,Math.cos(a))**3,-.094*Math.cos(a)] as P
 }),.003,4)
 b.finish()
}
