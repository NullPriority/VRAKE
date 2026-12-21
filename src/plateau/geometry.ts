import type {EndlessStage} from '../world/endless'
import type {DistrictTheme,V} from '../contracts'
import type {Feature,Road} from '../urban/types'
import {join} from './geo/junctions'
import {alignStreets,blocks} from './geo/avenues'
import {bakeSteps} from './geo/ribbon'

export type Section={p:V;right:V;width:number;drive:number;s:number;leftWall:boolean;rightWall:boolean;shop:boolean;gap?:boolean;median?:number;span?:number;arch?:number;apex?:number;flare?:number;curb?:number;edgeCurb?:[number,number];taper?:number;rise?:[number,number]}
export type PlateauRoad=Feature & {junction?:{start:boolean;offsets:number[];half:number;run:number};lawns?:[V,V,V,V,boolean,boolean][];plantings?:{p:V;side:number}[];sections:Section[];branch:'shared'|Road;type:'start'|'finish'|'out'|'main'|'cut'|'cross'}
type Point=[number,number]
const length=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const smooth=(u:number)=>Math.max(0,Math.min(1,u))**2*(3-2*Math.max(0,Math.min(1,u)))
const mix=(a:Point,b:Point,u:number):Point=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u)]
type Key=[number,number,number?]
function curve(...keys:Key[]){
 return (u:number)=>{
  let i=1
  while(i<keys.length-1&&keys[i][0]<u)i++
  const [s,x,m=0]=keys[i-1],[t,y,n=0]=keys[i]
  const f=Math.min(1,Math.max(0,(u-s)/(t-s)))
  return lerp(x,y,smooth(f))+f*(1-f)*(t-s)*(m*(1-f)-n*f)
 }
}
class Path{
 path:Point[]
 constructor(x:number,z:number){this.path=[[x,z]]}
 line(x:number,z:number){
  const a=this.path.at(-1)!,b:Point=[x,z],n=Math.ceil(length(a,b)/3)
  for(let i=1;i<=n;i++)this.path.push(mix(a,b,i/n))
  return this
 }
 turn(x1:number,z1:number,x2:number,z2:number,x3:number,z3:number){
  const a=this.path.at(-1)!,b:Point=[x1,z1],c:Point=[x2,z2],d:Point=[x3,z3]
  const n=Math.ceil((length(a,b)+length(b,c)+length(c,d))/3)
  for(let i=1;i<=n;i++){
   const t=i/n,bc=mix(b,c,t)
   this.path.push(mix(mix(mix(a,b,t),bc,t),mix(bc,mix(c,d,t),t),t))
  }
  return this
 }
 // Exact half-circle with horizontal tangent at the crown. The return
 // street faces up-valley and continues dropping across the contour.
 hairpin(radius:number,forward:number){
  const [x,z]=this.path.at(-1)!,n=Math.ceil(radius*Math.PI/2.5)
  for(let i=1;i<=n;i++){
   const t=Math.PI*i/n
   this.path.push([x+radius*(1-Math.cos(t)),z+forward*radius*Math.sin(t)])
  }
  return this
 }
}
function distances(points:Point[]){
 const metres=[0]
 for(let i=1;i<points.length;i++)metres.push(metres[i-1]+length(points[i],points[i-1]))
 return metres
}
const areas=['Laguna Court','Fern Terrace','Republic Square','Station Gardens','Chinatown Plaza','Vista Club','Orchard Landing','Marina Steps']
const titles=['Bayward','Glass Hill','The Narrows','Beacon Cove','Lion Rock','Twin Peaks']
const risks:Road[]=['safe','fast','stunt']
const v=(x:number,y:number,z:number)=>({x,y,z})

