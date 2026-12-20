import { lerp, rect, rounded, samples, scale, smooth, type Add, type P, type Part, type UV } from './forge'
import { doorCard } from './cabin/door'

/** C1 monotone cubic for sections measured along a common datum axis. */
function spline(points:UV[]){
 const n=points.length-1
 const slope=(i:number)=>(points[i+1][1]-points[i][1])/(points[i+1][0]-points[i][0])
 const slopes=points.map((_,i)=>{
  if(i===0||i===n)return slope(i===0?0:n-1)
  const a=slope(i-1),b=slope(i)
  return a*b<=0?0:2*a*b/(a+b)
 })
 return (x:number)=>{
  if(x<=points[0][0])return points[0][1]
  for(let i=0;i<n;i++){
   const [a,y]=points[i],[b,v]=points[i+1]
   if(x>b)continue
   const t=(x-a)/(b-a)
   return lerp(y,v,t*t*(3-2*t))+(b-a)*t*(1-t)*(slopes[i]*(1-t)-slopes[i+1]*t)
  }
  return points[n][1]
 }
}
const seam=1.994
export const deck=spline([[-2.25,.855],[-2.178,.9],[-2.03,.937],[-1.79,.96],[-1.39,.982],[-1.19,.98],[-.985,.971],[-.62,.975],[0,.985],[.86,1.001],[1.5,1.014],[1.778,1.016],[2.066,1.003],[2.199,.988],[2.25,.964]])
export const skinZ=(x:number,z:number)=>z-Math.sign(z)*.085*(x/.68)**2*smooth(seam,2.25,Math.abs(z))
const arch=(z:number)=>Math.abs(Math.abs(z)-1.35)
export const rim=.427
const belt=spline([[-1.994,.79],[-1.739,.838],[-1.35,.868],[-.71,.874],[0,.881],[1.45,.901],[1.994,.882]])
const section=spline([[.15,.81],[.169,.836],[.227,.854],[.237,.851],[.245,.845],[.31,.845],[.443,.852],[.56,.851],[.69,.854],[.78,.861],[.82,.862],[.887,.856],[.975,.837]])
export function sideX(y:number,z:number){
 const q=Math.abs(z)
 const waist=.014*smooth(.37,.61,y)*(1-smooth(.71,.855,y))*(1-smooth(.67,1.19,q))
 const recess=smooth(.44,.903,q)
 const contour=y-.014*recess
 // Two die lines. A short, sharp reverse below the handle dissolves
 // into the quarter bulge. The recessed scallop rises towards the rear.
 const line=y-.643-.028*z+.084*smooth(.28,.986,z)
 const press=.016*smooth(-.13,.003,line)*(1-smooth(.006,.107,line))*(1-smooth(.43,.9,q))
 const groove=.024*smooth(.27,.395,contour)*(1-smooth(.403,.481,contour))*(1-smooth(.41,.883,q))
 const flare=.034*(1-smooth(.121,.67,arch(z)))*smooth(.505,.858,y)
 const corner=smooth(1.746,seam,q)
 const endSection=section(y)-.008*smooth(.36,.66,y)+.008*smooth(.743,.895,y)
 return lerp(section(y)-waist+groove+flare+press,endSection,corner)
}
export function crown(x:number,z:number){
 const s=Math.abs(x)/.68
 const ridge=lerp(.426,.705,smooth(-2.25,-1,z))
 const height=smooth(-2.25,-2.038,z)*(1-smooth(-1.185,-.985,z))
 const channel=smooth(ridge-.131,ridge+.003,s)*(1-smooth(ridge+.025,ridge+.268,s))
 const sweep=.024*(1-smooth(-2.25,-2.036,z))*(1-s*s)**2
 return deck(z)+.026*(1-s*s)-sweep+height*(.042*channel-.031*smooth(0,ridge,s)*(1-s))
}
// Continue the shoulder to the light aperture in physical Z. The end arc
// narrows toward its lateral tip. Invert the longitudinal hood guide before
// sampling height, otherwise a straight cross-fade pinches this corner.
function endPatch(u:number,v:number,k:number):P{
 const a=u*Math.PI*.5
 const zLimit=2.165-.0455*Math.sin(a)-.1255*(1-Math.cos(a))
 const station=lerp(seam,2.25,v)
 const z=lerp(seam,zLimit,(skinZ(.68,station)-seam)/.171)
 let d=lerp(seam,2.25,(z-seam)/.171)
 for(let i=0;i<6;i++){
  const t=(d-seam)/.256
  d-=(skinZ(.68,d)-z)/(1-.085*6*t*(1-t)/.256)
 }
 const level=belt(k*seam)-.078*(z-seam)
 const top=deck(k*d)-.047*Math.sin(a)*v*v
 const y=lerp(level,top,Math.cos(a))
 const x=lerp(.68,sideX(y,k*seam),Math.sqrt(Math.max(0,1-Math.cos(a)**2.32)))
 return [x,y,k*z]
}
export function shoulderEnd(t:number,s:number):P{
 return endPatch(t,1,s)
}

