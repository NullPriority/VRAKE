import {Shop,brass,trim,brick,teal,pine,leaf,shade,snow,glass,both,palm,fir,type Pt} from './detail'

export function mansion(a:Shop,seed:number){
 const wall=[0xffdeb4,0xf8eee4,0xf4bf9d][seed%3]
 a.box(0,4,0,33,8,32,0xd0ac89)
 for(let j=0;j<4;j++){
  const wing=a.side(0,0,0,j*Math.PI/2)
  const z=j%2?16.55:16.05
  wing.box(0,5.1,z,32,4.5,.17,0x78675d)
  for(let k=-3;k<=3;k++){
   wing.box(k*4.32,5.12,z+.14,3.98,3.72,.24,shade)
   wing.box(k*4.32,5.27,z+.27,3.26,3.38,.1,glass)
   wing.box(k*4.32,5.12,z+.36,.19,3.6,.15,brass)
  }
  wing.box(0,3,z+.1,32,.31,.8,trim)
 }
 a.box(0,8.05,0,34.8,.25,33,trim)
 a.terrace(-6,8,-5,17.7,3,3.62,wall)
 a.terrace(8,8,-2,11.3,2,3.62,trim)
 a.terrace(-4,18.86,-6,14.72,1,3.64,trim)
 a.box(5,12.2,-5,2.6,10,3.4,0x995e4b)
 a.box(0,2.77,16.76,5.32,5.54,.63,0x432c23)
 a.box(0,2.36,17.11,3.02,4.72,.22,0x845233)
 a.box(0,2.31,17.25,.17,4.71,.1,brass)
 a.box(0,5.5,17.2,7.71,.29,2.83,trim)
 for(let i=0;i<6;i++)a.box(0,.075+.14*i,19.82-i*.38,6.21,.15,.43,trim)
 for(let i=0;i<9;i++)a.box(13.9,12.1,i*.86-5,.48,8,.29,0x804830)
 for(let n=0;n<7;n++)a.box(4+n*1.55,15.6,4.2,.38,.42,4,0x6a3727)
 a.box(5.8,8.27,10,17,.26,7.97,0xcad8df)
 a.box(5.8,8.42,10,16,.075,7,0x13c9cc)
 for(let i=0;i<4;i++)a.box(i*3-.51,8.48,8+i,3.41,.02,.09,0x92f5f6)
 for(const i of [-1,1]){
  const x=i*4+4
  a.round(x,8.1,4.2,.074,.074,2.55,trim)
  a.round(x,10.6,4.2,2,.1,.82,i>0?teal:brick,9)
  for(const k of both){
   a.box(x+1.27*k,8.36,4.5,1.52,.42,2.15,trim)
   a.box(x+1.27*k,8.67,3.82,1.37,.28,.73,teal)
  }
  for(const z of [-4,8])palm(a,i*16.5,z,13.6+3*Math.cos(z+i))
 }
 for(let i=0;i<6;i++){
  const h=3.6+2*Math.cos(i)
  a.box(-9,8.23+.19*i,11-i,6.42,.36,1,wall)
  a.round(-13.88,8,10-i*2.6,1.21,.38,h,pine,8)
 }
 a.box(0,8.4,15,31,.7,1,leaf)
 a.box(0,9.45,16.1,32,.14,.12,shade)
 for(let i=-8;i<=8;i++)a.box(i*2,8.76,16.1,.08,1.4,.08,steelBlue)
}

const steelBlue=0x577390
export function hotel(a:Shop){
 a.box(0,5,-.5,26,10,16,0x5b4137)
 a.terrace(0,10,-4,24,3,3.7,0x9d5830)
 a.roof(0,21,-4,26.5,7,12,snow,0x5b3326)
 for(const side of both){
  const x=side*8.6
  a.terrace(x,2,4.91,9.76,4,4.02,0xb5693c)
  a.roof(x,18,4.7,11.41,7.6,11.74,snow,0x603a26)
  a.box(x,20.8,10.65,3.1,3.1,.14,brass)
  for(const k of [-1,0,1])a.box(x+1.47*k,20.8,10.74,.13,3.25,.12,shade)
  a.box(x,20.8,10.74,3.26,.14,.13,shade)
  for(let i=0;i<3;i++){
   const y=5.87+i*4.04
   a.box(x,y,9.8,9.61,.43,2.08,snow)
   a.box(x,y+1.2,10.7,9.61,.14,.17,0x603a26)
   for(let j=-4;j<=4;j++)a.box(x+j*.99,y+.6,10.7,.14,1.18,.14,0x623328)
  }
  a.box(x-.3,26,0,1.4,5,1.65,brick)
  a.box(x-.3,28.5,0,1.86,.47,2.11,snow)
  fir(a,side*13.6,10.6,9.65)
  fir(a,side*14.6,4,13)
 }
 a.box(0,8,7.5,7.5,15,.7,glass)
 a.box(0,4.6,10.42,8.82,.57,7.41,snow)
 a.box(0,3.96,10.42,8.59,.91,7.29,0x643426)
 for(const k of both){
  a.box(3.52*k,1.74,13.51,.51,3.48,.51,0x634128)
  a.beam([3.52*k,2,13.51],[1.63*k,3.84,13.51],.26,brass)
  a.beam([0,16,11.15],[4.21*k,15.22,11.15],.38,0x732a17)
  a.box(1.13*k,1.63,8.32,2.1,3.29,.39,brass)
 }
 a.roof(0,15,8,10,6,6,snow,0x6b4335)
 a.poster(0,4.01,14.22,8.14,1.36,11)
 for(const k of both)a.box(k*3.52,0,13.51,.73,.57,.79,shade)
 for(const s of [-1,0,1])a.box(s*2.4,8.04,7.96,.23,14,.14,trim)
}