// Independently address slots instead of drawing from a single stream.
// Adding a piece on one street won't change the sockets on another.
function choices(seed:number,index:number,theme:DistrictTheme){
 const key=Math.imul(index+1,0x9e3779b9)^seed^(theme==='snow'?38491:theme==='dirt'?72171:0)
 return (slot:number,n:number)=>{
  let h=key^Math.imul(slot+1,0x846ca68b)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)%n
 }
}
// Every ordinary lane-change piece leaves facing down the valley, with
// exactly the same tangent as the next piece. No duplicated seam points.
function weave(p:Path,end:number,x:number){
 const [a,b]=p.path.at(-1)!,d=(end-b)*.44
 return p.turn(a,b+d,x,end-d,x,end)
}
function bends(p:Path,end:number,targets:number[]){
 const start=p.path.at(-1)![1]
 targets.forEach((x,i)=>weave(p,lerp(start,end,(i+1)/targets.length),x))
}
// Three individual 124 m blocks. A late lane swap can now come immediately
// after a fast boulevard, a serpentine pair or a short triple chicane.
function spine(p:Path,choice:ReturnType<typeof choices>){
 for(let i=0;i<3;i++){
  const x=p.path.at(-1)![0],end=108+(i+1)*124
  const k=choice(20+i,2)?1:-1,finish=i===2?0:k*choice(23+i,10)
  const pattern=choice(30+i,4)
  if(pattern===0)weave(p,end,finish)
  if(pattern===1)bends(p,end,[k*(23+choice(34+i,10)),finish])
  if(pattern===2)bends(p,end,[k*10,-k*10,finish])
  if(pattern===3){
   p.line(x,end-92)
   bends(p,end,[k*17,finish])
  }
 }
}
function cliff(p:Path,choice:ReturnType<typeof choices>){
 for(let i=0;i<2;i++){
  const [x,t]=p.path.at(-1)!,end=t+138,k=x>160?-1:1
  const pattern=choice(50+i,5)
  if(pattern===0||pattern===1){
   // Two opposed semicircles with a short or a long reverse straight.
   const r=21+choice(55+i,6),hi=pattern===0?87:102,lo=pattern===0?52:37
   const unit=new Path(0,t).line(0,t+hi).hairpin(r,1).line(2*r,t+lo).hairpin(r,-1).line(4*r,end)
   p.path.push(...unit.path.slice(1).map(([u,b]):Point=>[x+k*u,b]))
  }else if(pattern===2)bends(p,end,[x+k*64,x])
  else if(pattern===3)bends(p,end,[x+k*21,x,x+k*16])
  else weave(p,end,x+k*54)
 }
}
// Budget the *fall* independently from the corners. Every block spends its
// allotted metres of elevation on a different rhythm and grades out at a
// common slope. Interpolate in arc station, including the reverse legs.
function cascade(choice:ReturnType<typeof choices>,slot:number,start:number,end:number,count:number){
 const keys:Key[]=[],rise=end-start
 for(let i=0;i<count;i++){
  keys.push([i/count,start+rise*i/count,rise*.48])
  const [u,h]=[[.24,.46],[.65,.22],[.54,.54],[.7,.86]][choice(slot+i,4)]
  keys.push([(i+u)/count,start+rise*(i+h)/count,rise*(h===.54?1.25:.85)])
 }
 keys.push([1,end,rise*.65])
 return curve(...keys)
}

