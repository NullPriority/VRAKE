import type {V,Surface} from '../contracts'
import {streetPoint,type EndlessStage} from '../world/endless'
import type {Feature,Deck} from './types'

type Strip={u:number;x:number;y:number;w:number}
const v=(x:number,y:number,z:number)=>({x,y,z})
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
function smooth(n:number){const t=clamp(n);return t*t*(3-2*t)}
function hermite(a:number,b:number,u:number,d0:number,d1:number){
 return lerp(a,b,smooth(u))+u*(1-u)*(d0*(1-u)-d1*u)
}
function road(s:EndlessStage,branch:'safe'|'stunt'){
 const side=Math.sign(s.routes.find(r=>r.risk===branch)!.destination.x-s.pickup.x)
 const lanes=s.pieces.filter(m=>m.branch===branch&&!m.shortcut&&!m.crossing&&m.kind!=='launch')
 const plazas=lanes.filter(m=>m.plaza===side)
 const main=lanes.filter(m=>!m.plaza&&!m.alley)
 function edge(u:number){
  const m=plazas.find(m=>m.station<=u&&m.endStation>u)??main.find(m=>m.station<=u&&m.endStation>u)!
  const t=(u-m.station)/(m.endStation-m.station)
  return streetPoint(m,t,side*lerp(m.widthA,m.widthB,t)/2)
 }
 const at=(u:number,x:number,y:number)=>v(s.pickup.x+side*x,s.pickup.y+y,s.pickup.z-u)
 const line=(u:number)=>side*(edge(u).x-s.pickup.x)
 const height=(u:number)=>edge(u).y-s.pickup.y
 return {side,edge,at,line,height}
}
function make(s:EndlessStage,branch:'safe'|'stunt',id:string,name:string,kind:Feature['kind'],points:number,width:number){
 const f:Feature={id:'endless/'+s.index+'/vertical/'+id,name,kind,points,from:branch,width,guide:[],decks:[],boxes:[],clear:[]}
 const {at,side,edge,line,height}=road(s,branch)
 const surface:Surface=s.theme==='city'?'asphalt':s.theme
 function mesh(role:Deck['role'],color?:number,visualOnly=false){
  const deck:Deck={role,color,surface,visualOnly,points:[]}
  f.decks.push(deck)
  return (a:V,b:V,c:V,d:V)=>{
   if(side>0)deck.points.push(a,b,d,a,d,c)
   else deck.points.push(a,d,b,a,c,d)
  }
 }
 const point=(m:Strip,t=0,rise=0)=>at(m.u,m.x+m.w*t,m.y+rise)
 const paint=mesh('paint',branch==='safe'?0x8ae2ff:0xffce42,true)
 function strip(samples:Strip[],role:Deck['role'],color?:number,gap?:(u:number)=>boolean){
  const pave=mesh(role,color)
  const apron=mesh('wall',0x677177,true)
  for(let i=1;i<samples.length;i++){
   const a=samples[i-1],b=samples[i]
   if(gap?.(a.u))continue
   pave(point(a,-1),point(a,1),point(b,-1),point(b,1))
   for(const k of [-1,1]){
    paint(point(a,.83*k-.01,.027),point(a,.83*k+.01,.027),point(b,.83*k-.01,.027),point(b,.83*k+.01,.027))
    apron(point(a,k,-.52),point(a,k),point(b,k,-.52),point(b,k))
   }
  }
 }
 return {f,at,side,edge,line,height,mesh,point,strip}
}