export function market(a:Shop){
 const tones=[brick,brass,teal,0xed4845,0x52a96e,0x4575ad]
 a.box(0,5,-4,25,10,18,brick)
 for(let i=-1;i<=1;i++){
  const x=i*8
  a.roof(x,10,-4,8.38,4.72,19,teal,trim)
  a.poster(x,11.47,5.61,2.95,2.95,9)
  a.box(x,9.91,5.82,8.21,.41,.61,teal)
  a.box(x,6.2,5,6.9,7.3,.3,glass)
  for(const k of [-1,0,1])a.box(x+k*2.25,6.2,5.2,.19,7.3,.28,shade)
  a.box(x,6.2,5.2,7,.22,.3,brass)
 }
 const stalls=a.side(0,0,6,0)
 for(let i=0;i<6;i++){
  const x=-10+i*4
  const tint=tones[i]
  stalls.box(x,.9,3,3.74,1.8,4.86,0x743526)
  for(const s of both)stalls.box(x+s*1.8,2.5,4.8,.12,5,.12,shade)
  for(let j=0;j<6;j++){
   const l=x-1.95+j*.65
   const k=j%2?tint:trim
   stalls.d.quad(stalls.at(l,4.62,5.7),stalls.at(l,6,0),stalls.at(l+.66,6,0),stalls.at(l+.66,4.62,5.7),k)
   stalls.box(l+.325,4.42,5.7,.65,.41,.055,k)
   const fruit=tones[(i+j)%5]
   stalls.round(l+.3,1.84,5.19,.21,.34,.24,fruit,6)
   stalls.round(l+.3,2.08,5.19,.34,.14,.29,fruit,6)
   stalls.d.tri(stalls.at(l+.3,2.3,5.19),stalls.at(l+.08,2.62,5.14),stalls.at(l+.37,2.47,5.22),leaf)
  }
 }
 for(const s of both){
  const b=a.side(s*12.6,0,-5,0)
  b.box(0,10,0,4.72,20,5,0xb74134)
  for(const y of [10.5,15.1,19.6])b.box(0,y,0,5.24,.32,5.47,trim)
  for(const face of [0,s*Math.PI*.5]){
   const w=b.side(0,0,0,face)
   for(const y of [12.8,17.4])for(const i of both){
    w.box(i*.97,y,2.59,1.46,3.53,.18,shade)
    for(let j=-1;j<=1;j++)w.box(i*.97,y+j*.82,2.71,1.46,.22,.21,brass)
   }
   w.box(0,5,2.55,3.51,9,.3,0x772826)
  }
  b.round(0,19.6,0,4.39,.26,5.2,teal,8)
  b.box(0,26,0,.18,3.43,.18,shade)
  b.box(s*1.45,26.74,0,2.84,1.54,.14,brass)
  palm(a,s*12.25,9.71,9.5)
  a.box(s*10,.5,14,9,1,1.3,pine)
 }
 for(let i=-6;i<=6;i++)a.box(i*2.2,.04,12.94,1.96,.09,.36,brick)
}

/** A high cable with catenary sag. Each attachment stays over a solid anchor. */
export function cable(a:Shop,left:Pt,right:Pt,lift:boolean){
 const span=Math.hypot(left[0]-right[0],left[2]-right[2])
 const sag=lift?3.6:1.68
 const pt=(u:number):Pt=>[left[0]+(right[0]-left[0])*u,left[1]+(right[1]-left[1])*u-u*(1-u)*4*sag,left[2]+(right[2]-left[2])*u]
 const n=Math.ceil(span/(lift?6:2.25))
 for(let i=0;i<n;i++){
  const start=pt(i/n),end=pt((i+1)/n)
  a.beam(start,end,lift?.21:.069,shade)
  if(lift&&i%5===1){
   const [x,y,z]=start
   const c=i%2?0xe44626:0xf2ae25
   a.box(x,y-.89,z,.18,1.94,.38,shade)
   a.box(x,y,z,1.24,.41,.38,steelBlue)
   a.beam([x-1.22,y-1.77,z],[x,y-.34,z],.18,shade)
   a.beam([x+1.22,y-1.77,z],[x,y-.34,z],.18,shade)
   a.box(x,y-2.9,z,3.13,2.2,2.23,c)
   a.box(x,y-2.7,z,3.21,1.14,2.3,shade)
   a.box(x,y-1.81,z,3.43,.33,2.47,snow)
   a.box(x,y-3.97,z,2.85,.22,2.32,steelBlue)
   for(const k of both){
    a.box(x+k*.77,y-2.7,z,.11,1.17,2.37,trim)
    a.box(x,y-3.32,z+k*1.14,3.16,.1,.14,brass)
    a.box(x,y-3,z+k*1.16,.1,1.8,.16,trim)
   }
  }
  if(!lift){
   const [x,y,z]=pt((i+.5)/n)
   a.d.tri(a.at(...start),a.at(x,y-.98,z+.23),a.at(...end),[brick,brass,trim,teal,0xe74f69][i%5])
   if(i%2)a.d.quad(a.at(x-.17,y+.02,z),a.at(x-.17,y+.35,z),a.at(x+.17,y+.35,z),a.at(x+.17,y+.02,z),brass)
  }
 }
}