export function buildPlateau(index:number,x:number,theme:DistrictTheme,seed:number):EndlessStage{
 const work=plateauSteps(index,x,theme,seed)
 for(;;){const v=work.next();if(v.done)return v.value}
}
export function* plateauSteps(index:number,x:number,theme:DistrictTheme,seed:number):Generator<void,EndlessStage>{
 if(!Number.isSafeInteger(index)||index<0||!Number.isFinite(x+seed))throw Error('Invalid plateau')
 let state=(seed^Math.imul(index+3,0x9e3779b9)^(theme==='city'?0:theme==='snow'?48921:399))>>>0
 const random=()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return state/4294967296
 }
 const roll=(a:number,b:number)=>lerp(a,b,random())
 const family=(index+Math.floor(random()*3))%3
 const tutorial=seed===42&&index===0
 const choice=choices(seed,index,theme)
 const district=tutorial?0:choice(0,4)
 const mirror=tutorial?1:choice(1,2)?-1:1
 const base=90-index*120,origin=-index*936,root='plateau/'+index+'/'
 const world=(a:number,t:number,y:number)=>v(x+a,base-y,origin-t)
 const pickup=world(0,0,0),dropX=Math.round(roll(-28,28)),drop=world(dropX,720,102)
 const nextX=Math.round(dropX+roll(-68,68)),nextPickup=world(nextX,936,120)
 const sides={shared:0,safe:-mirror,fast:0,stunt:mirror}
 const features:PlateauRoad[]=[]

 const mk=(id:string,name:string,type:PlateauRoad['type'],branch:PlateauRoad['branch'],path:Path,width:number,drive:number,
  height:(t:number,s:number,total:number)=>number,bank=.11)=>{
  const points=path.path,dist=distances(points),total=dist.at(-1)!
  const sections=points.map(([a,t],i):Section=>{
   const s=dist[i],p=world(a,t,height(t,s,total))
   const [bx,bt]=points[Math.max(0,i-1)],[cx,ct]=points[Math.min(points.length-1,i+1)]
   const n=Math.hypot(ct-bt,cx-bx)
   const right=type!=='cross'&&(i===0||i===points.length-1)?v(1,0,0):v((ct-bt)/n,0,(cx-bx)/n)
   return {p,right,width,drive,s,leftWall:true,rightWall:true,shop:false}
  })
  const f:PlateauRoad={id:root+id,name,from:branch==='shared'?'fast':branch,type,branch,width,guide:sections.map(k=>k.p),points:0,decks:[],sections}
  for(let j=0;j<sections.length;j++){
   const q=sections[j]
   const a=sections[Math.max(0,j-4)],b=sections[Math.min(j+4,sections.length-1)]
   const k=(a.right.x*b.right.z-b.right.x*a.right.z)/(b.s-a.s)
   q.right.y=-bank*Math.tanh(k*43)*smooth(Math.min(q.s,total-q.s)/21)
   q.shop=Math.abs(k)<.015&&q.s>21&&q.s<total-21&&Math.sin((q.s+seed)*.039)>.05
   const t=origin-q.p.z
   if(type==='main'){
    q.right.y*=smooth((Math.abs(t-516)-19)/25)
    const d=smooth(Math.min(t-90,650-t)/32)
    q.width=lerp(30,width,d);q.drive=lerp(24,drive,d)
    if(t>=504&&t<528){
     if(branch==='fast'||sides[branch]>0)q.leftWall=false
     if(branch==='fast'||sides[branch]<0)q.rightWall=false
     q.shop=false
    }
   }
   if(type==='out')q.shop=false
  }
  features.push(f)
  return f
 }
 const start=mk('start','The Crown','start','shared',new Path(0,-24).line(0,90),90,80,curve([0,0],[90,8,.103]))
 for(const q of start.sections){
  const d=smooth((q.s-32)/73)
  q.width=lerp(30,90,d);q.drive=q.width-8
 }
 // Schedule the express fork, sweep and plunge independently. All route
 // terminals share an apron with the same height and tangent.
 const plateau=curve([480,72,.17],[501,74],[531,74],[565,79,.20],[614,93,.25],[650,99,.08])
 const name=areas[(index+Math.floor(random()*areas.length))%areas.length]
 // A rail-yard dogleg can plug into either the middle or the outer lane.
 // The fenced service chute beside it has two open, flush side portals.
 const redLoop=!tutorial&&(choice(112,4)<=1||choice(114,6)===0||choice(113,3)!==0&&choice(177,2)===0)
 const sprint=!tutorial&&((redLoop&&choice(103,3)===2)||choice(114,6)===0)
 const yellowLoop=!tutorial&&(!redLoop||(!sprint&&choice(113,3)===0&&choice(51,5)>1))
 const redSide=mirror,redX=-25*redSide
 function dogleg(path:Path,side:number,edge:number,slot:number){
  const r=16.5+choice(slot,3),turn=295+choice(slot+1,16),low=237+choice(slot+2,24)
  const hair=new Path(0,214).line(0,turn).hairpin(r,1).line(2*r,low).hairpin(r,-1).line(4*r,turn+21)
  weave(hair,408,0)
  path.line(edge,184).line(edge,214)
  path.path.push(...hair.path.slice(1).map(([x,t]):Point=>[edge+side*x,t]))
  path.line(edge,438)
 }
 function incline(f:PlateauRoad,side:number,edge:number,slot:number){
  const branch=f.branch as Road
  const entrance=f.sections.find(q=>q.p.z===origin-214&&Math.abs(q.p.x-x-edge)<.01)!
  const exit=f.sections.find(q=>q.p.z===origin-408&&Math.abs(q.p.x-x-edge)<.01)!
  // The shared paved apron starts 35–42 m before the split. At 60 mph
  // this gives 1.29–1.57 s to change lines. End the barrier *after* the
  // straight, rather than putting a post in the mouth of the chute.
  const throat=14
  // Yellow's final curved sample is angled. Begin at the first
  // parallel socket, one third of its seven-metre alignment section in.
  const entry=branch==='fast'?172:177+7/3
  const start=entrance.s-(214-entry)-.001
  for(const q of f.sections){
   const first=q.s>=start&&q.s<=entrance.s
   const last=q.s>=exit.s&&q.s<=exit.s+30.01
   const range=Math.max(0,Math.min(Math.abs(q.s-entrance.s+(214-entry)/2)-(214-entry)/2,Math.abs(q.s-exit.s-15)-15))
   q.right.y*=smooth(range/20)
   if(!first&&!last)continue
   q.shop=false
   if(q.s===entrance.s||Math.abs(q.s-exit.s-30)<.001)continue
   if(side===1)q.leftWall=false
   else q.rightWall=false
  }
  const lane=edge-side*(f.width*.5+throat/2)
  const path=new Path(lane,entry).line(lane,184).line(lane,214)
  const x1=choice(slot,3)
  if(branch==='fast'){
   // Clear the shared apron before the first compression. Seed the
   // spacing of the gates separately from their lateral throw.
   const reach=14+choice(slot+9,3)
   const delta=choice(slot+10,5)-2
   const offset=choice(slot+11,3)
   const targets=[
    [reach-3,1,reach+2,4,reach-1,0],
    [reach-4,offset,reach+1,1,reach-1+offset,0],
    [reach-2,4,reach,offset,reach+1,0]
   ][x1]
   path.line(lane,222)
   const gates=[
    [257,284+delta,320,349,374,402],
    [256+delta,283+delta,315,344-delta,374-delta,403],
    [257,284,310,344+delta,375+delta,403]
   ][x1]
   for(const [j,t] of gates.entries())weave(path,t,lane-side*targets[j])
   path.line(lane,408)
  }else if(x1===0)weave(path,408,lane)
  else if(x1===1)bends(path,408,[lane-7*side,lane,lane-8*side,lane])
  else bends(path,408,[lane-12*side,lane-2*side,lane])
  path.line(lane,438)
  const a=base-entrance.p.y,b=base-exit.p.y
  const grade=cascade(choice,slot+1,a,b,2)
  // Both cuts bypass two hairpins. Budget at most half a metre of fall
  // per metre travelled even for the most compressed sequence of chutes.
  let steepest=0
  for(let i=0;i<64;i++)steepest=Math.max(steepest,(grade((i+1)/64)-grade(i/64))*64/194)
  const linear=(b-a)/194,blend=steepest<.485?1:(.485-linear)/(steepest-linear)
  const fall=(t:number)=>lerp(lerp(a,b,t),grade(t),blend)
  // Match both parent tangents and use distance along the chute. An
  // abrupt drop at the split used to lift the wheels before turn-in.
  const arc=distances(path.path)
  const from=arc[path.path.findIndex(p=>p[1]===214)],to=arc[path.path.findIndex(p=>p[1]===408)]
  const run=to-from
  const prior=f.sections[f.sections.indexOf(entrance)-1],next=f.sections[f.sections.indexOf(exit)+1]
  const entrySlope=(prior.p.y-entrance.p.y)/(entrance.s-prior.s)
  const exitSlope=(exit.p.y-next.p.y)/(next.s-exit.s)
  const through=curve([0,a,entrySlope*run],[1,b,exitSlope*run])
  const redFall=(u:number)=>lerp(through(u),fall(u),.24*smooth(Math.min(u,1-u)*4))
  const width=branch==='fast'?6.85:10
  const shortcut=mk(branch+'-spur',branch==='fast'?'Service chute':'Market steps','cut',branch,path,width,width-2,
   (t,s)=>t>=214&&t<=408?(branch==='fast'?redFall((s-from)/(to-from)):fall((t-214)/194)):base-f.sections.find(q=>Math.abs(q.p.z-(origin-t))<1e-5&&Math.abs(q.p.x-x-edge)<.01)!.p.y,0)
  shortcut.kind='cut';shortcut.points=235
  for(const q of shortcut.sections){
   q.shop=false
   const t=origin-q.p.z
   // The wide shared apron tightens before the first change of direction. Keep the
   // inside edge flush with the main road through the shared section.
   const u=Math.min(t-214,408-t)
   q.width=lerp(throat,width,smooth(u/(branch==='fast'?30:34)))
   q.drive=q.width-2
   // The first and last samples of a bend have a small residual yaw.
   // Weld the transverse vertices to the corresponding main-road edge.
   if(t<=214||t>=408){
    const main=f.sections.find(m=>Math.abs(m.p.z-q.p.z)<1e-5&&Math.abs(m.p.x-x-edge)<.01)!
    main.right=v(1,0,0)
    q.right=v(1,0,0)
   }
   if(t>=214&&t<408)continue
   if(side===1)q.rightWall=false
   else q.leftWall=false
  }
  // Feed a late return onto the parent ribbon instead of terminating
  // the lane over a grass void. Match every edge vertex including the
  // changing crossfall, then squeeze the outside parapet in smoothly.
  const initial=f.sections.findIndex(q=>Math.abs(q.s-exit.s-30)<.001)
  const fork=f.sections[initial]
  const last=f.sections.findIndex(q=>q.s>=fork.s+42)
  for(let i=initial;i<=last;i++){
   const m=f.sections[i]
   if(i<last){
    if(side===1)m.leftWall=false
    else m.rightWall=false
   }
   m.shop=false
   if(i===initial)continue
   const u=(m.s-fork.s)/(f.sections[last].s-fork.s)
   const width=lerp(throat,.42,smooth(u))
   const d=-(m.width+width)*side/2
   const p=v(m.p.x+d*m.right.x,m.p.y+d*m.right.y,m.p.z+d*m.right.z)
   const prior=shortcut.sections.at(-1)!
   shortcut.sections.push({p,width,drive:width*.83,s:prior.s+Math.hypot(prior.p.x-p.x,prior.p.z-p.z),right:{...m.right},
    leftWall:side===1,rightWall:side===-1,shop:false})
   shortcut.guide.push(p)
  }
 }
 const red=new Path(0,90).line(0,108)
 const zig=district===1?2:district===2?5:family===0?3:family===1?4:5
 const phase=random()<.5?1:-1
 const swings=Array.from({length:zig+1},(_,i)=>i===0||i===zig?0:(i%2?1:-1)*phase*(district===1?roll(37,46):roll(13,29)*(zig===5?.68:1)))
 if(redLoop){
  weave(red,172,redX)
  dogleg(red,redSide,redX,120)
  weave(red,498,0)
 }else if(!tutorial)spine(red,choice)
 else for(let i=1;i<=zig;i++){
  const step=372/zig,t=108+i*step
  red.turn(swings[i-1],t-step*.57,swings[i],t-step*.43,swings[i],t)
 }
 red.line(0,504).line(0,528).line(0,546)
 const finish=(p:Path,a:number,b:number)=>Math.abs(a-b)>170?p.turn(a,600,b,596,b,650):p.turn(a,588,b,608,b,650)
 finish(red,0,dropX)
 const abyss=district===1?roll(165,212):district===2?roll(313,355):roll(187,346)
 const dip=curve([90,8,.103],[abyss-30,8+(abyss-120)*.105,.1],
  [abyss,8+(abyss-120)*.105+6,.37],[abyss+59,8+(abyss-120)*.105+29,.3],[480,72,.16])
 const spineFall=cascade(choice,60,8,72,3)
 const midEnd=distances(red.path)[red.path.findIndex(v=>v[1]===498)]
 const redRoad=mk('red',redLoop?'Freight Curls':['Gully Express','Balboa Drop','Needle Row','Civic Mile'][tutorial?0:choice(11,4)],'main','fast',red,18,9.4,(t,s)=>redLoop&&t<498?8+(spineFall(s/midEnd)-8)*(plateau(498)-8)/64:t<480?(!tutorial&&choice(12,2)?spineFall((t-90)/390):dip(t)):plateau(t),.10)
 if(redLoop)incline(redRoad,redSide,redX,132)
 // The open upper lane divides into two half-width streets. The inside
 // continues straight to the optional ski-jump while the outside contours.
 const bSide=-mirror,B=roll(92,116)
 const blueCenter=bSide*B,outer=bSide*(B+13),inner=bSide*(B-13)
 const blue=new Path(30*bSide,90).line(30*bSide,104).turn(30*bSide,149,blueCenter,155,blueCenter,196).line(blueCenter,210)
 const easeIn=curve([90,8,.103],[183,22,.1],[210,24,.04])
 const blueIn=mk('blue-in','Crestway','main','safe',blue,22,11.4,easeIn,.071)
 const flare=(q:Section,f:number)=>{
  q.width=lerp(q.width,52,f)
  q.drive=lerp(q.drive,44,f)
  q.right.y*=1-f
  if(f>.1)q.shop=false
 }
 for(const q of blueIn.sections)flare(q,smooth((origin-q.p.z-173)/30))
 const reach=family===0?105:family===1?86:62
 const ledge=bSide*(B+13+reach+roll(-12,12)),mid=roll(319,335)
 const sweep=new Path(outer,210).line(outer,219)
 if(district===3){
  const a=outer+bSide*(15+choice(70,15)),b=outer+bSide*(38+choice(71,17))
  bends(sweep,327,choice(72,2)?[a,b]:[outer+bSide*44,b])
  bends(sweep,435,choice(73,2)?[a,outer]:[outer+bSide*18,outer])
 }else if(district===1){
  // A pair of staggered sea-wall coves, with a shallow central saddle.
  const a=outer+bSide*roll(38,55),b=outer+bSide*roll(39,56),c=outer+bSide*12
  sweep.turn(outer,248,a,244,a,270).turn(a,299,c,297,c,326)
  sweep.turn(c,355,b,352,b,382).turn(b,411,outer,405,outer,435)
 }else if(district===2){
   // A bluff road with a long oblique straight at mid-run.
  const a=outer+bSide*roll(83,110),b=a+bSide*13
  sweep.turn(outer,260,a-bSide*7,244,a,286).line(b,364)
  sweep.turn(b+bSide*7,406,outer,392,outer,435)
 }else{
  sweep.turn(outer,mid-44,ledge,mid-66,ledge,mid)
  sweep.turn(ledge,mid+59,outer,mid+44,outer,435)
 }
 sweep.line(outer,444)
 const bowl=district===0?curve([0,24,.023],[.29,32,.35],[.57,45,.23],[.89,57,.21],[1,62,.14]):
  curve([0,24,14],[.24,31,41],[.54,42,39],[.85,55,48],[1,62,41])
 const coastFall=tutorial?bowl:cascade(choice,80,24,62,3)
 const blueArc=mk('blue',['Ocean Drive','Twin Coves','Bluff Road','Harbor Chutes'][district],'main','safe',sweep,26,10.8,(_,s,d)=>coastFall(s/d),.10)
 const lift=tutorial?0:choice(9,4)
 const ramp=[290,266,322,0][lift]
 const lip=lift===2?
  curve([210,24,.04],[280,37,.14],[310,35,-.08],[322,34,-.065],[326,35.5,.42],[359,45,.3],[385,56,.42],[420,60,.045],[444,62,.14]):
  lift===1?curve([210,24,.04],[233,26,.08],[251,24,-.08],[266,23,-.065],[270,24.5,.42],[303,34,.3],[329,45,.42],[372,54,.15],[444,62,.14]):
  curve([210,24,.04],[249,28,.09],[277,26,-.08],[290,25,-.065],[294,26.5,.42],[327,36,.3],[353,47,.42],[385,57,.17],[414,59,.071],[444,62,.14])
 const shortcut=new Path(inner,210)
 if(ramp)shortcut.line(inner,ramp-13).line(inner,ramp).line(inner,ramp+4).line(inner,ramp+70).line(inner,444)
 else{
  // Reserve the adjacent service chute's swept envelope.
  const range=redLoop?Math.min(14,B-89):14
  bends(shortcut,444,[inner-bSide*range*.82,inner,inner-bSide*range,inner])
 }
 const fall=cascade(choice,90,24,62,2)
 const express=mk('jump',ramp?'Gullwing Gap':'Blind Alley','cut','safe',shortcut,26,ramp?16:11,ramp?lip:t=>fall((t-210)/234),0)
 express.kind=ramp?'jump':'cut';express.points=ramp?355:240
 for(const section of express.sections){
  section.shop=false
  const t=origin-section.p.z
  if(t===ramp)express.launch=section.p
  if(t===ramp+55)express.landing=section.p
  if(ramp&&t>=ramp&&t<ramp+66)section.gap=true
  // Squared-off shopfronts funnel into a single delivery alley. A late
  // line needs to cross the deck in flight to match the receiver.
  const narrow=smooth(Math.min(t-210,444-t)/37)
  section.width=lerp(26,10.8,narrow)
  section.drive=lerp(12,7,narrow)
  if(ramp){
   const d=t-ramp,k=choice(191,2)?1:-1
   const fall=smooth((d-6)/42)*(1-smooth((d-74)/42))
   section.p.x+=k*fall*(tutorial?2.1:2.9)
   section.right.y=k*fall*(tutorial?.045:.064)
   // A low, open viaduct. The landing fans out onto two pitched
   // shoulders instead of boxing the airborne car in between towers.
   section.span=smooth((d+36)/22)*(1-smooth((d-84)/24))
   section.arch=7.9*Math.max(0,1-((d-22)/41)**2)
   // Carry the receiving road out with its shoulders. Keep a full
   // sidewalk at the truss, but never put a curb on the landing line.
   const apron=6.4*smooth((d-9)/31)*(1-smooth((d-71)/32))
   section.width+=apron
   if(apron>0){
    const edge=section.drive*.5+apron*.4
    section.edgeCurb=[edge,edge]
   }
  }
 }
 const blueEnd=new Path(blueCenter,444).line(blueCenter,504).line(blueCenter,528).line(blueCenter,546)
 finish(blueEnd,blueCenter,dropX+30*bSide)
 const down=curve([444,62,.14],[480,72,.17])
 const blueOut=mk('blue-out','Museum Hill','main','safe',blueEnd,22,11.4,t=>t<480?down(t):plateau(t))
 for(const q of blueOut.sections)flare(q,1-smooth((origin-q.p.z-450)/29))
 // Climbing visually back up the valley on a falling grade makes a real
 // folded street: x,z projection is nonmonotone but arc station always grows.
 const R=roll(23,31),R2=roll(23,31),h1=roll(324,370),h2=roll(219,276)
 const st=mirror,heel=Math.max(redLoop&&yellowLoop?99:91,roll(91,113))
 let back=heel+2*R+2*R2
 const yellow=new Path(30,90).line(30,104)
 if(sprint){
  const slip=74+choice(173,7)
  yellow.turn(30,147,slip,165,slip,208)
  const pattern=choice(170,2)
  bends(yellow,345,pattern?[slip+17,slip]:[slip,slip+12,slip])
  bends(yellow,479,choice(171,2)?[slip,slip+12,slip]:[slip+15,slip])
  back=slip
 }else if(yellowLoop){
  yellow.turn(30,137,heel,149,heel,177)
  dogleg(yellow,1,heel,126)
  back=heel
 }else if(!tutorial){
  yellow.turn(30,154,heel,149,heel,203)
  cliff(yellow,choice)
  back=yellow.path.at(-1)![0]
 }else{
  yellow.turn(30,154,heel,149,heel,203).line(heel,h1)
  yellow.hairpin(R,1).line(heel+2*R,h2).hairpin(R2,-1).line(back,386)
 }
 const endX=tutorial?roll(111,167):back
 if(tutorial)yellow.turn(back,432,endX,441,endX,480)
 else yellow.line(endX,480)
 yellow.line(endX,504).line(endX,528).line(endX,546)
 finish(yellow,endX,30+dropX*st)
 yellow.path=yellow.path.map(([x,z])=>[x*st,z])
 const yd=distances(yellow.path)
 const crossStart=yd[yellow.path.findIndex(k=>k[1]===480)]
 const turns=curve([0,8,65],[.22,25,60],[.34,32,31],[.53,45,80],[.70,54,43],[1,72,66])
 const rimFall=tutorial?turns:cascade(choice,100,8,72,4)
 const yellowRoad=mk('yellow',sprint?'Chute Slalom':['Corkscrew','Four Sisters','Ridge Return','Camber Way'][tutorial?0:choice(48,4)],'main','stunt',yellow,sprint?16:18,sprint?8.6:9.7,(t,s)=>t>=480?plateau(t):rimFall(s/crossStart),.16)
 if(yellowLoop)incline(yellowRoad,mirror,mirror*heel,138)
 if(tutorial||(!sprint&&!yellowLoop&&choice(50,5)<2&&choice(51,5)<2&&heel>=96&&Math.abs(endX-heel)<=5)){
  // Stock Corkscrew gets a second, much less obvious entrance. A narrow
  // connector cuts through the block under the hairpins and ends at
  // the station cross street. Both ends use the parent road's stations.
  const rows=yellowRoad.sections
  const entry=rows.findIndex(r=>r.p.z===origin-203),exit=rows.findLastIndex(r=>r.p.z===origin-480)
  const first=entry+14, end=rows.findLastIndex(r=>r.p.z===origin-504)
  // The inner pavement grows into Foundry Row over the last 25 metres
  // of the bend. Keep the original centerline and bank under through traffic.
  for(let j=entry;j>=0&&rows[entry].s-rows[j].s<25;j--){
   rows[j].flare=-st*12*smooth(1-(rows[entry].s-rows[j].s)/25)
   rows[j].shop=false
  }
  const parent=rows[first],begin=origin-parent.p.z
  const lane=st*(heel-15),stop=st*(endX-15)
  const p=new Path(lane,203)
  for(let i=entry+1;i<=first;i++)p.line(lane,origin-rows[i].p.z)
  p.line(lane,286).turn(lane,328,lane-st*16,315,lane-st*16,357)
  p.turn(lane-st*16,408,stop,419,stop,480)
  for(let i=exit+1;i<=end;i++)p.line(stop,origin-rows[i].p.z)
  const grade=curve([begin,base-parent.p.y,.11],[304,base-parent.p.y+8,.10],[334,base-parent.p.y+7,-.065],[339,base-parent.p.y+8.8,.38],[375,base-parent.p.y+24,.36],[441,66,.16],[480,72,.17])
  const bypass=mk('alley','Foundry Row','cut','stunt',p,12,7,t=>t<=begin||t>=480?
    base-rows.find((r,i)=>Math.abs(origin-r.p.z-t)<1e-6&&(i>=entry&&i<=first||i>=exit&&i<=end))!.p.y:grade(t),0)
  bypass.kind='cut';bypass.points=370
  for(const [l,r] of [[entry,first],[exit,end]]){
   for(let i=l;i<=r;i++){
    if(i<r){if(st>0)rows[i].leftWall=false;else rows[i].rightWall=false}
    rows[i].shop=false;rows[i].right=v(1,0,0)
   }
  }
  for(const q of bypass.sections){
   q.shop=false
   const t=origin-q.p.z
   if(t<begin||t>=480){if(st>0)q.rightWall=false;else q.leftWall=false}
   if(t<=begin||t>=480)q.right=v(1,0,0)
   q.width=lerp(12,8,smooth(Math.min(t-begin,480-t)/32))
   q.drive=q.width-2
   if(t===334)bypass.launch=q.p
   if(t>389&&!bypass.landing)bypass.landing=q.p
   q.span=smooth((t-297)/22)*(1-smooth((t-403)/28))
   q.arch=5.9*Math.max(0,1-((t-353)/37)**2)
   q.width+=4*smooth((t-340)/34)*(1-smooth((t-394)/36))
  }
 }
 // Two cross streets share a level seam with each boulevard. Both directions
 // are drivable. No barriers are installed across the flared mouths.
 for(const [from,xx,w] of [['safe',blueCenter,blueOut.width*.5],['stunt',st*endX,yellowRoad.width*.5]] as const){
  const sign=Math.sign(xx)
  const path=new Path(xx-sign*w,516)
  const foundry=from==='stunt'&&features.some(f=>f.id.endsWith('/alley'))
  if(foundry)path.line(xx-sign*(w+12),516)
  const link=mk('link-'+from,'Station Cut','cross',from,path.line(sign*redRoad.width*.5,516),24,10.4,()=>74,0)
  // The first twelve metres of the upper edge are the exit of the alley.
  if(foundry)for(const q of link.sections){
   if(q.s>=12-1e-5)break
   if(sign>0)q.leftWall=false
   else q.rightWall=false
   q.shop=false
  }
  link.kind='cut';link.points=110;link.to='fast'
 }
 const finishGrade=curve([650,99,.08],[698,102],[750,102])
 const plaza=mk('plaza',name,'finish','shared',new Path(dropX,650).line(dropX,720).line(dropX,750),90,82,finishGrade)
 for(const q of plaza.sections){
  q.width=lerp(90,30,smooth((q.s-15)/78));q.drive=q.width-8
 }
 const hand=(nextX>=dropX?1:-1)
 const bend=dropX+hand*roll(42,53)
 const exit=new Path(dropX,750).turn(dropX,793,bend,796,bend,831).turn(bend,873,nextX,866,nextX,908).line(nextX,912)
 const final=mk('next','Orchard Way','out','shared',exit,30,10.6,curve([750,102],[821,111,.108],[902,120]),.085)
 const connector=[...plaza.guide.filter(p=>p.z<drop.z&&p.z>origin-750),...final.guide,nextPickup]
 // Curving avenues narrow to two ordinary lanes around the bends.
 for(const road of [blueArc,final]){
  for(const q of road.sections){
   q.width=lerp(road.width,road===blueArc?19:18,smooth(Math.min(q.s,road.sections.at(-1)!.s-q.s)/38))
  }
 }
 // Use short, independently seeded roadworks, with no objects in a
 // hairpin, seam, choice throat, crossing, boarding area or payout zone.
 for(const [slot,road] of [redRoad,blueArc,yellowRoad].entries()){
  const rows=road.sections
  const sites=rows.filter((q,i)=>{
   if(q.s<64||rows.at(-1)!.s-q.s<78||Math.abs(origin-q.p.z-516)<59||q.width>26)return false
   return rows.slice(i-6,i+7).every(a=>a.leftWall&&a.rightWall&&a.right.x>.3&&a.right.x*q.right.x+a.right.z*q.right.z>.95)
  })
  if(!sites.length)continue
  const site=sites[choice(215+slot,sites.length)]
  const side=choice(221+slot,2)?1:-1
  for(const q of rows){
   const centre=Math.abs(site.s-q.s)
   if(centre<17){
    q.median=side*.24*smooth((17-centre)/7)
    q.shop=false
   }
  }
 }
 alignStreets(features,seed,index)
 join(start,false,[redRoad,yellowRoad,blueIn],5.8,82)
 join(blueIn,false,[blueArc,express],6,52)
 join(blueOut,true,[blueArc,express],6,50)
 join(plaza,true,[redRoad,yellowRoad,blueOut],5.8,67)
 for(const f of features){yield* bakeSteps(f,theme);blocks(f,seed,index,theme)}
 const solids=features.flatMap(f=>f.solids!)
 const routes=risks.map((risk,i)=>{
  const slot=30*sides[risk]
  const entry=start.sections.filter(q=>q.s>=24&&q.s<114).map(q=>world(slot*smooth((q.s-32)/73),q.s-24,base-q.p.y))
  const common=plaza.sections.filter(q=>q.s>0&&q.s<=70).map(q=>world(dropX+slot*(1-smooth(q.s/67)),q.s+650,base-q.p.y))
  let body=risk==='fast'?redRoad.guide:risk==='stunt'?yellowRoad.guide:blueIn.guide.concat(blueArc.guide,blueOut.guide)
  if(risk==='safe'){
   body=body.map(p=>{
    const t=origin-p.z
    if(t>=157&&t<=210&&p.x!==outer)return {...p,x:p.x+bSide*13*smooth((t-157)/53)}
    if(t>444&&t<=494)return {...p,x:p.x+bSide*13*(1-smooth((t-444)/50))}
    return p
   }).filter((p,i,a)=>i===0||p.z!==a[i-1].z)
  }
  const via=[...entry,...body,...common]
  const distance=via.slice(1).reduce((d,p,j)=>d+Math.hypot(p.x-via[j].x,p.z-via[j].z,p.y-via[j].y),0)
  return {id:risk,risk,name:[blueArc.name,redRoad.name,yellowRoad.name][i],title:name,via,destination:drop,nextPickup,connector:[drop,...connector],multiplier:[1.22,1.45,1.87][i],distance:Math.round(distance),seconds:Math.round(distance/23)}
 })
 return {plateau:true,seed,index,pickup,heading:0,curb:world(6.45,0,-.14),drop,routes,rideSeconds:45,nextSeconds:15,base:900,
  title:titles[(index+family)%titles.length],solids,pieces:[],connections:[],crossings:[],theme,features} as EndlessStage
}