// One continuous side skin. The section runs down from the sill of the cabin,
// through the shoulder, into the cut steel return of the wheelhouse.
const axle=1.35, inner=.417, outer=.524, wellY=.429
const lobe=spline([[inner,.975],[.422,1.004],[.439,1.011],[.447,1.004],[.452,.99],[.484,.497],[.502,.178],[.516,.036],[outer,0]])
const lip=[inner,.421,.43,.441,.447,.452,.462,.475,.488,.5,.509,.516,outer]
function shellX(y:number,z:number){
 const level=belt(z), h=Math.max(0,(y-level)/(deck(z)-level))
 const body=y<=level ? sideX(y,z) : .68+(sideX(y,z)-.68)*Math.sqrt(Math.max(0,1-h**2.32))
 const r=Math.hypot(arch(z),Math.max(0,y-wellY))
 const flare=.961-.096*(1-smooth(.155,.686,y))
 return lerp(body,flare,lobe(r))
}
const relief=(z:number)=>z>0?.039:.009
export const skin=(s:number,z:number,y:number,d=0):P=>{
 const q=Math.hypot(arch(z),Math.max(0,y-wellY))
 const ratio=Math.max(0,y-wellY)/Math.max(.01,q)
 return [s*(shellX(y,z)+d),y-relief(z)*ratio*(1-smooth(inner,outer,q)),z]
}
function shoulder(s:number,z:number,t:number):P{
 const a=Math.PI*.5*t,y=lerp(belt(z),deck(z),Math.cos(a))
 return skin(s,z,y)
}

