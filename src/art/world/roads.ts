import type {Group} from 'three/webgpu'
import type {V} from '../../contracts'
import {point,mix,at,v,type Link,type Streets} from '../../world/streets'
import {Batch,label,asphalt,amber,concrete,red,ivory,iron,lemon,white,gutter,navy,teal} from './kit'
import {shop,tree} from './harbor'

function arrow(b:Batch,p:V,h:number,g:number,color:number,w=1){
  const {piece:x}=b.local(p,h,g)
  for(const side of [-1,1])x(.68*side*w,0,0,.5*w,.023,1.95*w,color,-.8*side)
}

export function gantry(b:Batch,root:Group,p:V,h:number,w:number,text:string){
  const {at,piece:x}=b.local(p,h)
  for(const side of [-1,1]){
    const sideX=side*w*.5
    x(sideX,3.65,0,.35,7.3,.42,iron)
    x(sideX,1.5,0,.43,3,.48,teal)
    x(sideX,6.3,0,.4,2.8,.3,iron,0,0,-side*.79)
    x(sideX*.9,5.8,0,.11,1.54,.12,iron)
    x(sideX*.9,5.02,0,.48,1,.48,amber,0,0,0,'lamp')
    x(sideX,7.42,0,.42,.32,.43,lemon)
  }
  x(0,7.02,0,w+.54,.46,.54,iron)
  x(0,6.03,0,w,.21,.25,teal)
  const n=Math.floor(w/1.1)
  for(let i=0;i<n;i++)x((i+.5)*w/n-w/2,6.54,0,.18,1.47,.18,iron,0,0,i%2?.84:-.84)
  if(text){
    x(0,6.46,0,7.95,1.91,.69,navy)
    label(root,text,at(0,6.46,-.36),h,7.8,1.76,text==='Finish'?'#e94520':'#13646e')
  }
}

function curveSign(b:Batch,l:Link){
  const side=l.bend>0?1:-1
  const {piece:x}=b.local(mix(l.a,l.b,.5),l.h)
  x(-8*side,1.63,0,.13,2,.16,iron)
  // Signal faces the driver before the bend.
  const h=l.h-side*.59
  const z=point(mix(l.a,l.b,.5),l.h,-8*side,0,2.5)
  b.piece(z,1.9,1.67,.16,navy,h)
  for(const sign of [-1,1])b.piece(point(z,h,-.05*side,-.1,.31*sign),.33,1.03,.09,amber,h,0,side*sign*.76)
}

