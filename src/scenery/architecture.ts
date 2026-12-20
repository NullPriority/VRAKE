import type {V} from '../contracts'
import {District,basis,choose,white,type RNG} from './mesh'

const ivory=0xf9e0b4,teak=0x663e2a,teal=0x216267,blue=0x1a3540,red=0xb84a2d
const shades=[0xc7532d,0x197071,0xf3a841,0x255568,0xb23524]
const fresh=[0xfffdba,0xfce791,0xcdfbc8,0xbada87,0x88bf84]
export function grove(d:District,p:V,r:RNG,size=1,evergreen=false){
 const a=basis(p,r()*Math.PI)
 if(evergreen){
  d.cylinder(a,0,-.38*size,0,.19*size,.109*size,4.2*size,teak,5)
  d.fronds(a(0,4.4*size,0),4.3*size,8.9*size,.3,0x7ea486,14)
  d.fronds(a(0,6.6*size,0),2.9*size,5.7*size,.6,0xb5d47b,14)
 }else{
  d.cylinder(a,0,-.3*size,0,.2*size,.07*size,3.79*size,0x503227,6)
  for(let i=0;i<6;i++){
   const h=i*2.399
   const q=a(Math.sin(h)*1.29*size,(3.67+r()*.88)*size,Math.cos(h)*1.29*size)
   const w=(2.25+r()*1.33)*size
   d.fronds(q,w,w*.91,h,choose(r,fresh),12,3)
  }
  d.fronds(a(0,5.4*size,0),4.1*size,3.58*size,r()*2,white)
 }
}