export function linerRings(a:number):UV[]{
 return [[.465,.895],[.872,.895],[.901,.888],[.925,.863],[.942,.85],[.955,a>0?.816:.842],[.961,.846-relief(a)]]
}
// Evaluate the continuous sheet normal on both sides of independent seams.
// Duplicated vertices remain independent for visibility and authored damage.
function blend(part:Part,s:number,start:number){
 const h=.001
 for(let i=start;i<part.positions.length;i+=3){
  const y=part.positions[i+1]+part.pivot[1], z=part.positions[i+2]+part.pivot[2]
  if(Math.abs(z)>seam+.00001||Math.hypot(arch(z),Math.max(0,y-wellY))<outer-.0001)continue
  const level=deck(z)
  const dy=y>level-h ? 0 : (shellX(y+h,z)-shellX(y-h,z))/(2*h)
  const dz=(shellX(y,z+h)-shellX(y,z-h))/(2*h)
  const nx=y>level-h?0:s
  const ny=y>level-h?1:-dy
  const nz=y>level-h ? (deck(z-h)-deck(z+h))/(2*h) : -dz
  const length=Math.hypot(nx,ny,nz)
  part.normals.set(i/3,[nx/length,ny/length,nz/length])
 }
}
function well(part:Part,s:number,a:number){
 const at=(r:number,t:number):UV=>{
  const phi=Math.PI*Math.min(1,Math.max(0,t))
  return [a+r*Math.cos(phi),wellY+r*Math.sin(phi)-(.279/.2)*Math.max(-t,t-1,0)]
 }
 const n=40
 const steps=[-.2,-.18,-.136,-.1,-.045,...samples(n,u=>u),1.045,1.1,1.136,1.18,1.2]
 const arc=(v:number)=>steps[Math.round(v*(steps.length-1))]
 const lipStart=part.positions.length
 part.grid('petrol',lip.length-1,steps.length-1,(u,v)=>{
  const [z,y]=at(lip[Math.round(u*(lip.length-1))],arc(v))
  return skin(s,z,y)
 })
 blend(part,s,lipStart)
 for(const k of [-1,1]){
  part.grid('trim',lip.length-1,5,(u,v)=>{
   const z=a+k*lip[Math.round(u*(lip.length-1))]
   return skin(s,z,.15+.088*v,.002)
  })
  part.grid('steel',lip.length-1,1,(u,v)=>{
   const z=a+k*lip[Math.round(u*(lip.length-1))]
   return skin(s,z,.232+.002*v,.003)
  })
 }
 // The outer lip folds down. Inside the flare the liner rises again to allow
 // the steered tire to sweep up at full compression.
 const liner=linerRings(a)
 const linerPoint=(u:number,v:number):P=>{
  const [x,h]=liner[Math.round(u*(liner.length-1))]
  const [z,y]=at(inner,arc(v))
  const f=(y-wellY)/inner
  return [s*Math.min(x,shellX(y,z)),y+Math.max(0,f)*(h-.846),z+(z-a)*(rim-inner)*(1-u)/inner]
 }
 part.grid('black',liner.length-1,steps.length-1,linerPoint)
 // Rolled shadow return. Catch the light on the last millimetre of
 // enamel above the textured rubber bead, clear of the tire sweep.
 part.grid('graphite',2,steps.length-1,(u,v)=>{
  const [z,y]=at(inner+u*.005,arc(v))
  return skin(s,z,y,.0009+Math.sin(Math.PI*u)*.0011)
 })
 part.grid('black',1,steps.length-1,(u,v)=>{
  const [x,y,z]=linerPoint(0,v)
  return [x,lerp(y,.157,u),z]
 })
 const start=part.positions.length
 part.grid('petrol',n,19,(u,v)=>{
  const [z,low]=at(outer,u)
  const level=Math.max(low,belt(z)-.023)
  const y=19*v<7 ? lerp(low,level,v*19/7) : lerp(level,deck(z),Math.sin((19*v-7)*Math.PI/24))
  return skin(s,z,y)
 })
 blend(part,s,start)
 // Close the apron and center door edges below the half-round.
 for(const sign of [-1,1]){
  part.grid('graphite',lip.length-1,1,(u,v)=>{
   const z=a+sign*lip[Math.round((lip.length-1)*u)]
   return [s*lerp(shellX(.15,z),.465,v),.15,z]
  })
 }
}

function panel(part:Part,s:number,z0:number,z1:number,n:number,sill=part){
 const first=part.positions.length
 const bands=[.15,.157,.168,.192,.219,.229,.238,.245,.277,.309,.352,.383,.395,.405,.426,.442,.46,.473,.491,.515,.572,.596,.613,.634,.65,.669,.692,.72,.754,.797,.836,.856,.87,.895]
 const at=(u:number)=>lerp(z0,z1,u)
 for(const [f,start,end] of [['trim',0,6],['petrol',6,bands.length-1]] as const){
  const owner=f==='trim'?sill:part
  owner.grid(f,n,end-start,(u,v)=>{
   const z=at(u)
   return skin(s,z,Math.min(belt(z),bands[Math.round(start+(end-start)*v)]))
  })
 }
 part.grid('petrol',n,16,(u,v)=>shoulder(s,at(u),v))
 blend(part,s,first)
 // Rocker cap continues across the underside.
 sill.grid('graphite',n,1,(u,v)=>[s*lerp(.465,shellX(.15,at(u)),v),.15,at(u)])
}

function corner(part:Part,s:number,k:number){
 const first=part.positions.length
 part.grid('petrol',16,9,(u,v)=>{
  const [x,y,z]=endPatch(u,v,k)
  return [s*x,y,z]
 })
 blend(part,s,first)
}

