import {arc,mix,TAU,type Builder,type Binding,type Row,type P} from './builder'
import {cut,dress,ribbon,type Surface} from './sleeve'
import {palette,build,ivory,brass} from './style'
import type {Side} from './index'
import type {Group} from 'three/webgpu'
export function legs(b:Builder,i:number,leg:Side,k:number,bind:(g:Group)=>void){
 bind(leg.thigh)
 const t=build[i].thigh,c=build[i].calf,a=leg.thigh.userData.joint,n=leg.shin.userData.joint
 const thigh:Row[]=[
  [.07,t*.84,t*.877,.006],[.028,t,t*1.03,.006],[0,t*1.04,t*1.123,.006],[-.057,t*1.025,t*1.154,.008],
  [-.128,t*1.01,t*1.111,-.003,.004],[-.201,t*.925,t*1.078,-.009,.004],
  [-.274,t*.838,t*.989,-.006,.003],[-.324,t*.806,t*.894,-.007,-.002],
  [-.342,t*.749,t*.884,-.002,-.004],[-.355,t*.783,t*.875,-.002,-.006],
  [-.379,t*.709,t*.821,-.006,-.007],[-.399,t*.71,t*.783,-.009,-.008],
  [-.425,t*.709,t*.787,-.012,-.008],[-.449,t*.66,t*.772,-.006,-.006],
  [-.462,t*.72,t*.801,-.001,-.006],[-.474,t*.655,t*.778,.002,-.005],
  [-.513,c*1.142,c*1.22,.009,-.004],[-.552,c*1.163,c*1.263,.012,-.003],
  [-.599,c*1.141,c*1.26,.009],[-.64,c*1.102,c*1.203,.012,.002],
  [-.676,c*1.065,c*1.149,.01,.003],[-.691,c*1.105,c*1.155,.006,.006],
  [-.704,c*1.077,c*1.125,.009,.005],[-.717,c*1.138,c*1.166,.006,.002],
  [-.734,c*.979,c*1.142,.011],[-.746,c*1.03,c*1.12,.007,.003],
  [-.763,c*1.069,c*1.071,.006,.003],[-.782,c*.96,c*1.057,.004,.002],[-.803,c*.87,c*1.009,.006]]
 if(i===2)for(const row of thigh)if(row[0]>-.244)row[2]-=.008
 // Work trousers and cuffed denim tuck into the high tops. Keep the ankle
 // post covered as the shoe pivots without burying the upper eyelets.
 if(i===0||i===3)for(const row of thigh){
  const u=Math.min(1,Math.max(0,(-row[0]-(i===0?.683:.709))/.032))
  row[1]=mix(row[1],.041,u);row[2]=mix(row[2],.046,u)
 }
 const pant=palette[i].pant
 const surface=cut(b,k,thigh,i<2?1.39:1.06)
 const skin=(y:number):Binding=>y>-.362?a:y<-.472?n:[a,n,(-y-.362)/.11]
 b.finish(.815)
 dress(b,surface,pant,thigh,20,skin)
 const stitch=[0xfea234,0xc08a4b,0x70675b,0xad7744][i]
 const y=(v:number)=>thigh[Math.round(v*(thigh.length-1))][0]
 const line=(start:number,end:number,color:number,d=.002)=>b.grid(color,3,thigh.length-1,(u,v)=>surface(y(v),mix(start,end,u),d),undefined,(_,v)=>skin(y(v)))
 line(1.497,1.529,stitch)
 if(!i){
  line(1.063,1.604,0x273d41)
  line(1.226,1.321,brass,.0041)
  b.finish(.64)
  const height=(v:number)=>-.341-.149*v
  b.grid(0x473f38,10,10,(u,v)=>surface(height(v)-.009*Math.sin(Math.PI*u),(u-.5)*(1.66+.274*Math.sin(Math.PI*v)),.006),
   (_,v)=>.68+.38*Math.sin(Math.PI*v),(_,v)=>skin(height(v)))
 }
 if(i<2){
  const y0=i===0?-.093:-.157
  const pocket=(u:number,v:number,d=.0)=>surface(y0-v*.156,.538+1.46*u,.029*(1-.58*Math.abs(2*u-1)**4)+d)
  b.finish(.766)
  b.grid(pant,12,6,(u,v)=>pocket(u,v),(_,v)=>.74+.24*v)
  for(const e of [0,1]){
   b.grid(pant,12,1,(u,v)=>pocket(u,e,-.021*v))
   b.grid(pant,1,6,(u,v)=>pocket(e,v,-.018*u))
   b.tube(stitch,arc(6,v=>pocket(e?.961:.039,v,.001)),.0014,4)
  }
  b.grid(pant,10,3,(u,v)=>pocket(u,v*(.21+.093*Math.sin(Math.PI*u)),.009))
  b.tube(stitch,arc(11,u=>pocket(u,.193+.092*Math.sin(Math.PI*u),.011)),.0014,4)
  b.finish(.31,.62)
  b.ball(brass,pocket(.545,.142,.012),[.006,.006,.005],7,5)
 }
 b.target=n
 if(i===1){
  b.finish(.39,.16)
  ribbon(b,0xedd64a,surface,-.618,-.681,.004)
  ribbon(b,0xf1e3b5,surface,-.631,-.668,.006)
 }
 if(i>=2){
  b.finish(.79)
  const top=i===3?-.674:-.738
  ribbon(b,i===3?0xb3a697:0x29252a,surface,top,top-.047,.008)
  ribbon(b,stitch,surface,top-.016,top-.019,.0098)
 }
 bind(leg.foot)
 footwear(b,i,k)
}
function footwear(b:Builder,i:number,k:number){
 const scale=build[i].boot,chef=i===2,trainer=i===3
 const leather=[0x382a26,0x68412c,0x251f21,0xf2a126][i]
 const bottom=trainer?ivory:0x281e1a,edge=trainer?0x9d4d21:0x955635
 const shaft=chef?.068:trainer?.099:i===0?.126:.101
 const sole:Row[]=[[-.026,.066,.135,-.052],[-.031,.068,.141,-.052],[-.048,.069,.14,-.051],[-.053,.065,.137,-.051],[-.053,.0001,.0001,-.051]]
 const shoe:Row[]=[[shaft,.05,.053,.007],[shaft-.007,.059,.06,.006],[shaft-.017,.058,.06,.001],
  [shaft*.51,.056,.071,-.003],[.037,.06,.088,-.018],[.027,.062,.117,-.038],
  [.019,.063,.13,-.045],[.006,.063,.137,-.05],[-.019,.066,.139,-.051],[-.034,.065,.136,-.052]]
 if(chef)shoe.splice(3,1)
 for(const rows of [sole,shoe])for(const row of rows){row[1]*=scale;row[2]*=scale}
 const side=cut(b,k,shoe,.112)
 b.finish(.82);b.oval(bottom,sole,18,.695)
 b.finish(chef?.31:.51,.056,chef?.14:.034)
 dress(b,side,leather,shoe,20)
 ribbon(b,trainer?ivory:edge,side,-.021,-.028,.003)
 if(trainer){
  b.grid(ivory,12,5,(u,v)=>side(.018-.039*v,(u-.5)*1.54,.004))
  b.grid(brass,1,6,(u,v)=>side(.06-.073*v,1.12+.092*u,.002))
 }
 if(chef){
  ribbon(b,0x382f2a,side,.019,.002,.006)
  b.ball(brass,side(.011,1.15,.006),[.009,.006,.009],6,4)
 }else{
  const color=trainer?ivory:i===0?0xd06726:0xe6b269
  const n=trainer?6:5
  for(let j=0;j<n;j++){
   const y=.03+j*(shaft-.041)/n
   for(const s of [-1,1]){
    b.finish(.33,.69)
    b.ball(0xb78b5d,side(y,s*.487,.004),[.0055,.006,.0055],6,4)
   }
   b.finish(.737)
   b.tube(color,arc(6,t=>side(y-.009*Math.sin(t*3.14),(t-.5)*.95,.006)),.0038,5)
  }
  ribbon(b,leather,side,shaft-.004,shaft-.016,.002)
  b.tube(trainer?0x92613a:0xac7140,arc(16,u=>side(.022-.024*Math.sin(Math.PI*u),.65+2.02*u,.002)),.0014,4)
  if(i===0){
   b.finish(.35,.58)
   b.ball(brass,side(shaft-.016,1.344,.003),[.007,.01,.012],7,5)
  }
  for(const a of [1,-1])b.tube(color,arc(8,u=>side(shaft-.027+.013*Math.sin(TAU*u),a*(.119+.398*(1-Math.cos(TAU*u))),.007)),.003,4)
 }
}
