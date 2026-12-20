import type {Group} from 'three/webgpu'
import type {V} from '../../contracts'
import {point,type Link,type Streets} from '../../world/streets'
import {Batch,label,asphalt,amber,concrete,red,ivory,iron,lemon,white,gutter,navy,teal} from './kit'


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

export function street(b:Batch,l:Link,t:Streets,r:()=>number){
  const leap=l.id.startsWith('leap')
  const {at:a,piece:x}=b.local(l.a,l.h,l.grade)
  const len=l.length/Math.cos(l.grade), w=l.width
  const deck=leap?0x716959:asphalt
  // Slight slab offsets eliminate co-planar overlap across arc joins.
  b.piece(point(l.deck.p,l.h,0,0,leap?0:-.05),w,l.deck.size.y,l.deck.size.z,deck,l.h,l.grade)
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
  for(let i=1;i<len;i+=6)x(0,.013,i,.135,.038,2.6,ivory)
  if(!l.bend){
    for(let d=0;d<len;d+=.91){
      const xx=(r()-.5)*w*.8
      x(xx,.008,d,.02+r()*.08,.017,.09+r()*.67,r()>.5?0x525560:0x404753,r()*.34)
    }
    if(w>30){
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