// Define each segment once in the car frame, so the orange paint is
// continuous over adjacent panels and the rolled arch. Both ends are clipped
// at the opening; no paint spans the gap.
function graphics(core:Part,s:number,rear:Part){
 const ribbon=(a:number,b:number,n:number,route:(u:number,v:number)=>UV,owner=core)=>{
  owner.grid('tangerine',n,5,(u,v)=>{
   const [z,y]=route(lerp(a,b,u),v)
   return skin(s,z,y,.0036)
  })
 }
 const stripe=(z:number,v:number):UV=>[z,.245+.064*v]
 ribbon(-seam,-axle-outer,8,stripe)
 ribbon(-axle+outer,.175,34,stripe)
 ribbon(.175,.575,14,stripe,rear)
 ribbon(axle+outer,seam,8,stripe)
 for(const [a,k] of [[-axle,-1],[-axle,1],[axle,1]]){
  ribbon(0,1,lip.length-1,(u,v)=>stripe(a+k*lip[Math.round(u*(lip.length-1))],v))
 }
 const joint=axle-outer
 ribbon(.575,joint,15,(z,v)=>[z,.245+.064*v+(.069+.052*v)*((z-.575)/(joint-.575))**2.68],rear)
 // At the folded edge, sample along radial stations so the paint
 // turns with the sheet instead of bridging it.
 const paintArch=(z:number,v:number,end:number):UV=>{
  const t=(outer-z)/(outer-inner)
  const y=end<0 ? lerp(.314+.116*v,.449+.112*v,t*(.68+.29*v+(.32-.29*v)*t)) : lerp(.609+.062*v,.578+.063*v,t)
  return [axle+end*Math.sqrt(z*z-Math.max(0,y-wellY)**2),y]
 }
 for(const e of [-1,1]){
  ribbon(0,1,lip.length-1,(u,v)=>paintArch(lip[Math.round(u*(lip.length-1))],v,e))
 }
 ribbon(0,1,11,(u,v)=>{
  const [z,y]=paintArch(outer,v,1)
  return [lerp(z,seam,u),lerp(y,.68+.062*v,u*(.735+.265*u))]
 })
 // A bevel carries the sill through grazing light and catches a little road wear.
 core.grid('steel',24,1,(u,v)=>skin(s,lerp(-.824,.824,u),.233+.002*v,.0018))
 for(const a of [-.663,-.571,-.503,.387,.699,.722,.749]){
  const p=(z:number,y:number)=>skin(s,z,y,.002)
  core.face('steel',[p(a,.172),p(a+.013,.176),p(a+.045,.17)])
 }
}

