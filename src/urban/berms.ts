import type {V,Solid} from '../contracts'
import {streetPoint,type EndlessStage,type EndlessPiece} from '../world/endless'
import type {Feature,Deck} from './types'

const ease=(t:number)=>t<0?0:t>1?1:t*t*(3-2*t)
const blend=(a:number,b:number,w:number)=>a+(b-a)*w
const v=(x:number,y:number,z:number)=>({x,y,z})
const span=(x:number,a:number,b:number,d:number)=>ease((x-a)/d)*ease((b-x)/d)
function deck(role:Deck['role'],color:number,visualOnly=false):Deck{
 return {role,color,visualOnly,points:[]}
}
function quad(mesh:Deck,a:V,b:V,c:V,d:V){
 if((b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)>0)mesh.points.push(a,b,c,a,c,d)
 else mesh.points.push(a,d,c,a,c,b)
}

function lane(s:EndlessStage,risk:string,flank:number){
 const parts=new Map<number,EndlessPiece>()
 for(const m of s.pieces)if(m.branch===risk&&!m.crossing&&!m.shortcut&&m.kind!=='launch'&&(m.plaza??0)===flank)parts.set(m.station,m)
 return (t:number,u:number)=>{
  const station=Math.floor(t/6)*6,m=parts.get(station)!
  const f=(t-station)/6
  return streetPoint(m,f,u*blend(m.widthA,m.widthB,f)/2)
 }
}

/** The widening tree strip and cross-slope driveway both have a rounded
 * lead-in, a convex breakover and a drivable far side. They ride on top
 * of existing pavement, leaving the through lanes and the bypass free. */