export function street(b:Batch,l:Link,t:Streets,r:()=>number){
  const leap=l.id.startsWith('leap')
  const {at:a,piece:x}=b.local(l.a,l.h,l.grade)
  const len=l.length/Math.cos(l.grade), w=l.width
  const deck=leap?0x716959:asphalt
  // Slight slab offsets eliminate co-planar overlap across arc joins.
  b.piece(l.deck.p,w,l.deck.size.y-(l.bend&&Number(l.id.split('.')[1])%2?.008:0),l.deck.size.z,deck,l.h,l.grade)
  if(leap){
    for(const s of [-1,1]){
      x(s*(w/2-.2),.022,len/2,.37,.05,len,amber)
      for(let j=.5;j<len;j+=1.1)x(s*(w/2-.2),.052,j,.37,.02,.5,gutter)
    }
    if(l.id==='leap-receiver'||l.id==='leap-approach'){
      for(let d=1;d<len;d+=2.9)x(0,.014,d,w-1,.03,.12,teal)
      return
    }
    if(len<8)arrow(b,a(0,.034,len*.5),l.h,l.grade,lemon,1.18)
    else for(let i=0;i<3;i++)arrow(b,a(0,.034,len*.27+i*2.6),l.h,l.grade,lemon,1.18)
    return
  }
  if(t.mode==='fare'&&l.id.startsWith('plaza')){
    x(0,-3,len/2,w-.4,5.5,len-.2,concrete)
    // Shared market forecourts have very wide turning aprons.
    for(const edge of [-1,1]){
      x(edge*104,.012,len/2,.15,.026,len,amber)
      if(l.id!=='plaza2'){
        const z=l.id==='plaza0'?1:len-1
        x(0,.014,z,210,.03,.21,amber)
      }
    }
    for(const u of [-41,41]){
      for(let i=0;i<7;i++)x(u-18+i*6,.013,len/2,3,.03,.14,ivory)
      for(let j=-4;j<=4;j++)x(u+26,.023,len/2+j*1.66,3.2,.048,.83,ivory)
    }
    if(len>30){
      for(const u of [-82,0,82]){
        for(const side of [-1,1]){
          const z=l.id==='plaza0'?len-3:3
          x(u+side*8,.024,z,13,.05,.21,ivory)
          for(let i=0;i<8;i++)x(u+side*(2.6+1.74*i),.024,z+(l.id==='plaza0'?-2:2),.77,.05,2.8,ivory)
        }
      }
      for(const edge of [-1,1]){
        x(edge*102,.065,len*.5,4,.13,len-.18,concrete)
        for(let i=0;i<16;i++)x(edge*100,.1,i*2.95+.9,.28,.21,2.82,i%2?red:ivory)
      }
    }
    return
  }
  const k=Math.tan(l.bend/2)
  for(const s of [-1,1]){
    const edge=s*(w*.5-.75), ext=-2*edge*k
    x(edge,.012,len/2,.22,.031,len+ext,amber)
    x(edge+s*.39,.009,len/2,.46,.029,len+ext,gutter)
    x(s*(w/2-.19),-.39,len/2,.53,1.47,len+ext+.1,concrete)
    x(s*(w/2-.19),.98,len/2,.17,.17,len+ext+.15,iron)
    x(s*(w/2-.19),.62,len/2,.125,.08,len+ext+.1,teal)
    const n=Math.max(1,Math.round((len+ext)/3))
    for(let j=0;j<n;j++){
      const d=(j+.5)*(len+ext)/n-ext*.5
      const xx=s*(w/2-.2)
      x(xx,.65,d,.115,.81,.11,iron)
      x(xx,.22,d,.54,.21,(len+ext)/n-.03,j%2?red:ivory)
      if(j%2===0)x(xx,.81,d,.19,.18,.22,lemon)
    }
  }
  if(l.bend&&Number(l.id.split('.')[1])%2)curveSign(b,l)
  for(let i=1;i<len;i+=6)x(0,.013,i,.135,.038,2.6,ivory)
  if(!l.bend){
    for(let d=0;d<len;d+=.91){
      const xx=(r()-.5)*w*.8
      x(xx,.008,d,.02+r()*.08,.017,.09+r()*.67,r()>.5?0x525560:0x404753,r()*.34)
    }
    if(t.mode==='descent'){
      for(const s of [-1,1]){
        x(s*5.92,.005,len/2,.24,.023,len,gutter)
        x(s*5.92,.013,len/2,.103,.018,len,0x89847c)
      }
      for(let d=5;d<len-2;d+=15)for(const side of [-1,1]){
        x(side*7.27,.013,d,.51,.029,1.55,gutter)
        for(let j=0;j<8;j++)x(side*7.27,.025,d-.72+j*.2,.47,.012,.055,0x87888a)
      }
      for(let d=22;d<len-11;d+=56){
        for(let i=0;i<2;i++)arrow(b,a(0,.033,d+i*2.7),l.h,l.grade,amber)
      }
      if(len>45){
        for(let i=-6;i<=6;i++)x(i*1.05,.023,len-13,.56,.045,3.3,ivory)
        for(let i=1;i<4;i++)x(0,.017,len-16-2*i,14,.037,.23,i===1?red:lemon)
      }
    }else if(w>30){
      for(const s of [-1,1]){
        x(14*s,.013,len/2,.17,.03,len,ivory)
        for(let i=1;i<len;i+=6)x(7*s,.013,i,.13,.033,2.6,white)
      }
    }
  }
  // Retaining structures beneath roads are decorative. Their rail and deck tops
  // use the exact local width and grade of their respective collision descriptors.
  const y=Math.max(.5,l.a.y-1)
  x(0,-y*.52-.73,len/2,w-.44,y,len-.07,0x8f8e8d)
}