// A hotel service driveway stays on the bluff while the bus road folds
// toward the valley. Its upturned exit points directly at the hotel court.
function destination(s:EndlessStage){
 const {f,at,side,edge,line,height,mesh,point,strip}=make(s,'stunt','destination','Valet express','jump',225,12)
 const goal=s.routes.find(r=>r.risk==='stunt')!.destination
 const aim=side*(goal.x-s.pickup.x)
 const x0=Math.min(aim+1,line(588)-3)
 const x1=Math.max(aim,line(666)+5)
 const start=height(588),end=-93.5
 const span=78
 const steps:Strip[]=[]
 const apron=mesh('concrete',0x9e998d)
 let before:Strip|undefined
 for(let u=588;u<=696;u+=3){
  const t=clamp((u-588)/span)
  const x=lerp(x0,x1,smooth(t))
  const y=hermite(start,end,t,-.135*span,.091*span)
  const p={u,x,y,w:6}
  if(u<=666)steps.push(p)
  const outside=Math.max(x+8,line(u)+.75)
  const under={u,x:outside,y:height(u)-.26,w:0}
  if(before)apron(edge(before.u),point(before),edge(u),point(under))
  before=under
  if(u%6===0){
   f.clear!.push({p:edge(u),r:6.3})
   f.guide.push(at(u,x,u<=666?y:lerp(y,-102,(u-666)/30)))
  }
 }
 strip(steps,'paving',0x6a6a68)
 // High-contrast checkers mark the hotel porte-cochère shortcut. The
 // physical edge is flush with the last row, even on mirrored streets.
 const tile=mesh('paint',0xffdf74,true),ink=mesh('paint',0x222e37,true)
 for(const m of steps){
  if(m.u<621)continue
  const i=(m.u-588)/3
  const prev=steps[i-1]
  const edging=(t:number,h:number)=>point(m,t,h)
  if(i%2===0)for(const k of [-1,1]){
   tile(point(prev,k*.67,.043),point(prev,k*.59,.043),edging(k*.19,.043),edging(k*.11,.043))
  }
  if(i%3===0&&m.u<666)for(const k of [-1,1]){
   f.boxes!.push({p:edging(k*.968,.46),size:v(.17,.92,.17),color:0xe9a13f})
   f.boxes!.push({p:edging(k*.968,.78),size:v(.185,.13,.185),color:0xffedbb})
  }
  if(m.u!==666)continue
  for(let n=0;n<4;n++)for(let j=-8;j<8;j++){
   const t=(n+j)%2?tile:ink
   const sample=(col:number,row:number)=>{
    const q=point(prev,col/8,.041),r=edging(col/8,.041)
    return v(lerp(q.x,r.x,row/4),lerp(q.y,r.y,row/4),lerp(q.z,r.z,row/4))
   }
   t(sample(j,n),sample(j+1,n),sample(j,n+1),sample(j+1,n+1))
  }
 }
 f.launch=point(steps.at(-1)!)
 f.landing=at(699,aim,-102)
 return f
}