export function villa(d:District,p:V,h:number,r:RNG,w:number,depth:number,floors:number,detail=0,style=-1,snow=false){
 const a=basis(p,h),e=w*.5,k=depth*.5,y=3.31*floors
 const tile=style>=0?style:Math.floor(r()*8)
 const shade=choose(r,shades)
 const clay=r()>.26
 const ceramic=snow?15:clay?8:9
 const tint=choose(r,[0xfff5e7,0xffe8ca,0xfffbed,0xf2fbf9,white])
 const foundation=detail?Math.max(5,p.y+.18):5
 d.block(a,0,-foundation*.5,0,w-.062,foundation+.2,depth-.062,0xb6aca2,10,.61)
 // Upper-facade atlas orientation follows the window heads on all elevations.
 const face=(i:number,j:number,m:number,n:number)=>{
  const lo=a(i,0,j),hi=a(i,y,j),lo2=a(m,0,n),hi2=a(m,y,n)
  d.quad(lo,hi,hi2,lo2,tint,tile,.9,1,Math.max(0,1-floors/3))
 }
 face(-e,k,e,k);face(e,k,e,-k);face(e,-k,-e,-k);face(-e,-k,-e,k)
 const lip=snow?.5:detail?.42:.18
 const edge=e+lip,wide=k+lip,rise=Math.min(snow?3.2:2.5,(snow?.56:.38)*k+.33)
 const hip=(style===1||tile===2||tile===6)?.04:.53
 const left=a(-edge*(1-hip),y+rise,0),right=a(edge*(1-hip),y+rise,0)
 for(const s of [-1,1]){
  d.quad(a(-edge,y,s*wide),left,right,a(edge,y,s*wide),snow?(clay?0xe9f4ff:0xdcecf9):tint,ceramic,snow?.78:.92)
  d.tri(a(s*edge,y,-wide),s===1?right:left,a(s*edge,y,wide),snow?0xe5f0ff:tint,ceramic,.88)
 }
 if(!detail){
  // Broad overhangs throw a dark reveal across the eaves. The ridge,
  // chimney pots and capstones break up repeated silhouettes at distance.
  d.block(a,0,y-.12,0,2*edge,.24,2*wide,snow?0x573938:teak)
  if(snow)d.block(a,0,y+.014,0,2*edge+.06,.096,2*wide+.06,0xeef8ff)
  const marker=Math.abs(Math.floor(p.z*11+p.x*7))
  if(snow&&depth<7){
   d.block(a,0,y+rise,.015,edge*(1-hip)*2+.15,.115,.24,0xe4f4fd)
   // A thin skirt slips irregularly off the gutter. Darker blue on the
   // downward face and exposed bright lips pick up the low winter sun.
   for(const s of [-1,1]){
    const u=(i:number)=>(i/12-.5)*edge*1.96
    const skirt=(i:number)=>.16+.07*Math.sin(i*2.53+marker)+.09*Math.sin(.84*i+marker*s)
    for(let i=0;i<12;i++){
     const lo=u(i),hi=u(i+1)
     const tip=(x:number,h:number)=>a(x,y-h,s*(wide+.046))
     d.quad(tip(lo,skirt(i)),tip(lo,-.05),tip(hi,-.05),tip(hi,skirt(i+1)),0xe5f3ff,15,.69)
     if(i%4===marker%4){
      const x=(lo+hi)*.5
      d.tri(tip(x-.07,.05),tip(x,skirt(i)+.27),tip(x+.08,.05),0xaed4eb)
     }
    }
   }
  }
  if(marker%3!==1){
   const offset=(marker%2?-.21:.24)*w+(marker%7-3)*.28
   d.block(a,offset,y+rise-.14,.36,.84,1.84,.95,clay?0x864d3a:0x455661)
   d.block(a,offset,y+rise+.75,.36,1.08,.24,1.18,snow?0xf1fbff:0x3e3433)
  }
  if(depth<7){
   d.block(a,0,.16,0,w+.24,.35,depth+.43,0x9c9281,10)
   d.block(a,0,.39,0,w+.33,.12,depth+.52,snow?0xdceefb:0xd7b289)
   const band=snow?0x714a33:0xf6e7c7
   d.block(a,0,3.21,0,w+.21,.17,depth+.28,band)
   for(const s of [-1,1]){
    for(const flank of [-1,1])d.block(a,s*(e-.06),y*.5,flank*k,.19,y,.2,band)
    // A short panelled balcony on the street and the downhill elevation.
    if(marker%2===0){
     for(const n of [-1,1])d.block(a,-w*.17+n*w*.21,1.77,s*(k+.77),.17,2.93,.18,band)
     d.block(a,-w*.17,3.25,s*(k+.42),w*.48,.2,.95,band)
     d.block(a,-w*.17,3.72,s*(k+.82),w*.48,.78,.11,snow?0x875135:shade)
     d.block(a,-w*.17,4.13,s*(k+.82),w*.49,.072,.16,snow?0xe6f6ff:teak)
    }
   }
  }
  return
 }
 d.block(a,0,y-.15,0,w+.4,.29,depth+.48,teak)
 d.block(a,0,y+.025,0,w+.76,.12,depth+.75,shade)
 d.block(a,0,y+rise,0,w*(1-hip)+.4,.18,.21,teak)
 for(const s of [-1,1]){
  d.block(a,s*(e-.18),y*.5,k+.072,.19,y,.22,teak)
  d.block(a,s*(e-.08),y*.5,k-.31,.14,y,.14,ivory)
  const ledge=y-3.26
  d.block(a,s*(e+.08),ledge,0,.36,.22,depth+.22,ivory)
 }
 d.block(a,-w*.27,y+rise*.76,-.53,.77,1.92,.81,0xddac80,11)
 d.block(a,-w*.27,y+rise*.76+.99,-.53,.98,.24,.94,teak)
 const porch=tile%2===0
 const balcony=tile%3!==0&&floors>1
 const shadeHeight=3.13
 const pieces=porch?9:1
 for(let j=0;j<pieces;j++){
  const u=w*.87*(j/pieces-.5),z=k+1.66
  const col=j%2?ivory:shade
  const width=w*.87/pieces
  d.quad(a(u,2.6,z),a(u,shadeHeight,k+.03),a(u+width,shadeHeight,k+.03),a(u+width,2.6,z),col,15,.71)
  d.quad(a(u,2.31,z),a(u,2.6,z),a(u+width,2.6,z),a(u+width,2.31,z),col,15,.69)
 }
 if(!porch)for(let j=-1;j<=1;j++){
  const u=j*w*.254
  d.block(a,u,2.18,k+1.21,w*.215,.71,.065,shade)
  for(let k1=0;k1<2;k1++){
   const p=k+1.246
   d.quad(a(u-.27,2.05+k1*.16,p),a(u-.27,2.11+k1*.16,p),a(u+.29,2.19+k1*.16,p),a(u+.29,2.13+k1*.16,p),ivory)
  }
 }
 for(const s of [-1,1]){
  d.block(a,s*e*.82,3.14,k+.84,.116,.12,1.82,teak)
  d.cylinder(a,s*e*.82,2.51,k+1.56,.155,.168,.44,0xffb349,6)
  d.block(a,s*e*.82,2.96,k+1.56,.32,.09,.32,teak)
 }
 const blossom=r()<.48?13:12
 if(balcony){
  const floor=3.34
  d.block(a,0,floor,k+.64,w-.5,.21,1.48,ivory)
  d.block(a,0,floor+.91,k+1.31,w-.35,.092,.12,shade)
  for(let j=0;j<=12;j++){
   const x=(w-.62)*(j/12-.5),z=k+1.32
   d.quad(a(x-.035,floor,z),a(x-.035,floor+.9,z),a(x+.035,floor+.9,z),a(x+.035,floor,z),teal)
  }
  for(const s of [-1,1])d.block(a,s*(e-.28),floor+.9,k+.7,.083,.096,1.29,teal)
  const x=(r()-.5)*w*.32
  d.block(a,x,floor+.43,k+1.33,w*.39,.36,.5,teak)
  for(let j=0;j<5;j++){
   const u=x+(j-2)*w*.083
   d.fronds(a(u,floor+.75+r()*.23,k+1.67),1.37,1.41,h,white,12,2)
   d.fronds(a(u,floor+.44-r()*.34,k+1.84),.87,1.17+r(),h+.4,white,blossom,2)
  }
 }
 if(detail===2){
  const s=r()<.5?1:-1
  for(let j=0;j<13;j++){
   const x=s*(e-.46-.16*Math.sin(j))
   d.fronds(a(x,y-.42*j,k+.35),1.45+.51*r(),1.85,h,choose(r,fresh),12,2)
   if(j%3===0)d.fronds(a(x,y-.42*j,k+.85),.78,1.73,h,0xffbbde,13,2)
  }
  for(let j=0;j<4;j++){
   const x=s*(e-1.16)-s*.56*j
   d.fronds(a(x,1.05,k+.8),1.16,1.6,h,white,12,2)
  }
 }
}

