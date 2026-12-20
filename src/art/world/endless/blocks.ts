import type {Solid,DistrictTheme as Theme} from '../../../contracts'
import {District} from '../../../scenery/mesh'
import {local} from '../../../trackside/mesh'
import {streetPoint,walkDepth,type EndlessPiece} from '../../../world/endless'


const cream=0xffefca,bronze=0x87614b,glazing=0x19303e
const plaster=[0xeaa96a,0xcd7453,0xe8dac0,0x9aa995,0xc46443,0xdba689,0xadc2b8,0xffd675]
const fabric=[0x1f7578,0xee6739,0xae3321,0x3c7751,0x275770,0x973951,0xc54c28]

/** Six-metre party-wall modules. The toe, shop jambs and pilasters
 * mark the inner collision face. Recess window glass behind it so
 * the sidewalk and any car sliding against the building remain clear. */
export function shopHouse(d:District,s:Solid,m:EndlessPiece,index:number,theme:Theme='city',corner=0,detail=d){
 const side=m.plaza!
 const a=streetPoint(m,0,side*m.widthA*.5)
 const b=streetPoint(m,1,side*m.widthB*.5)
 const ground=(a.y+b.y)*.5
 const span=Math.min(s.size.z,Math.hypot(b.x-a.x,b.z-a.z))
 shopFront(d,s,side,ground,span,Math.floor(m.station/6),index,m.branch==='stunt',theme,corner,detail,
  Math.max(0,Math.min(.83,walkDepth(Math.min(m.widthA,m.widthB))*6/span-3.45)))
 // A narrowing outside wall is the first thing seen on a long landing.
 // Point the driver down its length, back toward the through street.
 if(m.widthA-m.widthB>1.45&&m.widthA>6&&m.station%18===0){
  const f=local(s),y=ground+8.05-s.p.y
  const point=(x:number,h:number,z:number)=>f(-side*(s.size.x*.5+z),y+h,side*x)
  const r=Math.min(2.6,span*.41),ink=m.alley?0xffad32:m.branch==='stunt'?0xffd22a:m.branch==='fast'?0xff3944:0x319eff
  d.quad(point(-r,-1.04,.75),point(-r,1.04,.75),point(r,1.04,.75),point(r,-1.04,.75),glazing)
  for(const n of [-1,0,1]){
   const center=n*r*.585
   for(const k of [-1,1]){
    const mark=(q:number,t:number)=>point(center+side*(.69*q-.51*t-.076),k*.79*q,.77)
    d.quad(mark(0,0),mark(1,0),mark(1,1),mark(0,1),ink)
   }
  }
 }
}
export function shopFront(d:District,s:Solid,side:number,ground:number,span:number,n:number,index:number,stunt=false,theme:Theme='city',corner=0,detail=d,stepLimit=0){
 const depth=s.size.x,f=local(s)
 const top=s.p.y+s.size.y*.5-ground
 const base=Math.min(-2,s.p.y-s.size.y*.5-ground)
 const r=span/2
 // A shallow wedge at a junction cannot carry projecting risers or
 // handrails. Keep the building shell fixed and compress only the trim.
 const at=(x:number,y:number,z:number)=>{
  const face=z<0&&y<=3.15?z*stepLimit/.83:z
  return f(side*(face-depth*.5),ground+y-s.p.y,side*x)
 }
 const front=(w:number,lo:number,hi:number,z:number,tile:number,tint:number,light=.9)=>{
  d.quad(at(-w,lo,z),at(-w,hi,z),at(w,hi,z),at(w,lo,z),tint,tile,light)
 }
 const seed=Math.abs(n+index*19+(side>0?5:0)+(stunt?2:0))
 const style=(Math.floor(seed/3)*3+index)%8
 const shop=(Math.floor(seed/3)*5+seed%3)%7
 const body=theme==='dirt'?0xb88463:plaster[style]
 const shade=fabric[shop]
 const foot=Math.min(1.85,(-base-2)*.92)
 const floor=4.94+foot
 // Gauge the width from the curb chord so only the blank backing
 // and return walls overlap at an angled joint, never printed windows.
 const skin=.128+(n%2)*.024
 const snow=theme==='snow',rustic=theme==='dirt'
 const rim=snow?0xf6fcff:rustic?0x664539:cream
 const commercial=corner!==0||seed%3===0||seed%8===4
 const recess=commercial?.08:.85
 d.block(at,0,(top+base)/2,(depth+recess+.05)/2,s.size.z,top-base,depth-recess-.05,body)
 const ashlar=snow?0x94aabb:rustic?0xaa724c:seed%2?0x9d8670:0xba9f7f
 front(r-.025,base,.14+foot,.033,15,0x54382b,.43)
 // Individual staggered courses stop at the angled foundation line.
 for(let row=0;row<Math.ceil((foot+.35)*3);row++){
  const y=foot+.14-row*.335
  const w=span/7
  for(let k=0;k<8;k++){
   const l=Math.max(.055,k*w-(row%2)*w*.5),t=Math.min(span-.055,(k+1)*w-(row%2)*w*.5)
   if(t<=l)continue
   const stone=(x:number,h:number)=>at(x-r,h,.021)
   detail.quad(stone(l,y-.33),stone(l,y),stone(t-.012,y),stone(t-.012,y-.33),ashlar,15,.84)
  }
 }
 // Highlighted chamfer on the painted masonry belt, dark return below.
 const belt=(x:number,w:number,y:number,z:number,h:number,c:number)=>{
  const a=x-w/2,b=x+w/2
  const tip=z-.062
  detail.quad(at(a,y,z),at(a,y+h*.26,tip),at(b,y+h*.26,tip),at(b,y,z),bronze)
  detail.quad(at(a,y+h*.26,tip),at(a,y+h*.73,tip),at(b,y+h*.73,tip),at(b,y+h*.26,tip),c)
  detail.quad(at(a,y+h*.73,tip),at(a,y+h,z),at(b,y+h,z),at(b,y+h*.73,tip),rim)
 }
 belt(0,span-.18,floor-.14,-.025,.16,rim)
 // Open cross streets expose the backs of the next terrace.
 const rearBase=corner?floor:1
 const rearFloors=Math.max(1,Math.round((top-rearBase)/6.55))
 for(let j=0;j<rearFloors;j++){
  const h=(top-rearBase)/rearFloors,y=rearBase+j*h
  front(r-.14,y,y+h,depth+.035,4+style%4,0xdad7ca,.71)
  for(const k of [-1,1]){
   const x=k*(s.size.z/2+.017)
   d.quad(at(x,y,.18),at(x,y+h,.18),at(x,y+h,depth-.16),at(x,y,depth-.16),0xe4dcce,4+style%4,.73)
  }
 }
 // Wrap the entrance around exposed party walls at the head of a run.
 // Keep the veneer inside the existing overlap beyond the curb chord.
 if(corner){
  const x=corner*side*(s.size.z/2+.024)
  const face=(z:number,y:number)=>at(x,y,corner*side>0?z:depth-z)
  d.quad(face(.18,base),face(.18,floor),face(depth-.16,floor),face(depth-.16,base),body)
  const sidePanel=(l:number,r:number,y:number,h:number,c:number)=>{
   const p=(z:number,v:number)=>at(x+Math.sign(x)*.024,v,z)
   detail.quad(p(l,y),p(l,y+h),p(r,y+h),p(r,y),c)
  }
  sidePanel(.22,depth-.22,foot+.5,3.72,glazing)
  for(let k=0;k<3;k++){
   const x=1.08+k*1.4
   const q=(z:number,y:number)=>at(corner*side*(s.size.z/2+.07),foot+y,z)
   detail.quad(q(x-.64,.62),q(x-.64,4.08),q(x+.64,4.08),q(x+.64,.62),0xffffff,style%4)
  }
  for(const z of [.19,depth-.17])d.block(at,x,floor/2,z,.08,floor,.17,rim)
  for(const y of [floor,top-.2])d.block(at,x,y,depth/2,.19,.21,depth,rim)
  d.quad(face(.16,base),face(.16,foot+.12),face(depth-.15,foot+.12),face(depth-.15,base),bronze)
 }
 if(commercial){
  front(r-.115,.12+foot,floor,recess,8+shop,0xffffff,.68)
  const y=foot+3.59,w=span-.61
  for(const k of [-1,1]){
   const x=k*(r-.34)
   detail.block(at,x,foot*.5-.15,-.012,.58,foot+1.12,.16,ashlar)
   belt(x,.642,foot+.31,-.103,.18,rim)
   if(foot>.25){
    const cx=x-k*.78
    detail.quad(at(cx-.32,foot-.23,-.013),at(cx-.32,foot+.06,-.013),at(cx+.32,foot+.06,-.013),at(cx+.32,foot-.23,-.013),glazing)
    for(let n=0;n<4;n++){
     const h=foot-.195+n*.065
     detail.quad(at(cx-.31,h,-.026),at(cx-.31,h+.023,-.026),at(cx+.31,h+.023,-.026),at(cx+.31,h,-.026),bronze)
    }
   }
  }
  // Enamel trim around the commercial sign and recessed foot rail.
  detail.block(at,0,foot+4.77,.024,span-.16,.11,.044,rim)
  const door=(r-.115)*.218
  const width=(span-.23)*.226
  // Split the sill at a level shop entrance. Reduce the tread depth on
  // steeper blocks so all steps stay inside the furnishing-free edge.
  const rises=Math.max(1,Math.ceil((foot+.15)/.215))
  for(let i=0;i<rises;i++){
   const h=(foot+.145)*(i+1)/rises
   const z=.085-.84*(1-i/rises)
   detail.block(at,door,h-.124,z+.42/rises,width+.2,.25,.86/rises,ashlar)
   belt(door,width+.21,h-.075,z,.077,rim)
  }
  for(const k of [-1,1]){
   const stop=door+k*(width/2+.04)
   const span=Math.abs(k*(r-.14)-stop)
   detail.block(at,stop+k*span*.5,foot+.31,.027,span,.17,.05,glazing)
   belt(stop+k*span*.5,span,foot+.38,.006,.08,ashlar)
   detail.block(at,stop,foot+1.42,.035,.085,2.47,.11,bronze)
  }
  detail.block(at,door+width*.33,foot+1.95,-.065,.045,.53,.052,0xe2b368)
  for(let i=0;i<9;i++){
   const x=w*(i/9-.5),xx=x+w/9
   const tint=snow?rim:seed%2&&i%2?cream:shade
   d.quad(at(x,y,-.89),at(x,y+.43,.04),at(xx,y+.43,.04),at(xx,y,-.89),tint)
   const drop=seed%2?.19:.14
   d.quad(at(x,y-drop,-.89),at(x,y,-.89),at(xx,y,-.89),at(xx,y-drop,-.89),snow?shade:tint)
   detail.quad(at(x,y-drop,-.895),at(x,y-drop+.019,-.895),at(xx,y-drop+.019,-.895),at(xx,y-drop,-.895),rim)
   if(seed%2===0)detail.tri(at(x,y-drop,-.89),at((x+xx)/2,y-drop-.09,-.89),at(xx,y-drop,-.89),tint)
  }
 }else{
  const sign=seed%2?1:-1
  const door=sign*(r-1.26)
  const panel=(x:number,w:number,y:number,h:number,z:number,c:number)=>{
   detail.quad(at(x-w/2,y,z),at(x-w/2,y+h,z),at(x+w/2,y+h,z),at(x+w/2,y,z),c)
  }
  // A shaded entry vestibule with three stone treads inside the lot.
  front(r-.04,foot+.13,floor,recess,15,glazing,.48)
  d.quad(at(door-.82,foot+.3,.83),at(door-.82,foot+3.68,.83),at(door+.82,foot+3.68,.83),at(door+.82,foot+.3,.83),shade)
  panel(door,1.64,foot+.3,3.38,.822,cream)
  panel(door,1.42,foot+.45,3.08,.81,shade)
  for(const k of [-1,1]){
   panel(door+k*.31,.5,foot+1.66,1.66,.8,seed%4===1?0xffce86:glazing)
   panel(door+k*.31,.5,foot+.68,.77,.8,bronze)
  }
  panel(door+.55,.087,foot+1.27,.33,.77,cream)
  // Brass letter slot, transom and lantern inside the door reveal.
  panel(door,.57,foot+1.24,.084,.78,cream)
  panel(door,1.43,foot+3.72,.52,.83,shade)
  for(const k of [-1,0,1])panel(door+k*.45,.39,foot+3.78,.41,.81,0x85afad)
  detail.block(at,door,foot+3.92,.33,.24,.39,.24,0xffd585)
  detail.block(at,door,foot+4.16,.33,.36,.11,.34,glazing)
  for(let j=0;j<3;j++){
   const y=foot+.3+j*.16,z=.02+j*.26,w=.965
   belt(door,w*2,y-.06,z,.065,rim)
   detail.quad(at(door-w,y-.17,z),at(door-w,y,z),at(door+w,y,z),at(door+w,y-.17,z),rim)
   detail.quad(at(door-w,y,z),at(door-w,y,z+.26),at(door+w,y,z+.26),at(door+w,y,z),rim)
  }
  // Dark inset returns, beveled brass pulls, and a slim descending rail.
  for(const k of [-1,1]){
   const x=door+k*.814
   detail.quad(at(x,foot+.62,.045),at(x,foot+3.68,.045),at(x,foot+3.68,.83),at(x,foot+.62,.83),k===1?bronze:0x473c3b)
   if(foot>.15||seed%4===1){
    for(let i=0;i<3;i++){
     const h=i*(foot+.5)/2,z=-.68+i*.66
     detail.block(at,x,h+.648,z,.051,1.04,.051,glazing)
    }
    for(const q of [.26,1.12]){
     const a=q+.02,b=q+foot+.56
     detail.quad(at(x,a,-.74),at(x,a+.061,-.74),at(x,b+.061,.68),at(x,b,.68),glazing)
     detail.quad(at(x-.032,a+.061,-.74),at(x+.032,a+.061,-.74),at(x+.032,b+.061,.68),at(x-.032,b+.061,.68),bronze)
    }
   }
  }
  const low=Math.max(1,Math.ceil((foot+.13)/.21))
  for(let i=0;i<low;i++){
   const y=(foot+.13)*(i+1)/low
   detail.block(at,door,y-.114,-.78*(1-(i+.5)/low),1.93,.23,.8/low,ashlar)
  }
  const x=-sign*1.04,w=span-2.11
  d.block(at,x,foot+2.5,.5,w,4.94,.77,body)
  d.quad(at(x-w*.5,foot+.31,.09),at(x-w*.5,floor,.09),
   at(x+w*.5,floor,.09),at(x+w*.5,foot+.31,.09),0xffffff,4+style%4,.64,.502,0)
  detail.block(at,x,foot+.79,.084,w-.2,.18,.15,rim)
  if(seed%2===0){
   const xp=x+sign*w*.219
   detail.block(at,xp,foot+1.03,-.12,w*.3,.27,.43,bronze)
   belt(xp,w*.32,foot+1.112,-.32,.092,shade)
   for(let j=0;j<7;j++){
    const q=xp+w*.039*(j-3),h=foot+1.32+Math.cos(j*5)*.055
    detail.tri(at(q-.16,foot+1.15,-.16),at(q,h+.095,-.28),at(q+.13,foot+1.15,-.24),j%2?0x49794a:0x286748)
    if(j%2)detail.quad(at(q-.04,h-.04,-.307),at(q-.031,h+.062,-.305),at(q+.047,h+.051,-.303),at(q+.046,h-.063,-.302),j%3?0xff9165:cream)
   }
  }
 }
 for(const k of [-1,1])d.block(at,k*(r-.15),floor*.5,.46,.226,floor,.92,rim)
 const count=Math.max(1,Math.round((top-floor)/6.55))
 const rise=(top-floor-.22)/count
 const bay=seed%5!==0
 const projection=bay?(rustic?.49:.84):.06
 // Each two-storey section wraps over three canted faces. A narrow
 // return lite on either side catches daylight along the street.
 const half=r-.08,inner=half*(seed%3===1?.52:.61)
 const xs=[-half,-inner,inner,half]
 const zs=[skin,-projection,-projection,skin]
 for(let j=0;j<count;j++){
  const y=floor+rise*j
  if(bay){
   for(let k=0;k<3;k++){
    const p=(i:number,h:number)=>at(xs[i],h,zs[i])
    d.quad(p(k,y),p(k,y+rise),p(k+1,y+rise),p(k+1,y),
     rustic?0xf5c597:0xffffff,k===1?4+style%4:style%4,.81)
    if(!j)d.quad(p(k,y),at(xs[k],y,1),at(xs[k+1],y,1),p(k+1,y),bronze)
   }
  }else front(half,y,y+rise,-projection,4+style%4,0xffffff,.78)
 }
 for(const sign of [-1,1]){
  const edge=sign*half
  d.quad(at(edge,floor,skin),at(edge,top,skin),at(edge,top,1),at(edge,floor,1),body)
  if(bay){
   const x=sign*inner
   d.quad(at(x-.059,floor,-projection-.02),at(x-.059,top,-projection-.02),
    at(x+.059,top,-projection-.02),at(x+.059,floor,-projection-.02),rim)
  }
 }
 const width=bay?2*inner:span-.13
 for(let j=0;j<count;j++){
  const y=floor+rise*j
  const w=width/2+.115,z=-projection-.125
  front(w,y-.019,y+.151,z,15,rim)
  belt(0,w*2,y+.122,z,.082,rim)
  if(j>0)belt(0,w*2,y-.116,z+.10,.10,shade)
  detail.quad(at(-w,y-.019,z),at(-w,y-.019,z+.25),at(w,y-.019,z+.25),at(w,y-.019,z),rim)
  detail.quad(at(-w,y+.151,z),at(-w,y+.151,z+.25),at(w,y+.151,z+.25),at(w,y+.151,z),rim)
 }
 // Wrought iron gallery and inclined ladder with a landing.
 if(seed%4===1){
  const z=-projection-.79,y=floor+.16,w=width*.46
  detail.quad(at(-w,y,z),at(-w,y,0),at(w,y,0),at(w,y,z),glazing)
  for(const h of [0,.88])detail.quad(at(-w,y+h,z),at(-w,y+h+.09,z),at(w,y+h+.09,z),at(w,y+h,z),glazing)
  for(let i=-6;i<=6;i++){
   const x=w*i/6
   detail.quad(at(x-.025,y,z),at(x-.025,y+.92,z),at(x+.025,y+.92,z),at(x+.025,y,z),glazing)
  }
  const p=(t:number,x:number)=>at(w*(1-2*t)+x,y+t*rise*.5,z+.13)
  for(const x of [-.21,.21])detail.quad(p(0,x),p(1,x),p(1,x+.063),p(0,x+.063),glazing)
  for(let i=1;i<11;i++)detail.quad(p(i/11,-.21),p(i/11+.018,-.21),p(i/11+.018,.25),p(i/11,.25),glazing)
 }
 d.block(at,0,top-.24,-.42,span,.25,1.21,shade)
 d.block(at,0,top-.06,.08,span+.055,.18,2.61,rim)
 belt(0,span,top-.41,-1.03,.174,shade)
 for(let i=-4;i<=4;i++){
  const x=i*span*.106
  const corbel=(x:number,y:number)=>at(x,y,-1.04)
  detail.quad(corbel(x-.083,top-.56),corbel(x-.108,top-.36),corbel(x+.108,top-.36),corbel(x+.083,top-.56),rim)
 }
 if(seed%3===1){
  const peak=top+1.64
  d.tri(at(-half,top,-.92),at(0,peak,-.92),at(half,top,-.92),body)
  const vent=(w:number,y:number,h:number,z:number,c:number)=>detail.quad(at(-w,y,z),at(-w,y+h,z),at(w,y+h,z),at(w,y,z),c)
  if(seed%2===0)for(const k of [-1,1]){
   const x=k*half
   detail.quad(at(x*.77,top+.035,-.95),at(x*.77,top+.138,-.95),at(0,peak-.211,-.95),at(0,peak-.321,-.95),shade)
   detail.tri(at(k*.74,top+.208,-.981),at(k*.74,top+.671,-.981),at(k*1.579,top+.208,-.981),rim)
  }
  vent(.55,top+.19,.83,-.966,rim)
  vent(.465,top+.25,.68,-.984,glazing)
  for(let i=0;i<6;i++)vent(.45,top+.3+i*.105,.057,-1.01,shade)
  belt(0,1.25,top+.13,-.95,.13,rim)
  for(const k of [-1,1]){
   const x=k*half
   d.quad(at(x,top,-1),at(x,top+.18,-1),at(0,peak+.18,-1),at(0,peak,-1),rim)
   d.quad(at(x,top+.18,-1),at(x,top+.18,depth),at(0,peak+.18,depth),at(0,peak+.18,-1),snow?rim:glazing)
  }
 }else if(seed%7===2){
  d.cylinder(at,0,top,depth*.51,1.37,1.28,2.35,glazing,9)
  d.cylinder(at,0,top+2.35,depth*.51,1.43,.04,.59,snow?rim:bronze,9)
 }else{
  d.block(at,inner*.74,top+.56,depth*.52,.76,1.19,.92,bronze)
  d.block(at,inner*.74,top+1.18,depth*.52,.88,.18,1.01,rim)
 }
 if(snow)d.block(at,0,top+.026,depth*.5,span,.095,depth,rim)
}