// An optional upper street rides the outer hillside. The ribbon runs
// continuously between modules. Downhill coordinates mirror as a unit.
function terraces(s:EndlessStage){
 const split=make(s,'safe','split','Upper Esplanade','split',90,15)
 const roof=make(s,'safe','roof','Sunset Parking','roof',150,15)
 const cut=make(s,'safe','switchback','Garden shortcut','cut',180,15)
 const stair=make(s,'safe','stairs','The Steps','stairs',125,15)
 const slide=make(s,'safe','slide','Fault Line','slide',155,15)
 const {line,height,side,at}=split
 const cold=s.theme==='snow'
 const lighter=cold?0xe0eff7:s.theme==='dirt'?0xbd8461:0xa79b88
 const accent=cold?0xc73728:s.index%2?0xf7b52a:0x49afd2
 const climb=Math.max(...Array.from({length:20},(_,i)=>line(300+6*i)))+19
 const peak=Math.max(...Array.from({length:18},(_,i)=>line(534+6*i)))+15
 const nudge=4*Math.sin(s.index*4.2+(cold?22:1))
 const anchors=[
  [144,line(144)+.5,height(144),.8,.0],
  [180,line(180)+16,-15.6,.66,.094],
  [234,Math.max(line(234)+27,climb-52),-14.8,.62,-.035],
  [300,climb-4,-23,.31,-.14],
  [342,climb+4,-27,.02,-.08],
  [396,climb-1,-36,-.14,-.08],
  [438,Math.max(line(438)+24,climb-12),-39,.06,-.055],
  [504,peak-15,-49,.47,-.12],
  [540,peak-3,-54,.19,-.32],
  [588,peak+3,-75,.02,-.2],
  [624,peak+1,-85,-.18,-.24],
  [660,line(660)+.5,height(660),-.4,-.18],
 ]
 function center(u:number){
  let j=1
  while(j<anchors.length-1&&anchors[j][0]<u)j++
  const a=anchors[j-1],b=anchors[j],length=b[0]-a[0],t=(u-a[0])/length
  const pick=(i:number)=>hermite(a[i],b[i],t,length*a[i+2],length*b[i+2])
  const apron=smooth((u-144)/36)*smooth((660-u)/36)
  const x=Math.max(pick(1),line(u)+.45+12*apron)
  let y=pick(2)
  // Near level cross-streets divide steeper downhill blocks. Smooth
  // the grade through the knuckles, leaving the car free to unload.
  if(u>=438&&u<=504){
   const f=(u-438)/66
   y=-39-5*(smooth((f-.035)/.395)+smooth((f-.525)/.42))
  }
  if(u>=504&&u<=522)y=-49+1.1*smooth((u-504)/18)
  if(u>=543&&u<=588)y=hermite(-60,-75,(u-543)/45,-16,-8)
  if(u>=588&&u<=624)y=-75-10*smooth((u-589)/33)
  y=lerp(height(u),y,apron)
  return {x,y,u,w:Math.min(9.5,6.9+.058*Math.abs(x-line(u)))+5*smooth((u-168)/18)*smooth((276-u)/30)}
 }
 type Module=ReturnType<typeof make>
 function furnishing(m:Module,p:V,size:V,color:number,yaw=0,pitch=0,solid=false){
  m.f.boxes!.push({p,size,color,yaw,pitch})
  if(solid){
   const a=Math.sin(yaw/2),b=Math.cos(yaw/2),c=Math.sin(pitch/2),d=Math.cos(pitch/2)
   m.f.solids??=[]
   m.f.solids.push({id:m.f.id+'/post/'+m.f.solids.length,p,size,kind:'wall',family:'terrace',q:{x:b*c,y:a*d,z:-a*c,w:b*d}})
  }
 }
 // Stratified rings keep rock faces and broadleaf silhouettes irregular
 // without adding colliders on a drivable shoulder.
 const boulders=new Map<string,V[]>()
 function clump(m:Module,p:V,r:V,color:number,seed:number){
  const k=m.f.kind+'/'+color
  if(!boulders.has(k)){
   const points:V[]=[]
   boulders.set(k,points)
   m.f.decks.push({points,role:'wall',visualOnly:true,color})
  }
  const points=boulders.get(k)!
  const ring=(h:number,radius:number)=>Array.from({length:7},(_,i)=>{
   const a=seed+i*Math.PI*2/7+h*.45
   const rr=radius*(1+.14*Math.sin(seed+3.3*i))
   return v(p.x+r.x*rr*Math.cos(a),p.y+r.y*(h+.13*Math.sin(a*2+seed)),p.z+r.z*rr*Math.sin(a))
  })
  const lo=ring(-.66,.61),mid=ring(.03,1),hi=ring(.57,.68)
  for(let i=0;i<7;i++){
   const n=(i+1)%7
   for(const [a,b] of [[lo,mid],[mid,hi]])points.push(a[i],b[i],b[n],a[i],b[n],a[n])
   points.push(hi[i],v(p.x,p.y+r.y,p.z),hi[n],lo[n],v(p.x,p.y-r.y,p.z),lo[i])
  }
 }
 const list=[split,roof,cut,stair,slide]
 const modules:[Module,number,number][]=[[split,144,180],[roof,180,300],[cut,300,438],[stair,438,504],[slide,504,660]]
 for(const [unit,a,b] of modules){
  const section:Strip[]=[]
  const verge=unit.mesh('grass',cold?0xc9d7e1:0x7c9257)
  const deck=unit.mesh('concrete',lighter)
  const rim=unit.mesh('wall',0x626666)
  const lip=unit.mesh('wall',lighter)
  const cap=unit.mesh('wall',accent,true)
  const bypass=unit.mesh('dirt',cold?0xe8f3f7:0xa97448)
  const hole=(u:number)=>u>=522&&u<543
  for(let u=a;u<=b;u+=3){
   const p=center(u)
   if(u%6===0){
    unit.f.guide.push(unit.point(p))
    if(u<=246||u>=546)unit.f.clear!.push({p:unit.edge(u),r:5})
   }
   section.push(p)
   if(u===a)continue
   const prev=section[section.length-2]
   const inner=(p:Strip)=>unit.point(p,-1)
   const outer=(p:Strip)=>unit.point(p,1)
   const pad=(p:Strip)=>at(p.u,p.x+p.w+3,p.y-.05)
   const floor=(p:Strip)=>at(p.u,p.x+p.w+3,Math.min(p.y-6,height(p.u)-2))
   const arc=(p:Strip)=>at(p.u,Math.min(line(p.u)-.04,p.x-p.w-.05),height(p.u)-.09)
   const landing=(p:Strip,k:number)=>unit.point(p,k,-(p.u===522?3.8:Math.max(0,p.y-lerp(-51.7,-60,(p.u-522)/21))))
   if(hole(prev.u)){
    // A gravel maintenance bed below the broken pavement catches
    // under-jumps. The far edge meets the receiving street flush.
    bypass(landing(prev,-1.14),landing(prev,1.14),landing(p,-1.14),landing(p,1.14))
    continue
   }
   const apron=prev.u<=186||prev.u>=615?deck:verge
   if(prev.x-prev.w>line(prev.u)||p.x-p.w>line(u)){
    apron(arc(prev),inner(prev),arc(p),inner(p))
   }
   deck(outer(prev),pad(prev),outer(p),pad(p))
   rim(pad(prev),floor(prev),pad(p),floor(p))
   if(unit!==cut&&u>156&&u<651){
    const corner=(m:Strip,h:number)=>at(m.u,m.x+m.w+2.4,m.y+h)
    const back=(m:Strip,h:number)=>at(m.u,m.x+m.w+2.85,m.y+h)
    lip(corner(prev,.86),corner(prev,-.07),corner(p,.86),corner(p,-.07))
    lip(corner(prev,.86),back(prev,.86),corner(p,.86),back(p,.86))
    cap(corner(prev,.87),back(prev,.87),corner(p,.87),back(p,.87))
   }
  }
  unit.strip(section,unit===roof?'roof':'paving',unit===roof?0x8a8880:undefined,hole)
 }
 // Garage columns, slit skylights, luminous wayfinding and parked cars
 // share a local frame perpendicular to the current driving tangent.
 const steel=0x324456,slate=0x576976,glass=0x1b3444,ivory=0xfff4d9
 const paints=[0xd26141,0x36867c,0xcbb26c,0x6895b4,0xd3d2c9,0x575a64,0x973c41]
 function garageFrame(u:number){
  const p=center(u),ahead=center(u+1.5),behind=center(u-1.5)
  const dx=side*(ahead.x-behind.x),dy=ahead.y-behind.y
  const yaw=-Math.atan2(dx,3),grade=Math.atan2(dy,Math.hypot(dx,3))
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  const base=roof.point(p)
  const pos=(l:number,h:number,t=0)=>v(base.x+l*cos-t*sin,base.y+h+t*Math.tan(grade),base.z-l*sin-t*cos)
  function part(l:number,h:number,t:number,w:number,y:number,d:number,color:number,extraYaw=0){
   const box={p:pos(l,h,t),size:v(w,y,d),color,yaw:yaw+extraYaw,pitch:grade}
   roof.f.boxes!.push(box)
  }
  return {part,yaw,pos,p}
 }
 function parked(u:number,k:number,i:number){
  const {part,pos,yaw}=garageFrame(u)
  const paint=paints[(i+s.index*13)%paints.length],style=(i+3*s.index)%4
  const van=style===0,wagon=style===1,coupe=style===2
  const x=k*7.18,h=van?1.65:wagon?1.5:coupe?1.195:1.37
  // Half the bays are backed into. Keep the same physical rectangle.
  const sign=k
  if((i+s.index)%3===0)k=-k
  // Parked cars face the lane, with beveled sills, a swept cabin,
  // floating trim, glasshouse and ten-sided wheel / hub rings.
  function hull(levels:number[][],color:number){
   const points:V[]=[]
   roof.f.decks.push({points,color,role:'wall',visualOnly:true})
   const layers=levels.map(([y,l,w,offset,corner])=>{
    const c=x+k*offset
    return [[-l+corner,w],[l-corner,w],[l,w-corner],[l,-w+corner],[l-corner,-w],[-l+corner,-w],[-l,-w+corner],[-l,w-corner]].map(([r,t])=>pos(c+r,y,-t))
   })
   for(let n=1;n<layers.length;n++)for(let j=0;j<8;j++){
    const next=(j+1)%8,a=layers[n-1],b=layers[n]
    points.push(a[j],a[next],b[j],a[next],b[next],b[j])
   }
   const top=layers.at(-1)!
   for(let j=1;j<7;j++)points.push(top[0],top[j],top[j+1])
  }
  hull([[.18,1.99,.84,0,.16],[.34,2.12,.935,0,.17]],steel)
  hull([[.34,2.13,.94,0,.15],[.68,2.12,.93,0,.19],[.85,2.01,.89,.035,.24],[.89,1.72,.88,.18,.24]],paint)
  const glassLength=van?1.78:wagon?1.61:coupe?1.32:1.47,shade=van?1.31:wagon?1.21:coupe?.73:.88
  const low=van?.11:wagon?.28:coupe?.32:.12,high=van?.18:wagon?.52:coupe?.49:.28
  hull([[.88,glassLength,.84,low,.135],[h,shade,.74,high,.17]],0x132433)
  hull([[h,shade+.05,.77,high,.16],[h+.095,shade-.02,.7,high,.19]],paint)
  const pane:V[]=[],shine:V[]=[],columns:V[]=[]
  for(const [points,color] of [[pane,0x385b6b],[shine,0x6b8a8d],[columns,paint]] as const)
   roof.f.decks.push({points,color,role:'wall',visualOnly:true})
  for(const t of [-1,1]){
   function panel(dst:V[],a:number,b:number,c:number,d:number,bottom:number,top:number,offset=0){
    const p=(u:number,v:number)=>pos(x+u*k,lerp(.885,h,v),t*(lerp(.846,.747,v)+offset))
    const row=[p(a,bottom),p(b,bottom),p(c,top),p(d,top)]
    if(k*t>0)row.reverse()
    dst.push(row[0],row[1],row[2],row[0],row[2],row[3])
   }
   const frames=[
    [low-glassLength+.15,high-shade+.15],
    [coupe?.67:.05,coupe?.81:.21],
    ...(van||wagon?[[1.08,1.04]]:[]),
    [low+glassLength-.15,high+shade-.15]]
   for(let j=0;j<frames.length-1;j++){
    const [a,b]=frames[j],[c,d]=frames[j+1]
    panel(pane,a+.055,c-.055,d-.055,b+.055,.045,.95)
    panel(shine,a*.34+b*.66+.062,c*.34+d*.66-.062,d-.061,b+.061,.69,.93,.005)
    panel(columns,a-.045,a+.045,b+.045,b-.045,0,1,.02)
   }
   panel(columns,low+glassLength-.22,low+glassLength-.03,high+shade-.04,high+shade-.26,0,1,.02)
   part(x+k*.27,.84,t*.891,.27,.052,.04,ivory)
   part(x-k*.63,1.01,t*1.03,.273,.122,.17,paint)
   part(x-k*.49,1.01,t*1.03,.019,.08,.14,glass)
   part(x,.31,t*.924,2.03,.14,.105,coupe?0x142534:paint)
   if(van||wagon)part(x+k*high,h+.156,t*.57,shade*1.8,.093,.12,steel)
   if(coupe)part(x+k*1.76,1.04,t*.48,.116,.36,.084,steel)
  }
  if(coupe)part(x+k*1.76,1.22,0,.33,.089,1.87,paint)
  if(van){
   part(x+k*1.73,1.19,0,.16,.47,1.48,paint)
   part(x+k*1.83,1.15,0,.06,.12,1.53,0x942724)
  }
  // A second pane with a pale upper band catches the bright roof edge.
  for(const d of [-1,1]){
   const across=(j:number,t:number)=>pos(x+k*(lerp(low+d*glassLength,high+d*shade,j)+.008*d),lerp(.89,h,j),t*lerp(.69,.57,j))
   for(const [points,a,b] of [[pane,.035,.73],[shine,.73,.91],[columns,.91,.998]] as const){
    const row=[across(a,-1),across(a,1),across(b,1),across(b,-1)]
    if(d*k<0)row.reverse()
    points.push(row[0],row[1],row[2],row[0],row[2],row[3])
   }
   const flick=x+k*(lerp(low+d*glassLength,high+d*shade,.1)+.033*d)
   part(flick,lerp(.89,h,.1),0,.054,.044,1.075,0x152434,.045)
  }
  for(const r of [-1,1]){
   part(x+k*2.119,.62,r*.591,.066,.241,.383,0x9b1836)
   part(x+k*2.157,.642,r*.594,.033,.081,.32,0xff5341)
   part(x+k*2.162,.55,r*.461,.042,.064,.093,0xffebce)
   part(x+k*2.164,.47,r*.733,.021,.097,.105,0xde5312)
  }
  part(x+k*2.117,.63,0,.042,.072,1.38,0xac221d)
  part(x+k*2.13,.48,0,.035,.137,.32,ivory)
  part(x-k*2.12,.73,0,.03,.029,1.4,0xadc3cc)
  const tire:V[]=[],hub:V[]=[]
  roof.f.decks.push({points:tire,role:'wall',color:0x15191d,visualOnly:true},{points:hub,role:'wall',color:0xb3c7cd,visualOnly:true})
  for(const r of [-1,1]){
   part(x,.87,r*.876,2.88,.055,.043,0xe7dac7)
   part(x-k*.77,.93,r*.974,.29,.13,.24,paint)
   part(x-k*2.105,.63,r*.58,.08,.16,.406,ivory)
   part(x-k*2.11,.63,r*.793,.064,.13,.064,0xff982a)
   part(x+k*2.088,.65,r*.61,.08,.22,.39,0xba3934)
   for(const t of [-1,1]){
    const ring=(j:number,z:number,radius:number)=>{
     const a=j*Math.PI*.2*t
     return pos(x+r*1.32+Math.cos(a)*radius,.345+radius*Math.sin(a),t*z)
    }
    for(let j=0;j<10;j++){
     const a=ring(j,.981,.342),b=ring(j+1,.981,.342),c=ring(j,.73,.342),d=ring(j+1,.73,.342)
     tire.push(a,b,c,c,b,d,a,ring(j,.981,0),b)
     const rim=(a:number,d:number)=>ring(a,1.004,d)
     hub.push(rim(j,.246),rim(j,.214),rim(j+1,.246),rim(j+1,.246),rim(j,.214),rim(j+1,.214))
     tire.push(ring(j,.996,.219),ring(j,.996,0),ring(j+1,.996,.219))
     if(j%2||wagon)hub.push(rim(j,.23),rim(j,.04),rim(j+.63,.23))
     hub.push(rim(j,.078),rim(j,0),rim(j+1,.078))
     if((j<5&&t===1)||(j>=5&&t===-1))columns.push(ring(j,.991,.394),ring(j,.991,.35),ring(j+1,.991,.394),ring(j+1,.991,.394),ring(j,.991,.35),ring(j+1,.991,.35))
    }
   }
  }
  part(x-k*2.107,.52,0,.085,.225,.73,glass)
  part(x-k*2.16,.47,0,.04,.15,.42,0xe5ce9c)
  const id=roof.f.id+'/parked/'+u+'/'+sign
  const a=Math.sin(yaw/2),b=Math.cos(yaw/2)
  roof.f.solids!.push({id,p:pos(x,van?.78:.635),size:v(4.18,van?1.56:1.27,1.9),kind:'wall',family:'terrace',q:{x:0,y:a,z:0,w:b}})
 }
 for(let u=186;u<=246;u+=6){
  const {pos,part,yaw}=garageFrame(u)
  const slot=(u-186)/6
  const end=u===186||u===246
  const tint=slot<5?accent:0xf6a444
  for(const k of [-1,1]){
   const support=9.78*k
   furnishing(roof,pos(support,2.56),v(.79,5.2,.83),lighter,yaw,0,true)
   part(k*4.42,.075,0,.14,.045,8,tint)
   part(k*7.1,.1,0,5.2,.035,.11,ivory)
   if(slot===0)part(k*7.1,.1,3.51,5.2,.035,.11,ivory)
   if(!end){
    const j=2*slot+(k>0?1:0)
    if((j+s.index)%5!==2)parked(u+2.92,k,j)
    for(let i=0;i<3;i++){
     part(k*10.42,1.16+i*.54,0,.11,.24,8.7,steel)
    }
   }
  }
 }
 for(let u=252;u<300;u+=6){
  const {part}=garageFrame(u)
  // Repeating floor markings and arrow pairs along the public deck.
  if(u%12===0){
   part(0,.065,0,.365,.033,3.46,ivory)
   for(const side of [-1,1])part(side*.445,.067,1.31,.35,.036,1.55,ivory,side*.72)
  }
  for(const k of [-1,1]){
   part(k*5.36,.1,0,3.96,.03,.135,0xffeed8)
   part(k*6.6,-3.5,0,1.2,6.55,1.35,0x767986)
   for(let h=1;h<=3;h++)part(k*6.6,-h*2+.2,0,.6,.48,10.2,h===1?accent:0xb7b7ac)
  }
 }
 // Service streets crossing each terrace are marked by walk bars, stop
 // lines and a pair of lanterns. Sample real cuts to keep markings flush
 // where the street pitches away into the next flight.
 for(const u of [438,471,504,588,624]){
  const unit=u<=504?stair:slide
  const m=center(u),q=center(u+3)
  const bars=unit.mesh('paint',0xe2dfcb,true)
  for(let j=-6;j<=6;j++){
   const atLine=(p:Strip,t:number)=>at(p.u,p.x+t,p.y+.024)
   const a=j*.86
   bars(atLine(m,a-.24),atLine(m,a+.24),atLine(q,a-.24),atLine(q,a+.24))
  }
  const k=m.w+1.76
  const post=(h:number,x=0)=>at(u,m.x+k+x,m.y+h)
  furnishing(unit,post(.58),v(.62,1.15,.62),steel)
  furnishing(unit,post(2.91),v(.18,4.52,.18),slate)
  furnishing(unit,post(5.06,-.91),v(2.2,.16,.21),steel)
  furnishing(unit,post(4.98,-1.88),v(1.06,.24,.53),slate)
  furnishing(unit,post(4.81,-1.88),v(.89,.12,.49),ivory)
  furnishing(unit,post(3.48,-.55),v(1.57,.52,.14),0x126554)
  furnishing(unit,post(3.45,-.55),v(1.27,.12,.161),ivory)
  const sign=post(2.44)
  furnishing(unit,sign,v(1.09,1.09,.14),0xe4af36,0,0)
  for(const j of [-1,1])furnishing(unit,post(2.44+j*.124,-.18*j),v(.34,.25,.158),steel)
 }
 // Repeated taper marks and a painted sawtooth edge identify the
 // failure before the driver crests it. No collision for paint chips.
 for(let u=510;u<522;u+=3){
  const p=center(u),q=center(u+3)
  const paint=slide.mesh('paint',0xf3b44b,true)
  const stripe=(x:number,t:number)=>at(u+t*3,lerp(p.x,q.x,t)+x,lerp(p.y,q.y,t)+.062)
  for(const k of [-1,1]){
   const end=k*(p.w-.6)
   paint(stripe(end,.12),stripe(end,.32),stripe(k*3.5,.45),stripe(k*3.5,.65))
  }
  if(u===519){
   const hazard=slide.mesh('paint',0x28303a,true)
   for(let j=-10;j<10;j++){
    const tint=j%2?paint:hazard
    const x=j*.775
    tint(stripe(x,.69),stripe(x+.78,.69),stripe(x+.36,.98),stripe(x+1.14,.98))
   }
  }
 }
 for(const u of [513,519,546,552,558]){
  const p=center(u)
  for(const k of [-1,1]){
   const x=p.x+k*(p.w+.38)
   for(let i=0;i<3;i++){
    const a=i===1?.43:.59
    furnishing(slide,at(u,x,.34+i*.4+p.y),v(a,.4,a),i===1?ivory:0xf08537)
   }
   furnishing(slide,at(u,x,p.y+.07),v(.84,.15,.84),0x202c32)
   if(u===519){
    furnishing(slide,at(u,x,p.y+1.81),v(.18,1.28,.19),steel)
    furnishing(slide,at(u,x,p.y+2.42),v(1.7,1.5,.18),0xf7a22d)
    for(let a=0;a<3;a++)furnishing(slide,at(u-.13,x+(-.4+.4*a)*k,p.y+2.73-.29*a),v(.44,.26,.11),steel)
   }
  }
 }
 // Exposed retaining masonry and alternating hazard strips outline the
 // torn ends. Keep rubble out of the recoverable gravel chute.
 for(const u of [522,543]){
  const p=center(u)
  for(let i=-7;i<=7;i++){
   const x=p.x+i*p.w/7.5
   const drop=1.2+.53*Math.cos(i*3+s.index)
   furnishing(slide,at(u,x,p.y-drop/2-.06),v(p.w/7.45,drop,.51),i%2?slate:0x747a7c)
   furnishing(slide,at(u,x,p.y-.12),v(p.w/7.45,.19,.54),i%2?0xebae35:0x1c2224)
  }
  for(const side of [-1,1]){
   const shoulder=p.x+side*(p.w+1.6)
   for(let j=0;j<7;j++){
    const size=1.08+.48*Math.sin(j*2.69+u+s.index)
    const y=side*j*.31
    clump(slide,at(u+(u===522?1:-1)*j*.94,shoulder+Math.cos(j),p.y-1.52-y),v(size*1.4,size,size*1.1),cold?0xc7d9dc:j%2?0x958a7b:0x786858,j+side)
   }
   furnishing(slide,at(u,shoulder,p.y+.84),v(.24,1.68,.26),0xb63c22)
   furnishing(slide,at(u,shoulder,p.y+1.48),v(.3,.24,.3),0xffd168)
  }
 }
 for(let u=522;u<543;u+=3){
  const m=center(u),y=lerp(-51.7,-60,(u-522)/21)
  for(const k of [-1,1]){
   for(let j=0;j<8;j++){
    const seed=u*17+j*4.33+s.index*.536
    const t=1.27+.26*Math.cos(seed)
    const r=.62+.31*Math.sin(seed*4)
    clump(slide,at(u+.72*j*.46,m.x+k*m.w*t,y-.86),v(1.5*r,r,1.38*r),cold?0xebeff6:j%2?0xa79a8c:0x615754,seed)
   }
  }
  for(let j=0;j<14;j++){
   const n=3.5*j+u*.53,w=.24+.09*Math.sin(n*3)
   clump(slide,at(u,m.x+Math.sin(n)*m.w,y-.046),v(w,.081,w*1.46),cold?0xcfdde3:j%2?0x95816a:0x95896e,n)
  }
 }
 // A strip of drainage pavers runs along the upper retaining bank.
 // Place stone and scree directly on the graded verge triangle.
 for(let u=552;u<615;u+=3){
  const p=center(u),q=center(u+3)
  const section=(p:Strip,t:number)=>at(p.u,lerp(line(p.u),p.x-p.w,t),lerp(height(p.u)-.09,p.y,t)+.036)
  const gravel=slide.mesh('grass',u%6?0x8a8b60:0x75805a,true)
  const drain=slide.mesh('curb',0x525c5e,true)
  gravel(section(p,.06),section(p,.88),section(q,.06),section(q,.88))
  drain(section(p,.91),section(p,.96),section(q,.91),section(q,.96))
  for(let i=0;i<6;i++){
   const n=s.index*.193+u*5+i*31.8
   const x=section(p,.5+.38*Math.cos(n)),r=.09+.09*(1+Math.sin(n))
   clump(slide,x,v(r*1.25,r*.61,r),i%3===0?0xab946e:0x74725e,n)
  }
 }
 // The full-length public road winds out around two terraced gardens.
 // The straight grade is narrower and removes both bends.
 const loop:Strip[]=[]
 const barrier=cut.mesh('wall',lighter)
 const stripe=cut.mesh('paint',accent,true)
 const grass=cut.mesh('grass',cold?0xbcd6eb:0x5a824c)
 const space=(m:Strip)=>cut.point(m,1)
 const garden=(m:Strip)=>cut.point(m,-1)
 for(let u=300;u<=438;u+=3){
  const p=center(u)
  const a=(u-300)/138
  const offset=(38+nudge)*Math.sin(a*Math.PI)**2+8*Math.sin(a*Math.PI*4)*Math.sin(a*Math.PI)**2
  const q={...p,x:p.x+offset,y:p.y+2.6*Math.sin(a*2*Math.PI)*Math.sin(a*Math.PI),w:8}
  const back=loop.at(-1)
  if(back&&offset>p.w+8&&back.x-back.w>center(u-3).x+center(u-3).w){
   grass(space(center(u-3)),garden(back),space(p),garden(q))
  }
  if(back){
   const outside=(m:Strip,t:number,h:number)=>at(m.u,m.x+m.w+t,m.y+h)
   barrier(outside(back,2.4,.85),outside(back,2.4,-.05),outside(q,2.4,.85),outside(q,2.4,-.05))
   stripe(outside(back,2.4,.85),outside(back,2.9,.85),outside(q,2.4,.85),outside(q,2.9,.85))
  }
  loop.push(q)
 }
 cut.strip(loop,'paving',0x777673)
 // Formal gardens between the retaining bends. The broad street carries
 // alternating bollards to distinguish it from the shorter garden path.
 for(let j=6;j<loop.length-6;j+=2){
  const p=loop[j],q=center(p.u)
  const gap=p.x-q.x-q.w-p.w
  if(gap>6){
   const x=(p.x-p.w+q.x+q.w)*.5,y=(q.y+p.y)*.5
   const h=2.47+.7*Math.sin(p.u+s.index)
   const dx=(gap-5)*.31*Math.cos(j*4.31)
   for(let i=0;i<5;i++){
    const n=i*1.68+j*.71
    const r=1.1+.53*Math.sin(n*4)
    clump(cut,at(p.u+1.7*Math.sin(n),x+1.6*Math.cos(n),y+.27),v(r+.45,r*.67,r),i%2?0x6b8b32:0x476b3e,n)
   }
   if(j%8!==0){
    const x0=x+dx,z=p.u+Math.sin(j*3.1)*2.4
    furnishing(cut,at(z,x0,y+1.27),v(.29,2.44,.26),0x6d4736)
    for(let i=0;i<4;i++){
     const n=i*2.11+j*.91
     const r=1.34+.36*Math.cos(n)-.1*i
     clump(cut,at(z+Math.sin(n)*.74,x0+Math.cos(n)*.71,y+h+i*.48),v(r,1.06*r,r*.89),cold&&i===3?0xe7f0f1:[0x275747,0x417754,0x527c43,0x75a151][i],n)
    }
   }
  }
  const x=p.x+p.w+2.36
  furnishing(cut,at(p.u,x,p.y+.93),v(.34,1.8,.34),slate)
  furnishing(cut,at(p.u,x,p.y+1.44),v(.36,.38,.36),ivory)
 }
 slide.f.launch=slide.point(center(522))
 slide.f.landing=slide.point(center(558))
 stair.f.launch=stair.point(center(444))
 stair.f.landing=stair.point(center(468))
 return list.map(unit=>unit.f)
}
export function vertical(s:EndlessStage):Feature[]{
 return [destination(s),...terraces(s)]
}
