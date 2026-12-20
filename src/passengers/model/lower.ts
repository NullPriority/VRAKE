import {arc,mix,TAU,type Builder,type Binding,type Row,type P} from './builder'
import {cut,dress,ribbon,type Surface} from './sleeve'
import {palette,build,ivory,brass} from './style'
import type {Side} from './index'
import type {Group} from 'three/webgpu'
/** The upper edge of each leg follows half of one waistband. The two sides
 * turn into a tube at the inseam, where the two halves share a curved saddle.
 * The midline stays on the pelvis when one knee comes up to cross the sill. */
function trousers(b:Builder,i:number,k:number,rows:Row[],leg:Side){
 const pelvic=leg.thigh.parent!.userData.joint,t=leg.thigh.userData.joint,n=leg.shin.userData.joint
 const cloth=cut(b,k,rows,i<2?1.6:1)
 const w=[.183,.193,.2,.165][i],d=[.112,.119,.124,.107][i]
 const pivot=build[i].pelvis
 const clamp=(x:number)=>Math.min(1,Math.max(0,x))
 const ramp=(x:number)=>clamp(x)**2*(3-2*clamp(x))
 const local=(a:number)=>((a+TAU*1.125)%TAU)/TAU-.125
 const seam=(a:number)=>clamp((local(a)+.125)/.75)
 const upper:Surface=(y,a,lift=0)=>{
  const p=cloth(y,a,lift)
  if(y<-.128)return p
  const u=seam(a),inside=local(a)>.625
  const q=Math.PI*u,edge=Math.sin(q)
  const fold=.005*Math.sin(12*a-59*y)*Math.sin(q)
  const power=(v:number)=>Math.sign(v)*Math.abs(v)**.86
  const shape=1-.11*ramp((y-.016)/.077)
  const halfWidth=power(edge)*(w*shape+fold+lift)
  const depth=(d*shape+fold+lift)*(Math.cos(q)>0?.954:1.072)
  const front=-power(Math.cos(q))*depth
  const center=clamp((local(a)-.625)*4)
  const under=inside?Math.sin(center*Math.PI):0
  const saddle=inside?Math.cos(center*Math.PI)*.078:front*(.7+.29*edge)
  const down=ramp((.035-y)/.091)
  const separate=ramp((-.056-y)/.072)
  const fullness=down*ramp(edge/.62)
  const x=inside?0:mix(halfWidth,pivot+k*p[0],fullness)
  const z=mix(front,mix(saddle,p[2],fullness),down)
  return [mix(k*(x-pivot),p[0],separate),y-.042*under*down*(1-separate),mix(z,p[2],separate)]
 }
 const bind=(y:number,a:number):Binding=>{
  if(y>-.129){
   const side=ramp(Math.sin(seam(a)*Math.PI)/.68)
   const factor=mix(ramp((-.056-y)/.072),ramp((.061-y)/.143),side)
   return [pelvic,t,factor]
  }
  const ankle=ramp((-y-.657)/.127)
  if(ankle)return [n,leg.foot.userData.joint,ankle]
  return y>-.334?t:y<-.507?n:[t,n,ramp((-y-.334)/.173)]
 }
 const pant=palette[i].pant
 const split=rows.findIndex(r=>r[0]===-.056)
 const count=rows.length-1
 const y=(v:number)=>rows[Math.round(v*count)][0]
 const start=b.index.length
 b.finish(.79)
 b.grid(pant,32,count,(u,v)=>upper(y(v),TAU*(u-.125)),
  (u,v)=>.85+.095*Math.sin(TAU*u*6-v*5)+.065*Math.cos(11*TAU*u+v*11)
   -.28*Math.exp(-((y(v)+.056)**2)/.006)*Math.max(0,-Math.sin(TAU*(u-.125))),
  (u,v)=>bind(y(v),TAU*(u-.125)),true)
 // No internal wall above the fork.
 for(let row=split-1;row>=0;row--)b.index.splice(start+(row*32+24)*6,48)
 const detail=(color:number,fn:(u:number,v:number)=>P)=>{
  b.grid(color,10,8,(u,v)=>upper(...fn(u,v)),(_,v)=>.82+.16*v,(u,v)=>{
   const [height,a]=fn(u,v)
   return bind(height,a)
  })
 }
 if(i!==2){
  const seamColor=[0xef8333,0xb98049,0x54454a,0xbe7f49][i]
  const shade=[0xc54517,0x272635,0x29252a,0x292b3e][i]
  // Welted back pockets and the folded fly lie on the same weighted cloth.
  const welt=(u:number,v:number,lift:number):P=>[-.122+.117*v+.022*Math.abs(2*u-1)**3*(1-v),2.353+1.175*u,lift]
  detail(shade,(u,v)=>welt(u,v,.005+.005*Math.sin(Math.PI*u)*v))
  detail(pant,(u,v)=>welt(.024+u*.952,.044+v*.956,.006+.005*Math.sin(Math.PI*u)*v))
  detail(seamColor,(u,v)=>welt(.044+u*.912,.727+.032*v+.042*Math.cos(TAU*u),.013))
  detail(shade,(u,v)=>welt(u,.819+.181*v,.014))
  if(k>0){
   detail(shade,(u,v)=>[.064-.105*v,-.657+.045*u-.116*v**4,.0027])
   detail(seamColor,(u,v)=>[.058-.098*v,-.574+.014*u-.118*v**4,.0037])
  }
 }
 return {surface:upper,bind}
}
export function legs(b:Builder,i:number,leg:Side,k:number,bind:(g:Group)=>void){
 bind(leg.thigh)
 const t=build[i].thigh,c=build[i].calf,n=leg.shin.userData.joint
 const thigh:Row[]=[
  [.105,t*.84,t*.877,.006],[.064,t*.92,t,.008],[.028,t,t*1.03,.006],[0,t*1.04,t*1.123,.006],
  [-.024,t*1.036,t*1.132,.007],[-.056,t*1.025,t*1.154,.008],[-.087,t*1.022,t*1.129,.003],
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
 for(const row of thigh){
  const u=Math.min(1,Math.max(0,(-row[0]-[.653,.694,.732,.681][i])/.031))
  row[1]=mix(row[1],.044,u);row[2]=mix(row[2],.045,u)
  row[3]=mix(row[3]??0,.004,u)
 }
 const pant=palette[i].pant
 const {surface,bind:weight}=trousers(b,i,k,thigh,leg)
 const skin=(y:number)=>weight(y,Math.PI/2)
 const stitch=[0xfea234,0xc08a4b,0x70675b,0xad7744][i]
 const y=(v:number)=>thigh[Math.round(v*(thigh.length-1))][0]
 const line=(start:number,end:number,color:number,d=.002)=>b.grid(color,4,thigh.length-1,(u,v)=>surface(Math.min(.055,y(v)),mix(start,end,u),d),undefined,(_,v)=>skin(Math.min(.055,y(v))))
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
  const top=i===3?-.663:-.709
  const start=top+.006
  const cuff:Surface=(y,a,d=0)=>{
   const p=surface(start,a,d)
   p[1]=y
   return p
  }
  for(const [color,offset,length,lift] of [[i===3?0xb3a697:0x29252a,0,.047,.008],[stitch,.016,.003,.0098]]){
   b.grid(color,28,4,(u,v)=>cuff(top-offset-length*v,TAU*u,lift),undefined,
    (_,v)=>skin(top-offset-length*v),true)
  }
  b.grid(i===3?0x8a7666:0x29252a,28,2,(u,v)=>cuff(top-.047,TAU*u,.008-.037*v),undefined,()=>skin(top-.047),true)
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
 const shoe:Row[]=[[shaft+.002,.029,.03,.004],[shaft,.05,.053,.007],[shaft-.007,.059,.06,.006],[shaft-.017,.058,.06,.001],
  [shaft*.51,.056,.071,-.003],[.037,.06,.088,-.018],[.027,.062,.117,-.038],
  [.019,.063,.13,-.045],[.006,.063,.137,-.05],[-.019,.066,.139,-.051],[-.034,.065,.136,-.052]]
 if(chef)shoe.splice(4,1)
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