// Door reveal paths follow the swept body, including the shoulder. Mirror
// the 04 outlines in panel coordinates, never the reading order of the text.
function details(front:Part,rear:Part,fender:Part,quarter:Part,s:number){
 const pt=(z:number,y:number,d=.003):P=>skin(s,z,y,d)
 const digit=(x:number,y:number,d=.0047):P=>pt(-.493-s*(x+.198*(y-.081)),y+.611,d)
 // Subdivide the vertical strokes so the vinyl hugs the waist crease
 // and the door's impact pocket, even when fully collapsed.
 const zero=(w:number,h:number,r:number,d=.0047)=>{
  const path=rect(-.1,.107,w,h,r)
  return path.flatMap(([x,y],i)=>{
   const [a,b]=path[(i+1)%path.length]
   return samples(8,t=>digit(lerp(x,a,t),lerp(y,b,t),d)).slice(0,-1)
  })
 }
 const paint=front.spec?.paint
 if(paint&&!front.spec?.livery){
  const luma=(hex:string)=>.2126*parseInt(hex.slice(1,3),16)+.7152*parseInt(hex.slice(3,5),16)+.0722*parseInt(hex.slice(5,7),16)
  if(Math.abs(luma(paint.main)-luma(paint.accent))<110){
   const ink=luma(paint.main)>110?'black':'aluminum'
   front.loft(ink,zero(.169,.234,.054,.003),zero(.058,.132,.016,.003))
   front.grid(ink,3,18,(u,v)=>digit(.099+.057*u,-.01+.234*v,.003))
   front.grid(ink,3,18,(u,v)=>digit(.003+.094*v+.059*u,.078+.146*v,.003))
   front.grid(ink,9,3,(u,v)=>digit(.003+.181*u,.042+.053*v,.003))
  }
 }
 if(!front.spec?.livery)front.loft('cream',zero(.149,.214,.048),zero(.078,.152,.022))
 const bar=(x0:number,y0:number,x1:number,y1:number,w:number)=>{
  front.grid('cream',2,14,(u,v)=>digit(lerp(x0,x1,v)+w*u,lerp(y0,y1,v)))
 }
 if(!front.spec?.livery){
  bar(.109,0,.109,.214,.037)
  bar(.013,.085,.108,.214,.037)
  front.grid('cream',9,3,(u,v)=>digit(.013+.161*u,.052+.033*v))
 }
 // Recesses, shadow seals and brushed pull levers.
 for(const [part,z] of [[front,.031],[rear,.718]] as const){
  const y=.825
  const pocket=rect(z,y,.129,.082,.026)
  part.loft('petrol',scale(pocket,1.13,1.14).map(([u,v])=>pt(u,v,.001)),pocket.map(([u,v])=>pt(u,v,.007)))
  part.loft('graphite',pocket.map(([u,v])=>pt(u,v,.007)),scale(pocket,.78).map(([u,v])=>pt(u,v,.002)))
  part.face('black',scale(pocket,.78).map(([u,v])=>pt(u,v,.002)))
  const handle=rect(z,y+.003,.176,.032,.012)
  const shell=(w:number,h:number,d:number)=>scale(handle,w,h).map(([u,v])=>pt(u,v,d))
  part.loft('graphite',shell(.9,.86,-.004),shell(1,1,.022))
  part.loft('aluminum',shell(1,1,.022),shell(.96,.83,.032))
  part.face('steel',shell(.96,.83,.032))
  part.face('aluminum',rect(z+.011,y+.007,.148,.01,.004).map(([u,v])=>pt(u,v,.0328)))
  part.face('graphite',rect(z-.054,y+.003,.003,.028,.001).map(([u,v])=>pt(u,v,.0336)))
  if(s<0&&part===front)part.face('graphite',rect(z-.068,y+.003,.012,.012,.006).map(([u,v])=>pt(u,v,.034)))
 }
 const seamAt=(part:Part,z:number,low:number,shift:number)=>{
  const d=belt(z)
  const line=samples(42,u=>{
   const y=lerp(low,d,u)
   const lineZ=z+shift*(1-u)**2+.004*Math.sin(u*Math.PI)
   return pt(lineZ,y,.002)
  })
  line.push(...samples(12,u=>shoulder(s,z,1-u)).slice(1))
  part.tube('black',line,.0041,5)
  part.tube('petrol',line.map(([x,y,v])=>[x,y,v-.006]),.0025,4)
 }
 seamAt(front,-.766,.15,0)
 seamAt(rear,.175,.238,0)
 seamAt(rear,axle-outer,.238,0)
 if(s===1){
  const fuel=rect(1.849,.823,.148,.111,.029)
  quarter.tube('graphite',[...fuel,fuel[0]].map(([z,y])=>pt(z,y,.003)),.004)
 }
 // Tapered, rolled bezel with a dark bed and canted vanes.
 const vent=rounded([[-.998,.848],[-.81,.851],[-.796,.491],[-.865,.49]],.019)
 const inset=(w:number,h:number,d:number)=>scale(vent,w,h).map(([z,y])=>pt(z,y,d))
 fender.loft('petrol',inset(1.18,1.1,-.007),inset(1.08,1.052,.024))
 fender.loft('graphite',inset(1.08,1.052,.024),inset(1,1,.023))
 fender.loft('trim',inset(1,1,.023),inset(.933,.965,.012))
 fender.grid('black',5,8,(u,v)=>pt(lerp(-.862-.131*v,-.802-.012*v,u),.496+.344*v,.012))
 for(let i=0;i<5;i++){
  const y=.552+.064*i
  fender.grid('trim',4,1,(u,v)=>pt(lerp(-.88-.024*i,-.805-.004*i,u),y+.011*v,.022-.006*v))
  fender.grid('graphite',4,1,(u,v)=>pt(lerp(-.88-.024*i,-.805-.004*i,u),y-.004*v,.022-.012*v))
 }
}

/** True four sided opening in the hood. Both halves use the same topology
 * around the asymmetric vent to keep the highlights symmetrical. */
