import { lerp, tau, type Finish, type P, type Part, type UV } from './forge'
import {strake} from './spec'

/**
 * Spinning rim and brake disc plus the steered caliper. X is wheel spin, +Y is 12 o'clock.
 * All sections below use fractions of the tire half-width and tire radius.
 * This keeps the tire tread, flange and hub inside the same physical sweep.
 */
export function wheel(rotor:Part,carrier:Part,sign:number,disc:Part=rotor){
 const tires=rotor.spec?.tune.tires??0,style=rotor.spec?.wheels??0
 const R=strake.tireRadius+.02*tires,W=strake.tireWidth*.5+.01*tires
 const radial=(x:number,r:number,a:number):P=>[sign*W*x,R*r*Math.cos(a),R*r*Math.sin(a)]
 const offset=(x:number,r:number,a:number,t:number):P=>
  [sign*W*x,R*(r*Math.cos(a)-t*Math.sin(a)),R*(r*Math.sin(a)+t*Math.cos(a))]
 // An indexed periodic strip avoids a lighting seam across the wheels at twelve o'clock.
 let lathe=rotor
 const ring=(finish:Finish,section:UV[],n=48)=>{
  const base=lathe.positions.length/3
  for(const [x,r] of section)for(let j=0;j<n;j++)lathe.vertex(radial(x,r,j*tau/n),finish)
  for(let i=0;i<section.length-1;i++)for(let j=0;j<n;j++){
   const a=base+n*i+j,b=base+n*i+(j+1)%n
   lathe.indices.push(a,b,b+n,a,b+n,a+n)
  }
 }
 // Tune the authored finish locally, including reflected light in the barrel and
 // contact darkening. The mesh carries these values without extra materials.
 const shade=(part:Part,gain:number|P,draw:()=>void,roughness?:number,metalness?:number)=>{
  const start=part.colors.length
  draw()
  for(let i=start;i<part.colors.length;i++){
   part.colors[i]*=typeof gain==='number'?gain:gain[i%3]
   if(i%3===0&&roughness!==undefined)part.finish[i]=roughness
   if(i%3===1&&metalness!==undefined)part.finish[i]=metalness
  }
 }
 // Faceted recess or fastener on a plane normal to the axle.
 const dot=(part:Part,finish:Finish,a:number,r:number,x:number,radius:number,n=6)=>{
  const cap=Array.from({length:n},(_,i)=>offset(x,r+radius*Math.cos(i*tau/n),a,radius*Math.sin(i*tau/n)))
  part.face(finish,cap)
 }
 // Road tire, rounded outer shoulder and two fine moulded rings at the sidewall.
 const shoulder:UV[]=[[.53,.998],[.73,.992],[.84,.982],[.921,.963],[.971,.937],[.993,.912]]
 const inboard=shoulder.slice().reverse().map(([x,r]):UV=>[-x,r])
 const segments=64
 shade(rotor,[3.62,3.33,2.22],()=>ring('rubber',[
  [-.85,.75],[-1,.855],...inboard,[0,.999],...shoulder,[1,.893],[.992,.842],[.951,.79],[.898,.76]
 ],segments),.59)
 ring('tread',[[.971,.812],[.982,.816],[.981,.821]],segments)
 ring('tread',[[.999,.906],[1,.911],[.998,.915]],segments)
 // Raised sidewall ribs and size bands on either side of the inflation
 // valve. Narrow marks break up the broad black annulus in profile.
 for(let i=0;i<4;i++)for(let j=0;j<19;j++){
  const a=i*Math.PI/2+.49+j*.027
  const h=j%6<2?.023:.011
  shade(rotor,2.08,()=>rotor.grid('rubber',1,1,(u,v)=>
   radial(.998+.005*v,.849+h*v,a+.011*u-.014*v)))
 }
 const valve=radial(.88,.716,.72)
 rotor.tube('black',[valve,radial(.954,.695,.72)],.005,6)
 rotor.tube('steel',[radial(.957,.695,.72),radial(.98,.69,.72)],.005,6)
 // Swept shoulder kerfs taper into the sidewall. The crown is never over radius.
 for(const s of [-1,1]){
  for(let i=0;i<33;i++){
   const a=tau*i/33+(s<0?.079:0)
   // Sample tread bands at the same circular facets as the underlying casing.
   rotor.grid('tread',1,shoulder.length-1,(u,v)=>{
    const [x,r]=shoulder[Math.round(v*(shoulder.length-1))]
    const angle=a+.056*Math.sin(v*Math.PI*.5)+(.021-.008*v)*u
    const step=tau/segments
    const arc=step*(angle/step-Math.floor(angle/step)-.5)
    return radial(s*(x+.002*v),r*Math.cos(.5*step)/Math.cos(arc)+.0009,angle)
   })
  }
 }
 for(const x of [-.525,0,.525]){
  const y=x===0?1:.999
  ring('tread',[[x-.033,y],[x+.033,y]],segments)
 }
 // Dark recessed barrel, turned front return, narrow machined outer lip and shadow gap.
 shade(rotor,[.76,.67,.52],()=>ring('graphite',[[-.879,.76],[-.896,.726],[-.865,.675],[.516,.674],[.58,.686],[.59,.713],[.84,.715],[.893,.73]]),.61,.24)
 shade(rotor,[1.14,1,.72],()=>ring('trim',[[.893,.73],[.918,.742],[.921,.758]]))
 ring('aluminum',[[.918,.755],[.943,.761],[.937,.77]])
 ring('tread',[[.937,.77],[.932,.782]])
 // The brake disc and bell turn with the wheel, while the caliper follows steering.
 lathe=disc
 shade(disc,[.24,.27,.34],()=>ring('steel',[[-.24,.31],[-.24,.535],[-.212,.551],[-.005,.551],[.013,.541],[.013,.322]],36),.54,.3)
 ring('graphite',[[.008,.34],[.058,.308],[.074,.236],[.254,.193],[.299,.016]],24)
 ring('tread',[[-.3,.004],[-.29,.262],[-.35,.65]],24)
 for(let i=0;i<18;i++){
  const a=tau*i/18
  dot(disc,'black',a,.49,.019,.0094,5)
  dot(disc,'black',a+.092,.414,.019,.008,5)
 }
 lathe=rotor
 // Forged five-lobed hub and a two-stage cap. Dark pockets retain the five hex heads.
 const nickel:P=[2.8,2.4,1.95]
 shade(rotor,nickel,()=>ring('graphite',[[.257,.168],[.34,.247],[.453,.238],[.517,.144],[.516,.092]],30))
 ring('black',[[.512,.119],[.548,.112],[.55,.081]],25)
 shade(rotor,[.5,.5,.68],()=>ring('steel',[[.544,.106],[.573,.103],[.586,.093]],25))
 shade(rotor,[.18,.2,.24],()=>dot(rotor,'steel',0,0,.587,.094,25),.5,.27)

 type Rib=[height:number,radius:number,half:number]
 const web:Rib[]=[
  [.47,.171,.128],[.48,.216,.11],[.545,.266,.094],[.752,.423,.093],
  [.899,.572,.098],[.891,.666,.109],[.884,.718,.134]
 ]
 const face:Rib[]=[
  [.5,.236,.045],[.556,.257,.068],[.601,.284,.073],[.782,.423,.076],
  [.937,.572,.081],[.929,.666,.085],[.922,.7,.095],[.895,.723,.092]
 ]
 const rib=(sections:Rib[],v:number)=>sections[Math.round(v*(sections.length-1))]
 const bevel:UV[]=[[-1,.049],[-.974,.014],[-.88,.003],[0,0],[.88,.003],[.974,.014],[1,.049]]
 for(let i=0;i<5;i++){
  const a=.151+tau*i/5
  const lug=a+Math.PI/5
  const socket=(x:number,r:number,n:number)=>Array.from({length:n},(_,j)=>
    offset(x,.162+r*Math.cos(tau*j/n),lug,r*Math.sin(tau*j/n)))
  rotor.loft('trim',socket(.488,.052,8),socket(.52,.042,8))
  dot(rotor,'black',lug,.162,.521,.043,8)
  rotor.loft('graphite',socket(.522,.022,6),socket(.548,.016,6))
  shade(rotor,[.136,.137,.17],()=>dot(rotor,'steel',lug,.162,.55,.016),.51,.34)

  if(style)continue
  // Each spoke has a dark load-bearing web. It flares into the rim and the central
  // star. A separate, softly bevelled machined face follows the convex casting.
  const spine=(x:number,r:number,t:number)=>offset(x,r,a+.1*(r-.22)-sign*.062*Math.sin((r-.2)*6),t)
  shade(rotor,nickel,()=>rotor.grid('graphite',1,web.length-1,(u,v)=>{
   const [x,r,h]=rib(web,v)
   return spine(x,r,(2*u-1)*h)
  }))
  for(const side of [-1,1])shade(rotor,nickel,()=>rotor.grid('graphite',2,web.length-1,(u,v)=>{
   const [x,r,h]=rib(web,v)
   return spine(u===0?x:u===.5?x-.027:x-.27,r,side*(h+(u===0?0:.008)))
  }))
  rotor.grid('graphite',1,web.length-1,(u,v)=>{
   const [x,r,h]=rib(web,v)
   return spine(x-.27,r,(2*u-1)*(h+.008))
  })
  shade(rotor,[1.14,1.07,.96],()=>rotor.grid('aluminum',bevel.length-1,face.length-1,(u,v)=>{
   const [x,r,h]=rib(face,v)
   const [t,drop]=bevel[Math.round(u*(bevel.length-1))]
   return spine(x-drop,r,t*h)
  }),.26,.57)
 }
 if(style){
  // Each face is a casting with a bevel, a return and an inset web. The
  // mesh style crosses two contra-swept layers, the fan has pitched vanes.
  const count=[0,6,9,17,12][style]
  if(style===4){
   ring('aluminum',[[.56,.201],[.713,.255],[.87,.36],[.906,.39],[.91,.512],[.88,.547]],48)
   ring('graphite',[[.88,.547],[.745,.551],[.694,.66],[.856,.665]],48)
  }
  ring('aluminum',[[.83,.67],[.896,.68],[.907,.718],[.885,.726]],48)
  ring('tangerine',[[.898,.68],[.912,.689],[.912,.697]],48)
  for(let i=0;i<count;i++){
   const a=tau*i/count
   for(const direction of style===2?[-1,1]:[1]){
    const spoke=(u:number,v:number,drop=0)=>{
     const r=lerp(style===4?.51:.21,.708,v)
     const sweep=style===2?.37*direction:style===3?.31:style===1?-.07:.04
     const t=2*u-1
     const w=style===1?.073+.038*(v*2-1)**4:style===2?.024:style===3?.026+.047*v:.081
     const depth=style===4?.91:.5+(style===3?.356:.423)*Math.sin(1.67*v)+.041*direction
     const tilt=style===3?.086*t:0
     return offset(depth-.021*t**6-drop+tilt,r,a+v*sweep*sign,w*t)
    }
    rotor.grid('aluminum',4,6,spoke)
    if(style===3){
     rotor.grid('steel',1,6,(u,v)=>spoke(.91+.09*u,v,-.012))
     rotor.grid('graphite',1,6,(u,v)=>spoke(.16*u,v,-.006))
    }
    for(const e of [0,1])rotor.grid('graphite',2,6,(u,v)=>spoke(e,v,.15*u))
    if(style===1)rotor.grid('graphite',2,4,(u,v)=>spoke(.36+.28*u,.19+.6*v,-.012))
   }
   if(style===4)dot(rotor,'graphite',a,.46,.915,.033,7)
   if(style===2)for(let j=0;j<3;j++)dot(rotor,'steel',a+tau*j/27,.716,.922,.013,6)
  }
 }
 // Orange caliper over the rearward edge of the disc. The castings sit
 // outside the swept spoke and disc volumes. The rear bridge clears the rim.
 const caliper=(finish:Finish,start:number,end:number,section:UV[])=>{
  const at=(u:number,i:number)=>{
   const [x,r]=section[i],k=Math.abs(2*u-1)**6
   return radial(x*(1-k*.16),r+(section[0][1]+.078-r)*k*.32,start+(end-start)*u)
  }
  carrier.grid(finish,8,section.length,(u,v)=>at(u,Math.round(v*section.length)%section.length))
  for(const end of [0,1])carrier.face(finish,section.map((_,i)=>at(end,i)))
 }
 shade(carrier,.58,()=>caliper('tangerine',.82,2.27,[[.109,.386],[.173,.397],[.262,.468],[.276,.558],[.201,.605],[.085,.577]]))
 shade(carrier,.64,()=>caliper('tangerine',.93,2.16,[[.083,.562],[.19,.604],[-.3,.602],[-.322,.566]]))
 shade(carrier,.93,()=>caliper('tangerine',.954,2.136,[[.18,.44],[.292,.457],[.322,.487],[.323,.537],[.263,.583],[.16,.58]]))
 for(const a of [1.05,1.53,2.04])dot(carrier,'graphite',a,.514,.326,.008)
}
