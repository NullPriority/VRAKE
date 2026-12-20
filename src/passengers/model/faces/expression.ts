import {mix,type P} from '../builder'
import {Head,ash,clamp,gaussian,pearl,sides,wave} from './shape'

function eye(h:Head,s:number,blink:number,call:number){
 const {i,b,face}=h
 const x=h.eyeX,y=h.eyeY+(s>0?[1.6,-1.7,1.8,1.7][i]:0)
 const width=[20,19.4,19.6,20.9][i]
 const rise=[3.7,1.4,2.73,2.1][i]
 const lift=[s>0?10.6:8.5,s<0?9:6.8,s>0?8.6:6.4,s>0?13.89:11.6][i]
 const drop=[6.3,4.3,2.3,9.03][i]
 const slope=(t:number)=>Math.sqrt(Math.max(0,1-t*t))
 const center=(t:number)=>y+rise*t*.62
 const relaxedTop=(t:number)=>center(t)+lift*slope(t)*(1-.19*t)
 const relaxedBottom=(t:number)=>center(t)-drop*slope(t)*(1+.08*t)
 const closed=(t:number)=>center(t)-drop*.65*slope(t)
 const top=(t:number)=>mix(relaxedTop(t),closed(t),blink)
 const bottom=(t:number)=>mix(relaxedBottom(t),closed(t),blink)
 // The outer corner follows the curvature of the skull. The corneal bulge
 // is strongest at the iris and falls off continuously into both canthi.
 const globe=(t:number,k:number,d=0)=>face(s*(x+t*width),k,d+1.2+7.7*Math.max(0,1-t*t)*(1-.45*((k-y)/16)**2))
 const edge=(u:number)=>-Math.cos(Math.PI*u)
 b.finish(.29,.02,.24)
 h.grid(pearl,18,5,(u,v)=>{
  const t=edge(u)
  return globe(t,mix(bottom(t),top(t),v))
 },(u,v)=>.77+.24*wave(.7,u)-.19*v*v)
 const pupil=(i===1?-.15:i===3?.15:.04)*s-.053
 const irisRadius=[9.4,8.4,8.2,10.2][i]
 const tint=[0x995127,0x633127,0x72392c,0x72502c][i]
 // Sweep vertically clipped iris discs between the two eyelids. Bright
 // catchlights are also placed on the convex surface in local head space.
 const iris=(color:number,r:number,d:number)=>{
  h.grid(color,12,4,(u,v)=>{
   const phase=edge(u)
   const t=pupil+r*phase/width
   const m=center(pupil)+[1.4,.5,2.6,.6][i]+r*slope(phase)*(2*v-1)
   return globe(t,Math.min(top(t),Math.max(bottom(t),m)),d-3*blink)
  },(_,v)=>1.25-.52*v)
 }
 iris(0x23131b,irisRadius+.78,.52)
 iris(tint,irisRadius,1)
 iris(0x15101c,irisRadius*.68,1.49)
 const shine=(t:number,delta:number,r:number)=>{
  const k=clamp((y+delta-bottom(t))/Math.max(.001,top(t)-bottom(t)))
  h.ball(0xfffdf3,globe(t,mix(bottom(t),top(t),Math.min(.84,Math.max(.095,k))),2.05-4*blink),[r,r*.94*(1-blink),.52],7,4)
 }
 shine(pupil+.156*s,lift*.45,i===3?2.2:1.81)
 shine(pupil-.18*s,-drop*.45,.83)
 b.finish(.64)
 for(const upper of [true,false]){
  const border=upper?top:bottom,sign=upper?1:-1
  h.grid(upper?h.shade:h.skin,18,4,(u,v)=>{
   const t=edge(u)
   const k=border(t),height=sign*(upper?7.1:5.8)*slope(t)+(upper?relaxedTop(t):relaxedBottom(t))-k
   const p=globe(t,k,1)
   return [p[0],k+height*v,mix(p[2],face(p[0],k+height*v,.3)[2],v)-1.7*wave(1,v)]
  },(u,v)=>upper?.8+.27*v:.87+.14*v)
  h.trace(upper?ash:0x6e3526,15,u=>globe(edge(u),border(edge(u)),1.53),u=>.25+(upper?(i%2===0?2.28:1.66):.69)*wave(.81,u))
 }
 if(i%2===0)for(const d of [0,1]){
  h.trace(ash,4,u=>face(s*(x+width-3.4+(8.45-d*2)*u),top(.86)+u*(1.2+d*3.22),4.6*(1-u)),u=>.19+1.63*(1-u))
 }
 const crease=[0x8a422c,0x672f21,0xb36b52,0xad5d35][i]
 h.trace(crease,11,u=>{
  const t=edge(u)*.92
  return face(s*(x+t*width),relaxedTop(t)+5.5*slope(t)+1-2*blink,1.2)
 },u=>.12+.77*wave(1,u))
 if(i===2||i===1){
  h.trace(crease,9,u=>{
   const t=edge(u)*.83+.12
   return face(s*(x+t*width),bottom(t)-5.22*slope(t)-.65,1.55)
  },u=>.17+.64*wave(1,u))
  for(let j=0;j<2;j++)h.trace(crease,4,u=>face(s*(x+width+.4+u*8.5),y+1.3-u*(2+j*4),.9),u=>.25+.54*wave(1,u))
 }
 const innerY=[s===1?121:118,s===1?119:126,s===1?129:124,s===1?135:130][i]
 const centerY=[s===1?134:126,s===1?128:134,s===1?138:133,s===1?143:139][i]
 const outerY=[s===1?125:120,s===1?122:127,s===1?126:121,s===1?128:126][i]
 const arch=(u:number)=>mix(innerY,outerY,u)+Math.sin(u*Math.PI*.95)**1.7*(centerY-(innerY+outerY)*.5)
 // Tapered, lifted brows use an elliptical section on the face rather
 // than a line of balls. Preserve a bold read at boarding camera scale.
 const brow=(u:number,k:number,d:number):P=>{
  const x=s*mix([14,11,15,13][i],[72,76,74,67][i],u)
  const w=[6.4,9.1,6.75,8.62][i]*(1-.91*u*u)*(.26+.94*wave(.43,u))
  return face(x,arch(u)+w*k-2.4*blink+call*(s>0?10:5)*(1-u*u),d)
 }
 b.finish(.73)
 h.grid(i===1?0x23181b:h.hair,14,7,(u,v)=>brow(u,2*v-1,1.14+3.74*wave(.77,v)),(u,v)=>.68+v*.31)
 for(let j=0;j<3;j++)h.trace(h.light,6,u=>brow(.025+.3*u+.14*j,-.56+.99*u,4.88),u=>.064+.38*wave(.84,u),4)
}