function apron(s:EndlessStage,side:number,driveway:boolean):Feature{
 const from=driveway?'stunt':'safe'
 const start=driveway?162:144+(s.index%3)*6
 const half=driveway?2.6:1.85
 const surface=lane(s,from,driveway?side:0)
 const paving=deck(driveway?'concrete':'grass',driveway?0xb6ab96:s.theme==='snow'?0xc4dee1:0x709358)
 const curb=deck('curb',driveway?0xa5aca9:0xf5d098),trim=deck('paint',0xf3a747,true)
 const sample=(d:number,u:number)=>{
  const profile=ease(d/12)*ease((30-d)/18)
  const weight=.44+.56*span(d,-3,33,11)
  const p=surface(start+d,driveway?side*(-.39+.41*u):side*(6.3+half*u*weight)/12)
  return v(p.x,p.y+.032+profile*(driveway?2.05:1.55)*(1-ease((Math.abs(u)-.55)/.45)),p.z)
 }
 const guide:V[]=[]
 const plants=deck('grass',0x345737,true),flowers=deck('paint',0xffc34d,true)
 const stone=deck('concrete',0x625a50,true),leaves=deck('grass',0x98b744,true)
 const frost=deck('concrete',0xe0d8c0,true),shadow=deck('concrete',0x253638,true)
 const gravel=deck('concrete',0xb19067,true),moss=deck('grass',0x346340,true)
 const bed=deck('concrete',0x604934,true)
 const tile=(mesh:Deck,a:number,b:number,l:number,r:number,lift:number)=>{
  const raised=(t:number,u:number)=>{const p=sample(t,u);p.y+=lift;return p}
  quad(mesh,raised(a,l),raised(a,r),raised(b,r),raised(b,l))
 }
 if(driveway){
  // Cast-in-place apron flanked by chamfered side gutters and two
  // parallel corduroy bands, with an iron slot drain across each toe.
  for(const t of [3,24]){
   tile(shadow,t,t+.62,-.49,.49,.064)
   for(const u of [-.49,.46])tile(frost,t,t+.62,u,u+.03,.096)
   for(let n=0;n<12;n++)tile(frost,t+.08,t+.54,-.445+n*.075,-.418+n*.075,.095)
  }
  for(let i=0;i<30;i+=1.5)for(const k of [-1,1]){
   tile(shadow,i,i+1.5,.89*k,.926*k,.034)
   tile(frost,i,i+1.5,.485*k,.51*k,.05)
   if(i>5&&i<26)for(const t of [.3,.75,1.2])tile(gravel,i+t,i+t+.11,.523*k,.63*k,.05)
  }
 }else{
  for(let t=3;t<27;t+=1.5){
   tile(bed,t,t+1.5,-.48,0,.022)
   tile(bed,t,t+1.5,0,.48,.022)
   for(const k of [-1,1])tile(shadow,t,t+1.5,k*.87,k*.898,.032)
  }
  // Low planting stays below the bumper. Irregular gravel facets
  // keep the planter legible through a windshield at speed.
  for(let n=0;n<234;n++){
   const a=n*2.39996,t=3+(n*11.391)%24,p=sample(t,Math.sin(a)*.463)
   const tip=v(p.x+.05,p.y+.09+.037*Math.cos(a),p.z-.02)
   const ring=(u:number)=>v(p.x+.134*Math.sin(u),p.y+.017,p.z+.172*Math.cos(u))
   const face=n%5===0?frost:n%3===0?gravel:stone
   for(let j=0;j<4;j++)face.points.push(ring(a+j*Math.PI/2),tip,ring(a+(j+1)*Math.PI/2))
  }
  if(s.theme!=='snow')for(let n=0;n<43;n++){
   const p=sample(4+22*(.5+.5*Math.sin(n*1.661)),.31*Math.cos(n*1.197))
   const h=.18+.19*Math.sin(n*.379)**2
   const crown=v(p.x,p.y+h,p.z)
   const edge=(a:number)=>v(p.x+.32*Math.sin(a),p.y+.057,p.z+.28*Math.cos(a))
   for(let i=0;i<7;i++)(i%2?plants:moss).points.push(edge(i*.898),crown,edge((i+1)*.898))
  }
 }
 if(!driveway&&s.theme!=='snow')for(let i=0;i<70;i++){
  const t=4+22*i/70,k=i%2?1:-1
  const p=sample(t,k*(.22+.24*Math.sin(i*4.69)))
  const h=.21+.12*Math.cos(i*23.65)
  for(let j=0;j<7;j++){
   const a=i+j*.9,dx=Math.sin(a)*.27,dz=Math.cos(a)*.27
   const leaf=j%3?plants:leaves
   leaf.points.push(v(p.x-dz*.46,p.y-.03,p.z+dx*.46),v(p.x+dz*.46,p.y-.03,p.z-dx*.46),v(p.x+dx,p.y+h,p.z+dz))
  }
  if(i%3===0)quad(flowers,v(p.x-.08,p.y+h,p.z),v(p.x,p.y+h,p.z-.08),v(p.x+.08,p.y+h,p.z),v(p.x,p.y+h,p.z+.08))
 }
 const widths=[-1,-.9,-.72,-.5,0,.5,.72,.9,1]
 for(let i=0;i<30;i+=1.5){
  if(i%3===0)guide.push(sample(i,0))
  for(let j=1;j<widths.length;j++){
   const a=widths[j-1],b=widths[j]
   quad(Math.abs(a+b)>1.55?curb:paving,sample(i,a),sample(i,b),sample(i+1.5,b),sample(i+1.5,a))
   const joint=(t:number,q:number)=>{const p=sample(t,q);p.y+=.024;return p}
   if(driveway||Math.abs(a+b)>1.55)quad(stone,joint(i,a),joint(i,b),joint(i+.035,b),joint(i+.035,a))
  }
  if(driveway)for(const u of [-.37,.37]){
   const track=(t:number,q:number)=>{const p=sample(t,q);p.y+=.037;return p}
   quad(stone,track(i,u),track(i,u+.035),track(i+1.5,u+.035),track(i+1.5,u))
  }
  if(i%3===0)for(const k of [-1,1]){
   const mark=(f:number,h:number)=>{const p=sample(i+f,k*h);p.y+=.043;return p}
   quad(trim,mark(0,.9),mark(0,.99),mark(1.48,.99),mark(1.48,.9))
  }
 }
 guide.push(sample(30,0))
 return {id:driveway?'camber-drive':'garden-spine',kind:driveway?'driveway':'median',name:driveway?'Coach House':'Garden Spine',
  from,points:driveway?85:70,width:half*2,guide,decks:[paving,curb,trim,stone,leaves,plants,flowers,frost,shadow,gravel,moss,bed].filter(d=>d.points.length),launch:sample(10,0),landing:sample(29,0)}
}

/** The outer plaza becomes a spillway, then a rotary above the gorge.
 * Every section starts on an actual plaza edge, including its changing
 * camber. Bank and basin share vertices. The lower part is never a gap. */