export function terrace(b:Batch,l:Link,r:()=>number) {
  if(l.bend||l.length<43||l.id.startsWith('leap'))return
  const num=Number(l.id[3])
  const nearSide=num%2?-1:1
  for(const side of [-1,1]){
    const n=Math.floor(l.length/10), span=l.length/n
    for(let i=0;i<n;i++){
      const anchor=mix(l.a,l.b,(i+.5)/n)
      const p=point(anchor,l.h,side*16)
      if((side===nearSide||num===4||i%7===5)&&num!==8){
        shop(b,p,l.h-side*Math.PI/2,r,span-.19)
        b.piece(point(p,l.h,0,0,-p.y/2),12,p.y,span,concrete,l.h)
      }else if(i%3===0){
        b.piece(point(anchor,l.h,side*10.35,0,-1.92),3.6,3.83,4,concrete,l.h)
        tree(b,point(anchor,l.h,side*10.58),r,.73)
      }
      if(i%2===0){
        const post=point(anchor,l.h,side*8.71)
        const {piece:x}=b.local(post,l.h)
        x(0,3.31,0,.16,6.83,.16,iron)
        x(-side*.73,6.7,0,1.66,.19,.17,iron)
        x(-side*1.46,6.58,0,.51,.23,.89,navy)
        x(-side*1.46,6.43,0,.44,.13,.79,white)
        x(side*.65,5.51,0,1.13,2.13,.07,i%4?teal:red)
        for(let j=-1;j<=1;j++)x(side*.65,5.4+j*.34,0,.78,.12,.094,white,0,0,.46)
        if(i+2<n){
          const next=point(mix(l.a,l.b,(i+2.5)/n),l.h,side*8.71,0,6.68)
          const start=point(post,l.h,0,0,6.68)
          const middle=point(mix(start,next,.5),0,0,0,-.68)
          b.beam(start,middle,.045,gutter)
          b.beam(middle,next,.045,gutter)
        }
      }
    }
  }
}

export function gates(t:Streets,b:Batch,root:Group){
  for(let i=1;i<t.sectors.length;i++){
    const {name,at:s}=t.sectors[i], spot=at(t,s)
    const finish=i===t.sectors.length-1
    gantry(b,root,spot.p,spot.h,16.9,finish?'Finish':name)
    if(finish){
      const {piece:x}=b.local(spot.p,spot.h)
      for(let row=0;row<3;row++)for(let col=0;col<32;col++)
        x((col-15.5)*.48,.031,row*.48,.48,.064,.48,(row+col)%2?navy:white)
    }
  }
  const p=at(t,31)
  gantry(b,root,p.p,p.h,16.9,'Upper Terraces')
}

/** The observatory rises behind the launch shelf. Everything structural here
 * stays outside the physical buffers at s=0 and the terminal runoff. */