function mouth(h:Head,call:number){
 const {i,b,face}=h
 const width=[35,38,44,40.5][i]-6*call
 const y=[41,42.6,40,42.1][i]-call*1.5
 const rise=[7.8,6.8,13,10.8][i]*(1-call*.55)
 const skew=[6.2,-5.05,2.71,-3.65][i]
 const gap=[2.7,2.4,14,10.6][i]+call*[16,12,10,13][i]
 const arch=(u:number)=>Math.max(0,1-u*u)**.7
 const top=(u:number)=>y+skew*u+rise*u*u+.28*gap*arch(u)+.88*gaussian((Math.abs(u)-.24)/.16)
 const bottom=(u:number)=>top(u)-gap*arch(u)
 const upper=[0x953e35,0x67322c,0x9c302e,0x934735][i]
 const lower=[0xc66053,0x974d42,0xcd4b43,0xb26450][i]
 b.finish(.68)
 const lipPoint=(u:number,v:number)=>face(u*width,mix(bottom(u),top(u),v),1.88)
 h.grid(0x421c27,26,5,(u,v)=>lipPoint(2*u-1,v),(_,v)=>.84-.22*v)
 if(i===2)h.grid(0xdc5c63,16,2,(u,v)=>{
  const k=1.09*(u-.5)
  return face(k*width,bottom(k)+v*4*wave(.68,u),2.44)
 })
 b.finish(.34,.04,.18)
 for(const up of [true,false]){
  const edge=up?top:bottom
  const height=(up?1:-1)*(up?[3.7,5.4,4.5,3.81][i]:[6.21,7.3,6.55,5.86][i])
  h.grid(up?upper:lower,28,4,(u,v)=>{
   const t=u*2-1
   return face(t*width,edge(t)+height*v*arch(t),mix(3.07,.35,v)+2.68*wave(.86,v)*arch(t))
  },(u,v)=>.86+.14*wave(1,u)+.079*wave(1,v))
 }
 if(i!==1){
  const extent=[.773,.68,.837,.843][i],teeth=i===0?6:8
  for(let j=0;j<teeth;j++)h.grid(pearl,3,3,(u,v)=>{
   const x=extent*(2*(j+u)/teeth-1)
   const height=Math.min(7.8,gap*[.68,0,.51,.61][i])*(.89+.11*wave(.54,u))*arch(x)
   return face(x*width,top(x)-v*height,2.4+.39*wave(.68,u)+.11*v)
  },(u,v)=>.84+.13*wave(.47,u)+.06*v)
 }
 b.finish(.72)
 for(const s of sides){
  const pt=top(s)
  h.trace(upper,6,u=>face(s*(width+3.52*u-1.23),pt+3-(u*7.22),1.14),u=>.104+1.07*wave(.77,u))
  if(i===2||i===1)h.trace(h.shade,10,u=>face(s*(width+5.25-15*u*u),pt-6+23*u,1),u=>.15+.751*wave(1,u))
 }
}

export function expression(h:Head,blink=0,call=0){
 for(const s of sides)eye(h,s,blink,call)
 mouth(h,call)
}