/** Flush enough for a wheel to mount, with a beveled curb at the edge.
 * Draw only on the outer shoulder of a lot that still owns a wall. */
export function sidewalk(d:District,m:EndlessPiece,theme:Theme='city',detail=d,first=false,last=false){
 const side=m.plaza
 if(!side)return
 const snow=theme==='snow',dirt=theme==='dirt'
 const row=Math.floor(m.station/6)
 const p=(t:number,u:number,h:number)=>{
  const width=m.widthA+(m.widthB-m.widthA)*t
  const end=Math.min(first?t:1,last?1-t:1)
  const rounding=Math.max(0,1-end*3.6)
  return streetPoint(m,t,side*(width*.5-u*walkDepth(width)*(1-.17*rounding*rounding)),h)
 }
 function strip(a:number,b:number,u:number,v:number,h:number,k:number,c:number,layer=d){
  layer.quad(p(a,u,h),p(a,v,k),p(b,v,k),p(b,u,h),c)
 }
 const pale=snow?0xecf6ff:dirt?0xc99a68:0xd8c9ae
 const joint=snow?0xafc0cd:dirt?0x91644b:0x71675e
 const curb=row%7===1&&!snow&&!dirt?0xcb4834:pale
 // Keep the bevel low enough for a tire to mount. Recess the joins
 // in the pedestrian path and set a warmer furnishing strip along the curb.
 const broad=Math.min(m.widthA,m.widthB)>4
 const paving=snow?0xc8d6de:dirt?0xb08e62:0xb8a290
 const stones=broad?4:2
 for(let j=0;j<4;j++){
  const a=j*.25,b=a+.25
  strip(a,b,0,.94,.034,.034,joint)
  for(let i=0;i<stones;i++){
   const u=i*.67/stones,v=(i+1)*.67/stones
   const tone=(i*3+j+row)%7===1&&!snow&&!dirt?0xc6b9a2:pale
   strip(a+.002,b-.002,u,v-.002,.046,.046,tone)
  }
  strip(a+.002,b-.002,.671,.934,.047,.047,paving)
  strip(a,b,.94,.967,.069,.069,curb)
  strip(a,b,.967,1,.069,.006,curb)
  if(!broad)continue
  if(j===0&&first||j===3&&last){
   // Carry the exposed slab around the return with a painted radius.
   const f=first&&j===0?0:1,into=f?-1:1
   for(let i=0;i<8;i++){
    const l=i*.106,r=l+.106
    const corner=(u:number,t:number,y:number)=>p(f+into*t,u,y)
    d.quad(corner(l,0,.066),corner(r,0,.066),corner(r,.031,.066),corner(l,.031,.066),curb)
    d.quad(corner(l,0,.066),corner(l,0,-.06),corner(r,0,-.06),corner(r,0,.066),joint)
   }
  }
  if(j===1&&row%5===1){
   // Recessed service vault with a brass pull and slotted cover.
   strip(.275,.471,.498,.635,.054,.054,glazing,detail)
   strip(.282,.464,.503,.63,.057,.057,0x77766d,detail)
   for(let i=0;i<7;i++)strip(.302+i*.021,.309+i*.021,.515,.618,.06,.06,0x514f48,detail)
   strip(.32,.426,.547,.588,.063,.063,bronze,detail)
  }
  if((row+j)%3===0){
   for(let i=1;i<7;i++){
    const start=a+.018+i*.026,u=.025+((row*47+i*79)%580)/1000
    strip(start,start+.004+i*.001,u,u+.012,.054,.054,0xaa9980,detail)
   }
  }
  // Thin contrasting course and staggered cobbles, batched into the
  // existing close-up building layer so distant blocks stay inexpensive.
  strip(a,b,.661,.668,.057,.057,bronze,detail)
  for(let k=0;k<3;k++){
   const u=.675+k*.085
   const tint=(row+k+j)%3===0?joint:paving
   for(let stone=0;stone<3;stone++){
    const start=a+stone/12
    strip(start+.003,start+.08,u,u+.079,.055,.055,tint,detail)
   }
  }
  if(j===2&&row%3===1){
   strip(a,b,.846,.926,.066,.066,glazing,detail)
   for(let k=0;k<8;k++)strip(a+k/32,a+k/32+.014,.846,.926,.07,.07,0x686560,detail)
  }
 }
}