function bonnet(part:Part){
 const surface=(x:number,z:number,h=0):P=>[x,crown(x,z)+h,skinZ(x,z)]
 if(part.spec?.hood){
  part.grid('cream',44,30,(u,v)=>surface((u*2-1)*.68,lerp(-2.25,-.985,v)))
  return
 }
 const border=(u:number,v:number):UV=>{
  const a=lerp(-.488,-.59,v),b=lerp(-.33,-.428,v)
  return [lerp(a,b,u)+.014*(1-2*u)*(2*v-1)**8,lerp(-1.596,-1.083,v)-.091*u+.017*(1-2*v)*(2*u-1)**6]
 }
 const edge=(u:number,v:number,h:number):P=>{
  const [x,z]=border(u,v)
  return surface(x,z,h)
 }
 for(const side of [-1,1]){
  // Uniform outer deck mating at z=-2.25 with 14 samples per half.
  const seam=samples(14,u=>-.68+.68*u)
  const target=(i:number,v:number):UV=>{
   if(i<2)return [lerp(-.68,border(0,v)[0],i/2),border(0,v)[1]]
   if(i<=6)return border((i-2)/4,v)
   return [lerp(border(1,v)[0],0,(i-6)/8),border(1,v)[1]]
  }
  for(const front of [true,false]){
   const n=front?15:8
   part.grid('cream',14,n,(u,v)=>{
    const i=Math.round(14*u)
    const [x,z]=target(i,front?0:1)
    return surface(-side*lerp(x,seam[i],v),lerp(z,front?-2.25:-.985,v))
   })
  }
  for(const [i,n] of [[0,2],[2,4],[6,8]]){
   if(i===2&&side<0)continue
   part.grid('cream',n,10,(u,v)=>{
    const [x,z]=target(i+Math.round(n*u),v)
    return surface(-side*x,z)
   })
  }
 }
 for(const side of [0,1]){
  part.grid('trim',10,1,(u,v)=>edge(side,u,-.036*v))
  part.grid('graphite',4,1,(u,v)=>edge(u,side,-.036*v))
  part.tube('cream',samples(10,v=>edge(side,v,.002)),.005,5)
  part.tube('cream',samples(4,u=>edge(u,side,.002)),.005,5)
 }
 part.grid('black',4,10,(u,v)=>edge(u,v,-.036))
 for(let i=0;i<8;i++){
  const t=(i+1)/9
  part.grid('graphite',3,1,(u,v)=>edge(u,t+v*.038,-.013-.011*v))
 }

}

function boot(lid:Part){
 lid.grid('petrol',28,18,(u,v)=>{
  const x=(u*2-1)*.68,z=lerp(1.5,2.25,v)
  return [x,crown(x,z),skinZ(x,z)]
 })
 if(lid.spec?.spoiler)return
 const profile:UV[]=[[1.987,-.003],[2.008,.004],[2.048,.013],[2.112,.042],[2.169,.067],[2.18,.067],[2.187,.064],[2.19,.057],[2.179,.027],[2.175,.017],[2.182,.009],[2.184,-.002]]
 const lip=(u:number,v:number):P=>{
  const a=2*u-1
  const i=Math.min(Math.floor(v),profile.length-2)
  const [c,h]=profile[i].map((value,j)=>lerp(value,profile[i+1][j],v-i))
  const x=.667*a,z=c-.044*a**4
  return [x,crown(x,z)+h*(1-.16*a**10),skinZ(x,z)]
 }
 // The front flange gets intermediate samples, otherwise the spoiler
 // bridges through a folded rear deck when the trunk is pushed upward.
 const count=profile.length-1+12
 lid.grid('cream',32,count,(u,v)=>{
  const j=Math.round(v*count)
  return lip(u,j<=16?j/4:j-12)
 })
 lid.tube('graphite',samples(32,u=>lip(u,10)),.003,4)
 for(const u of [0,1])lid.face('cream',profile.map((_,i)=>lip(u,i)))
}

export function body(add:Add){
 const core=add('chassis_core')
 const doors:Part[]=[]
 for(const s of [-1,1]){
  const tag=s===-1?'left':'right'
  const fender=add('fender_front_'+tag,[s*.76,.84,-.805])
  const front=add('door_front_'+tag,[s*.85,.65,-.766])
  const rear=add('door_rear_'+tag,[s*.85,.64,.175])
  const quarter=add('fender_rear_'+tag,[s*.79,.846,1.02])
  well(fender,s,-axle)
  well(quarter,s,axle)
  panel(fender,s,-seam,-axle-outer,7)
  panel(fender,s,-axle+outer,-.766,4)
  panel(front,s,-.766,.175,19)
  panel(rear,s,.175,axle-outer,18,core)
  panel(quarter,s,axle+outer,seam,7)
  corner(fender,s,-1)
  corner(quarter,s,1)
  if(!core.spec?.livery)graphics(core,s,rear)
  details(front,rear,fender,quarter,s)
  doorCard(rear,core,s)
  doors.push(rear)
  for(const [from,to] of [[-2.25,-.985],[1.5,2.25]]){
   core.tube('graphite',samples(38,t=>[s*.68,deck(lerp(from,to,t)),skinZ(.68,lerp(from,to,t))]),.0026,5)
  }
 }
 bonnet(add('hood',[0,.97,-.985]))
 boot(add('trunk_lid',[0,1,1.508]))
 return doors
}