export function berms(s:EndlessStage):Feature[]{
 const side=s.crossings.find(c=>c.branch==='stunt')!.side
 const rim=lane(s,'stunt',side)
 const edge=(t:number)=>rim(t,side)
 const center=lane(s,'stunt',0)
 const variation=(s.index*5+(s.theme==='city'?0:s.theme==='dirt'?2:4))%7
 const rot=474+variation,crest=315+variation
 const offset=165+variation
 function section(t:number){
  const p=edge(t),base=center(t,0)
  const run=blend(111,offset,ease((t-186)/126))-13*span(t,346,458,52)
  const x0=side*(p.x-s.pickup.x)
  const radial=Math.max(x0+19,run)
  const reach=(radial+26-x0)*(.02+.98*span(t,186,552,42))
  return {p,base,x0,radial,reach}
 }
 // A section has many lateral samples and painted overlays. Only solve
 // its underlying street and sidewalk once, then discard the local map.
 const sections=new Map<number,ReturnType<typeof section>>()
 function course(t:number){
  let row=sections.get(t)
  if(!row){row=section(t);sections.set(t,row)}
  return row
 }
 const concrete=deck('concrete',0x96978c),shelf=deck('concrete',0xd8c8aa),bowl=deck('paving',0x666765)
 // Keep the physics partition stable. Circular surface inlays below
 // supply the actual island rim, independent of the coarse road cut.
 const curb=deck('paving',0x666765),stone=deck('paving',0x626566)
 const island=deck('paving',0x666765)
 const stripe=deck('paint',0xfff4c0,true),drain=deck('paint',0x56868c,true)
 const channel=deck('concrete',0x899295),gutter=deck('paint',0x37545a,true)
 const upper=deck('concrete',0xb2ada2,true),stain=deck('concrete',0x868a81,true)
 const solids:Solid[]=[],boxes:NonNullable<Feature['boxes']>=[],clear:NonNullable<Feature['clear']>=[]
 const ring=(t:number,x:number)=>Math.hypot(t-rot,x-offset)
 function profile(t:number,x:number){
  const {p,base,x0,radial}=course(t)
  const r=x-radial
  const stream=span(t,204,429,60)
  const floor=blend(p.y,base.y,ease((x-x0)/23))
  // The dry bed is 12 m wide. The slanted collector wall on the far
  // bank is a constant-radius runout at its toe, with a flat lip.
  const far=6.6*ease((r-5)/17)
  const near=3.3*ease((-r-6)/12)
  const up=span(t,crest-44,crest+32,28)*2.7*ease((r+25)/11)*ease((-r-9)/5)
  const radius=ring(t,x)
  const slope=span(t,414,537,31)*(2.1*ease((radius-13)/12)+2.6*ease((11-radius)/11))
  return v(s.pickup.x+side*x,floor+ease((x-x0)/9)*((far+near+up-2.35)*stream+slope),s.pickup.z-t)
 }
 const at=(t:number,d:number)=>{const {x0,reach}=course(t);return profile(t,x0+reach*d)}
 const axis=(t:number,r=0)=>{
  const {x0,radial,reach}=course(t)
  return profile(t,Math.max(x0,Math.min(x0+reach,radial+r)))
 }
 const cuts:number[]=[]
 for(let t=186;t<=552;t+=t>=270&&t<366||t>=432&&t<516?3:6)cuts.push(t)
 const cols=22
 const rows=cuts.map(t=>Array.from({length:cols+1},(_,j)=>at(t,j/cols)))
 const lookup=new Uint8Array(553)
 for(let i=1;i<rows.length;i++){
  lookup.fill(i,cuts[i-1]+1,cuts[i]+1)
  const t=(cuts[i-1]+cuts[i])/2
  for(let j=1;j<=cols;j++){
   const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j],d=rows[i][j-1]
   const x=side*((a.x+b.x+c.x+d.x)/4-s.pickup.x)
   const r=x-course(t).radial,distance=ring(t,x)
   const mesh=t<420?(Math.abs(r)<5?channel:Math.abs(r)<18?concrete:shelf):
    (distance<9?island:distance<11?curb:distance<22?bowl:stone)
   quad(mesh,a,b,c,d)
   if(mesh===concrete&&((3*i+j*13)%8<3)){
    const raise=(p:V)=>({...p,y:p.y+.009})
    quad((i+j)%2?upper:stain,raise(a),raise(b),raise(c),raise(d))
   }
  }
  const a=rows[i-1][cols],b=rows[i][cols]
  const yaw=Math.atan2(a.x-b.x,a.z-b.z)
  const p=v((a.x+b.x)/2,Math.min(a.y,b.y)-.12,(a.z+b.z)/2)
  const size=v(.82,3.5+Math.abs(b.y-a.y)*2,Math.hypot(a.x-b.x,a.z-b.z)+.36)
  solids.push({id:'spillway/'+s.index+'/'+i,kind:'wall',family:'facade',p,size,q:{x:0,y:Math.sin(yaw*.5),z:0,w:Math.cos(yaw*.5)}})
  boxes.push({p,size,color:i%2?0xa89980:0xa29173,yaw})
  const top=p.y+size.y/2
  for(const h of [.21,.81]){
   boxes.push({p:v(p.x,top+h,p.z),size:v(.115,.115,size.z+.18),yaw,color:0x35515a})
  }
  for(const j of [-.32,.32])boxes.push({p:v(p.x+j*size.z*Math.sin(yaw),top+.46,p.z+j*size.z*Math.cos(yaw)),size:v(.13,.92,.13),color:0x243d49})
  boxes.push({p:v(p.x,top+.08,p.z),size:v(.9,.16,size.z),yaw,color:i%3?0xe4cfac:0xe68f41})
  if(i%6===2){
   boxes.push({p:v(p.x,top+1.5,p.z),size:v(.12,3,.12),color:0x455458})
   boxes.push({p:v(p.x,top+3,p.z),size:v(.28,.22,.6),color:0xf9db8e})
  }
  clear.push({p:edge(t),r:5.5})
 }
 // Project graphics onto the same triangles as the solver so the line
 // doesn't disappear at the crown or float over the toe of the bank.
 const highlight=(p:V)=>{
  const t=s.pickup.z-p.z
  const i=lookup[Math.ceil(t)]
  const a=rows[i-1],b=rows[i],f=(t-cuts[i-1])/(cuts[i]-cuts[i-1])
  const horizontal=(j:number)=>blend(a[j].x,b[j].x,f)
  const l=horizontal(0),r=horizontal(cols)
  const j=Math.min(cols-1,Math.max(0,Math.floor(cols*(p.x-l)/(r-l))))
  const diagonal=blend(a[j].x,b[j+1].x,f)
  const dy=blend(a[j].y,b[j+1].y,f)
  const k=side*(p.x-diagonal)>0?j+1:j
  const u=Math.min(1,Math.abs((p.x-diagonal)/(horizontal(k)-diagonal||1)))
  return {...p,y:blend(dy,blend(a[k].y,b[k].y,f),u)+.047}
 }
 const join=deck('paint',0x666b65,true),hazard=deck('paint',0xffac19,true)
 const onMap=(t:number,x:number)=>v(s.pickup.x+side*x,0,s.pickup.z-t)
 const markAxis=(t:number,r:number)=>{
  const {x0,radial,reach}=course(t)
  return onMap(t,Math.max(x0,Math.min(x0+reach,radial+r)))
 }
 const water=deck('concrete',0x51757a,true),salt=deck('concrete',0x7d9089,true)
 const dark=deck('paint',0x152f36,true),rust=deck('concrete',0xb87c51,true)
 for(let i=1;i<rows.length-1;i+=2){
  if(cuts[i]>=420)break
  for(let j=1;j<=cols;j++){
   const a=rows[i][j-1],b=rows[i][j]
   const q=(p:V,z:number)=>v(p.x,p.y+.019,p.z+z)
   quad(join,q(a,-.026),q(a,.026),q(b,.026),q(b,-.026))
  }
 }
 function tape(mesh:Deck,a:number,b:number,sample:(u:number,w:number)=>V,width:number){
  for(let t=a;t<b;t+=1)quad(mesh,highlight(sample(t,-width)),highlight(sample(t,width)),highlight(sample(t+1,width)),highlight(sample(t+1,-width)))
 }
 function panel(d:Deck,t:number,u:number,h:number,w:number,rise:number){
  const a=(f:number,x:number)=>{const p=highlight(markAxis(f,x));p.y+=rise;return p}
  quad(d,a(t,u),a(t,u+w),a(t+h,u+w),a(t+h,u))
 }
 // Evaporation stains run beside the low-flow channel. Each grating
 // gets an iron frame and seven crossbars, flush with the running deck.
 for(let t=231;t<405;t+=1){
  panel(water,t,-1.07,1,2.14,-.024)
  for(const k of [-1,1]){
   panel(salt,t,5.3*k,1,k*1.68,.004)
   panel(gutter,t,6.2*k,1,k*.12,.009)
  }
 }
 for(const k of [-1,1]){
  tape(drain,228,407,(t,w)=>markAxis(t,1.55*k+w),.2)
  tape(stripe,246,393,(t,w)=>markAxis(t,5*k+w),.08)
  tape(hazard,248,398,(t,w)=>markAxis(t,17*k+w),.21)
  for(let i=259;i<387;i+=6)tape(gutter,i,i+2,(t,w)=>markAxis(t,(14+(t-i)*.7+w)*k),.43)
  for(let n=252;n<=393;n+=9){
   panel(gutter,n,k*2.13,1.13,k*1.78,.006)
   panel(dark,n+.08,k*2.24,.97,k*1.56,.014)
   for(let j=0;j<7;j++)panel(stain,n+.16+.125*j,k*2.22,.045,k*1.6,.027)
   if(n%18===0){
    panel(rust,n,k*9,1.56,k*2.5,.014)
    panel(dark,n+.1,k*9.2,1.36,k*2.1,.043)
    for(let j=0;j<5;j++)panel(join,n+.14,k*(9.42+j*.39),1.3,k*.115,.064)
   }
  }
 }
 // Drain relief slots in the upper bank with rust bleeding downhill.
 for(let n=255;n<401;n+=15){
  const x=19.4
  for(let j=0;j<3;j++){
   const z=n+j*.85
   panel(stain,z-.08,x,.57,-2.15-j*.39,.018)
   panel(dark,z,x,.4,-.48,.058)
   panel(rust,z+.09,x-.43,.19,-1.3-j*.18,.078)
  }
 }
 const lawn=deck('grass',s.theme==='snow'?0xd3e2e6:0x679246,true)
 const bed=deck('grass',s.theme==='snow'?0xafc8d7:0x325644,true)
 const pavers=deck('concrete',0xcc9570,true),yellow=deck('paint',0xfdbd31,true)
 const mint=deck('grass',0x93b867,true)
 const bronze=deck('concrete',0x975930,true),ochre=deck('concrete',0xe7a433,true)
 const polar=(a:number,r:number,h=0)=>{
  const p=highlight(onMap(rot+r*Math.cos(a),offset+r*Math.sin(a)))
  p.y+=h
  return p
 }
 // A civic flower clock. Concentric bands leave two distinct ways
 // around the rotary and a low, unimpeded line right over the crown.
 const divisions=96,step=2*Math.PI/divisions
 for(let n=1;n<=154;n++){
  const u=n*2.399963,r=1.8*Math.sqrt(n/154),p=polar(u,r,.21)
  const pt=(a:number)=>v(p.x+.102*Math.cos(a),p.y,p.z+.102*Math.sin(a))
  const seed=n%5===0?ochre:bronze
  const tip=v(p.x,p.y+.042,p.z)
  for(let i=0;i<5;i++)seed.points.push(pt(u+i*1.257),pt(u+(i+1)*1.257),tip)
 }
 for(let i=0;i<divisions;i++){
  const a=i*step,b=a+step
  const band=(d:Deck,r:number,u:number,h:number)=>{
   quad(d,polar(a,r,h),polar(b,r,h),polar(b,u,h),polar(a,u,h))
  }
  const peak=Math.floor(i/4)%2===0
  const point=(n:number)=>2.35+2.58*Math.cos(n*step*6)**2
  const e=polar(a,point(i),.096),f=polar(b,point(i+1),.096)
  pavers.points.push(polar(0,0,.096),polar(a,1.95,.096),polar(b,1.95,.096))
  quad(i%8<4?yellow:ochre,polar(a,1.95,.096),polar(b,1.95,.096),f,e)
  quad(lawn,e,f,polar(b,5,.096),polar(a,5,.096))
  band(peak?lawn:mint,5,6.3,.1)
  band(bed,6.3,7.5,.1)
  band(lawn,7.5,8.25,.088)
  band(join,8.25,8.41,.087)
  band(i%2?pavers:upper,8.41,9.65,.072)
  band(peak?yellow:stripe,9.65,10.56,.058)
  if(i%4===0)band(stripe,20.6,21.75,.024)
  for(let k=0;k<3;k++){
   const u=a+k*step/3,r=6.77+.27*Math.sin(i*4+k*8),p=polar(u,r,.08)
   const q=polar(u,r,.35+.17*Math.sin(3*i+5*k))
   const target=k===1?(i%3===0?ochre:i%5===0?stripe:yellow):mint
   target.points.push(v(p.x-.11,p.y,p.z-.25),q,v(p.x+.11,p.y,p.z+.25),v(p.x-.29,p.y,p.z+.1),q,v(p.x+.29,p.y,p.z-.1))
  }
 }
 // Paired, divergent arrows advise the two paths round the crest.
 for(const k of [-1,1])for(let i=0;i<2;i++){
  const base=rot-37+i*7
  const a=(x:number,t:number)=>{
   const p=highlight(onMap(base+t,offset+k*(x+3+i*2.5)))
   p.y+=.042
   return p
  }
  quad(stripe,a(-.5,0),a(.5,0),a(2.2,3),a(1.2,3))
  stripe.points.push(a(.1,3.4),a(3.6,5.3),a(3.3,1.9))
 }
 for(const n of [11,17,22]){
  const ringPoint=(i:number,w:number)=>{
   const angle=Math.PI*i/60
   return onMap(rot+(n+w)*Math.cos(angle),offset+(n+w)*Math.sin(angle))
  }
  for(let a=0;a<120;a+=6)tape(stripe,a,a+(n===17?3:6),ringPoint,.11)
 }
 // The unusually wide receiving apron is also the collector entrance.
 // Edge paint follows the two real angled cuts of the banked roadway.
 // The hatched island leaves a dedicated lane on each of its sides.
 const medianPaint=deck('paint',0xeeb55c,true)
 const bay=(t:number,u:number)=>{
  // Smooth the projected line across plaza module seams, then sample
  // back onto the exact triangle instead of bridging the changing bank.
  const x=(s:number)=>rim(s,side*(2*u-1)).x
  const smooth=(x(t-5)+2*x(t)+x(t+5))/4
  const inner=rim(t,-1).x,outer=rim(t,1).x
  const p=rim(t,Math.max(-1,Math.min(1,2*(smooth-inner)/(outer-inner)-1)))
  p.y+=.07
  return p
 }
 const radius=(t:number)=>.018+.115*span(t,285,390,32)
 const mark=(t:number,d:number,k:number,w:number)=>bay(t,.405+k*radius(t)+d*w)
 for(let t=280;t<399;t+=1){
  if(t%8<4)quad(stripe,bay(t,.78),bay(t,.784),bay(t+1,.784),bay(t+1,.78))
  for(const k of [-1,1]){
   if(t>=285&&t<390)quad(medianPaint,mark(t,-1,k,.004),mark(t,1,k,.004),mark(t+1,1,k,.004),mark(t+1,-1,k,.004))
   if(t%6===0&&t>=294&&t<387){
    quad(stripe,bay(t,.405),mark(t+3,-k,k,.009),mark(t+3.67,-k,k,.009),bay(t+.67,.405))
   }
  }
 }
 const guide=[edge(210),axis(234),axis(264),axis(294),axis(330),axis(360),axis(390),axis(410),edge(423)]
 const lift=[edge(264),axis(297,-22),axis(312,-14),axis(327,-3),axis(348,10),axis(369,6)]
 const shortcut=[edge(420),axis(444),axis(462),axis(rot),axis(492),axis(510),edge(537)]
 return [apron(s,-side,false),apron(s,side,true),
  {id:'spillway',name:'Spillway Run',kind:'channel',from:'stunt',guide,width:15,points:220,solids,boxes,clear,
   decks:[concrete,shelf,bowl,curb,stone,island,stripe,drain,channel,gutter,join,hazard,
    upper,stain,water,salt,dark,rust,lawn,bed,pavers,yellow,mint,bronze,ochre,medianPaint]},
  {id:'wallride',name:'Bank Exchange',kind:'bank',from:'stunt',guide:lift,width:9,points:180,decks:[],launch:lift[2],landing:lift[4]},
  {id:'rotary',name:'Crown Circle',kind:'roundabout',from:'stunt',guide:shortcut,width:11,points:160,decks:[],launch:shortcut[2],landing:shortcut[4]}]
}