export function overlook(b:Batch,r:()=>number){
  for(const z of [7.7,13.1,17.1]){
    const y=z<9?89.54:89.81
    const {piece:m}=b.local(v(8.89,y,z),-Math.PI/2)
    m(0,.43,0,3.47,1.02,.79,0xb06a44)
    m(0,.91,0,3.61,.21,.87,ivory)
    for(let j=0;j<36;j++){
      const size=.35+.62*r()
      const flower=j%4===3
      m((r()-.5)*3.46,.98+r()*.53,r()*.66-.17,size,size*.72,size,
        flower?[0xf09caa,0xe96cb0,0xc32973][j%3]:[0x65952a,0x618e36,0x3c6c31,0x94b14a][j%4],r(),r(),r(),'geo')
    }
  }
  const {piece:x,at:a}=b.local(v(18,89.24,8.78),-Math.PI/2)
  x(0,-11,0,22,22,16,0xa9957f)
  x(0,2.1,0,19,4.2,12,0xf1c694)
  x(0,4.17,0,19.54,.38,13,0xb4482e)
  x(0,4.48,0,19.7,.28,13.1,0xeb663a)
  x(0,4.12,6.32,19.85,.17,.43,0x713f30)
  for(let j=-4;j<=4;j++){
    const u=j*2.03
    x(u,2.21,6.037,1.75,2.86,.21,0x9d6339)
    x(u,2.21,6.14,1.47,2.56,.11,0x2a5161)
    x(u,2.21,6.21,.09,2.55,.08,ivory)
    x(u,2.82,6.21,1.45,.1,.08,ivory)
    x(u,.92,6.22,1.86,.17,.47,ivory)
    x(u,3.49,6.59,1.89,.18,1.33,j%3?teal:red,0,-.27)
    x(u,3.21,7.21,1.88,.24,.1,j%3?teal:red)
    x(u-1,2.03,6.3,.21,3.85,.64,ivory)
    x(u-1,3.73,6.4,.36,.25,.82,ivory)
    x(u-1,2.83,6.91,.33,.71,.33,lemon,0,0,0,'lamp')
  }
  for(let i=-16;i<=16;i++)x(i*.56,5.19,6.3,.064,1.18,.06,iron)
  x(0,5.75,6.3,19,.11,.13,iron)
  // Round harbor lookout, glazed lantern, ribbed terracotta cap and two wind pennants.
  x(1,6.29,0,13,3.4,11,ivory,0,0,0,'barrel')
  x(1,7.42,0,13.31,1.68,11.28,0x28576a,0,0,0,'barrel')
  x(1,6.54,0,13.49,.17,11.39,teal,0,0,0,'barrel')
  x(1,8.46,0,14.21,.42,12.23,ivory,0,0,0,'barrel')
  x(1,8.86,0,15.31,.42,13.14,red,0,0,0,'barrel')
  x(1,9.79,0,14.74,1.98,12.54,0xcc5c30,0,0,0,'cone')
  x(1,11.74,0,4.64,2.67,4.64,iron,0,0,0,'barrel')
  x(1,11.82,0,4.89,1.28,4.89,0xf8b154,0,0,0,'barrel')
  x(1,13.47,0,6.15,1.54,6.15,red,0,0,0,'cone')
  for(let i=0;i<10;i++){
    const h=i*Math.PI/5,s=Math.sin(h),c=Math.cos(h)
    x(1+s*6.68,7.44,c*5.67,.16,1.97,.16,ivory)
    x(1+s*2.43,11.76,c*2.43,.13,2.14,.13,iron)
    b.beam(a(1+s*7.52,8.93,c*6.41),a(1+s*2.53,10.58,c*2.25),.097,0x763829)
  }
  for(const u of [-7.55,8.42]){
    x(u,7.7,4,.107,6.2,.11,iron)
    x(u+.87,9.53,4,1.89,1.82,.09,red)
    for(let j=0;j<3;j++)x(u+.86,9.21+j*.35,4,1.12,.099,.116,white,0,0,.35)
  }
  for(let j=0;j<12;j++){
    b.piece(v(1.98,90+j*.23,19.2+j*.51),11.7,.42,.58,ivory)
    b.piece(v(1.98,90.12+j*.23,19.04+j*.51),11.7,.09,.41,0xafa495)
  }
  for(const i of [-1,1]){
    b.piece(v(i*7.46,90.68,17.9),2.1,1.37,1.33,concrete)
    tree(b,v(i*7.55,91.2,18.85),r,1.05)
    b.piece(v(i*3.24,90.47,17.9),6.5,1.11,.53,ivory)
    b.piece(v(i*3.24,91.14,17.9),6.5,.2,.52,red)
    b.piece(v(i*3.24,91.73,17.9),6.5,.11,.15,iron)
    for(let j=0;j<=4;j++)b.piece(v(i*j*1.61,91.42,17.9),.11,.78,.11,teal)
  }
}