export function pagoda(d:District,p:V,h:number,r:RNG,scale=1){
 const a=basis(p,h)
 const col=(y:number,lo:number,hi:number,height:number,c:number,n=12)=>d.cylinder(a,0,y*scale,0,lo*scale,hi*scale,height*scale,c,n)
 const ledge=(y:number,x:number,c:number)=>col(y,x,x,.32,c,16)
 col(-p.y/scale,6.2,5.5,p.y/scale+4,ivory)
 col(4,5.6,5.6,1.6,blue,16)
 ledge(3.88,5.95,teal);ledge(5.62,6.4,ivory)
 col(5.94,5.3,4.3,2,ivory)
 ledge(7.9,5.1,teal)
 for(let i=0;i<3;i++){
  const y=8.1+i*4,x=4.1-i*.75
  col(y,x-.44,x-.49,2.15,blue,8)
  ledge(y+.02,x,ivory)
  col(y+2.2,x+1.2,x+.98,.25,teak,8)
  col(y+2.45,x+1,x*.33,1.3,red,8)
  for(let j=0;j<8;j++){
   const t=j*Math.PI*.25
   d.cylinder(a,Math.cos(t)*x*scale,y*scale,Math.sin(t)*x*scale,.115,.115,2.42*scale,teak,5)
  }
 }
 col(20,.36,0,2.11,teal,8)
 for(let i=0;i<5;i++){
  const x=(i-2)*2.57
  d.block(a,x*scale,6.8*scale,5.54*scale,.069,5.4*scale,.07,teak)
  d.block(a,(x+.47)*scale,8.4*scale,5.54*scale,.91,2.02*scale,.09,i%2?teal:red)
 }
}
