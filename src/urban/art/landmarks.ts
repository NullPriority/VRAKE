import {both,brick,brass,trim,shade,steel,teal,glass,tau,snow,type Shop,type Pt,leaf,pine} from './detail'

export function exchange(a:Shop,alpine:boolean){
 const body=alpine?0xa55639:0xdd914a,crown=alpine?snow:teal
 a.box(0,5,0,22,10,21,body)
 a.box(0,10,0,23,.7,22,trim)
 a.box(0,23,0,12.8,26,12.8,body)
 for(let j=0;j<4;j++){
  const f=a.side(0,0,0,j*Math.PI/2)
  const z=j%2?11.02:10.52
  f.box(0,4.4,z,19.3,8.4,.1,shade)
  for(let n=-2;n<=2;n++){
   f.box(n*3.86,3.75,z+.1,3.23,5.6,.15,glass)
   f.box(n*3.86,7.42,z+.1,3.23,1.42,.15,brass)
   f.box(n*3.86,3.75,z+.2,.16,5.6,.2,trim)
  }
  f.box(0,6.3,z+.65,20,.35,1.2,teal)
  for(const side of both){
   f.box(side*5.89,23,6.46,.84,26,.9,trim)
   f.box(side*4.74,23,6.46,.31,26,.54,brick)
  }
  for(let x=-1;x<=1;x++){
   f.box(x*3,21.4,6.42,1.96,15,.32,shade)
   for(let k=0;k<4;k++)f.box(x*3,15.8+k*3.52,6.6,1.6,2.91,.14,glass)
  }
  f.box(0,33,6.6,10.22,4.21,.6,trim)
  f.box(0,33,6.96,9.41,3.36,.27,teal)
  for(let x=-3;x<=3;x++)f.box(x*1.25,33,7.21,.31,3.31,.24,brass)
  f.box(0,42.5,6.7,13.4,12,1.1,shade)
  f.plate(0,42.5,7.28,5.62,brass,32)
  f.plate(0,42.5,7.47,5.03,trim,32)
  // Graphic follows the dial rather than drawing a square over the bezel.
  for(let i=0;i<32;i++){
   const xy=(j:number):Pt=>[4.91*Math.cos(tau*j/32),42.5+4.91*Math.sin(tau*j/32),7.65]
   const pts:Pt[]=[xy(i),[0,42.5,7.65],xy(i+1)]
   const start=f.d.uvs.length
   f.d.tri(f.at(...pts[0]),f.at(...pts[1]),f.at(...pts[2]),0xffffff,12)
   pts.forEach(([x,y],j)=>{
    f.d.uvs[start+j*2]=.125-x*.0235
    f.d.uvs[start+j*2+1]=.125+(y-42.5)*.0235
   })
  }
  for(let i=0;i<12;i++){
   const c=Math.cos(i*tau/12),s=Math.sin(i*tau/12)
   f.beam([c*3.9,42.5+s*3.9,7.72],[c*4.78,42.5+s*4.78,7.72],.35,shade)
  }
  f.beam([0,42.5,7.78],[-2.72,44,7.78],.48,shade)
  f.beam([0,42.5,7.8],[3.2,44.3,7.8],.32,shade)
  f.plate(0,42.5,8.05,.58,brick)
 }
 a.box(0,42.4,0,13,12,13,brick)
 for(const y of [12,30,36,48,49])a.box(0,y,0,15.8,.69,15.8,y===48?brick:trim)
 a.round(0,49,0,9.84,4.53,6,crown,8)
 a.round(0,55,0,4.5,4.5,2,shade)
 a.round(0,57,0,5.25,.3,10,crown,8)
 for(const h of [55,57,64])a.round(0,h,0,h===64?1.95:5.16,h===64?1.95:5.16,.47,brass)
 a.round(0,66,0,.55,0,6,brass)
}

export function observatory(a:Shop,alpine:boolean){
 const p=alpine?snow:0x6bb7ae
 a.round(0,0,0,15,14,9,trim,20)
 a.round(0,9,0,14,12.8,2,shade,20)
 a.round(0,11,0,12.8,12.8,6,glass,20)
 for(let i=0;i<20;i++){
  const u=a.side(0,0,0,i*tau/20)
  u.box(0,14,12.68,.69,6,.74,brass)
  u.box(0,4.8,14.49,3.06,5.92,.31,shade)
  u.box(0,4.9,14.71,2.48,5.52,.26,glass)
  u.box(0,4.9,14.88,.19,5.52,.19,brass)
  u.box(0,1.83,14.6,3.74,.41,1.31,steel)
 }
 a.round(0,17,0,14.41,14.41,.8,trim,20)
 a.round(0,17.8,0,13.5,13.5,1.92,shade,20)
 for(let j=0;j<8;j++){
  const u=j*tau/32,v=(j+1)*tau/32
  a.round(0,19.72+13*Math.sin(u),0,13*Math.cos(u),13*Math.cos(v),13*(Math.sin(v)-Math.sin(u)),p,24)
 }
 for(let j=0;j<16;j++){
  const u=j*tau/64,v=(j+1)*tau/64
  for(const x of [-1.94,1.94])a.beam([x,19.7+13*Math.sin(u),13*Math.cos(u)],[x,19.7+13*Math.sin(v),13*Math.cos(v)],.55,shade)
 }
 a.beam([0,25,6],[0,34,18],2.16,shade)
 a.beam([0,33,16.65],[0,34,18],2.64,brass)
 a.beam([0,34,18],[0,34.15,18.21],2.03,shade)
 a.poster(0,7.45,15.04,10.8,3.25,13)
 a.box(0,3.27,14.75,5.11,6.37,1.32,shade)
 for(const k of both)a.box(k*1.14,3.18,15.45,2.17,4.38,.16,glass)
 a.box(0,5.11,15.81,6.49,.32,2.43,brass)
 for(const k of both){
  for(const q of both){
   a.round(k*12,.09,q*12,.96,.3,5.6,alpine?pine:leaf,6)
   a.round(k*13.7,.09,q*12,.75,.2,3.7,pine,6)
  }
 }
}

export function wheel(a:Shop){
 const hub=29,r=20
 function circle(z:number,t:number,radius=r):Pt{return [Math.cos(t)*radius,hub+Math.sin(t)*radius,z]}
 for(const s of both){
  for(const i of both)a.beam([i*11,0,s*6.3],[0,hub,s*3.4],1.06,trim)
  a.plate(0,hub,s*3.58,3.3,brick)
  a.plate(0,hub,s*3.88,2.39,brass)
  for(let i=0;i<32;i++){
   const t=tau*i/32,next=tau*(i+1)/32
   a.beam(circle(s*2,t),circle(s*2,next),.56,trim)
   a.beam(circle(s*2,t,r-1.8),circle(s*2,next,r-1.8),.33,teal)
   a.beam(circle(s*2,t),circle(s*2,next,r-1.8),.23,brass)
   a.beam([0,hub,s*3.6],circle(s*2,t,r-1.8),.1,steel)
   if(i%2||s!==1)continue
   const [x,y]=circle(0,t)
   const c=[brick,teal,brass,0xdf485d][i/2%4]
   a.beam(circle(-2,t),circle(2,t),.35,steel)
   a.box(x,y-.9,0,2.77,2.4,3.45,shade)
   a.box(x,y+.37,0,3.53,.49,3.92,c)
   a.box(x,y-1.86,0,3.26,.93,3.74,c)
   a.box(x,y-.62,1.79,2.45,1.14,.16,glass)
   a.box(x,y-.63,1.91,.14,1.26,.17,trim)
  }
 }
 a.box(0,2,0,32,4,14,brick)
 a.box(0,4,0,32.5,.38,14.5,trim)
 for(let j=-2;j<=2;j++){
  a.box(j*6.35,2,7.14,5.9,3.46,.32,shade)
  a.box(j*6.35,2.13,7.39,5.42,3.13,.23,glass)
  a.box(j*6.35,2.13,7.55,.2,3.13,.23,brass)
  a.box(j*6.35,3.7,7.91,6.25,.29,1.85,j%2?trim:brick)
 }
 for(let n=0;n<3;n++)a.box(0,.25+n*.52,10-n*.69,18,.52,.7,trim)
 a.box(0,2.2,12,18.9,1.6,.91,teal)
 a.box(0,3,8.46,7.26,6,3.66,teal)
 a.box(0,2.54,10.39,6.52,2.19,.23,glass)
 a.box(0,6,8.63,8.22,.42,5.41,brick)
 a.poster(0,4.71,10.46,7.12,2.09,10)
 for(const k of both)a.box(k*9,1.34,12,.4,2.77,.42,brass)
 for(let n=-6;n<=6;n++)a.plate(n*1.34,2.2,12.52,.28,brass,6)
}

export function freight(a:Shop){
 const c=0xff7627
 for(const side of both){
  const end=side*6
  for(const x of both)a.beam([x*11,0,end],[x*6,22,end],1.24,c)
  a.beam([-9,8,end],[9,8,end],.84,shade)
  a.beam([-6,22,end],[0,40,end],.9,c)
  a.beam([6,22,end],[0,40,end],.9,c)
  a.beam([0,40,end],[18,25,end],.26,steel)
  a.beam([0,40,end],[-18,25,end],.26,steel)
  for(const y of [22,25])a.beam([-20,y,end],[20,y,end],.65,c)
  for(let n=0;n<10;n++){
   const x=n*4-20
   a.beam([x,n%2?22:25,end],[x+4,n%2?25:22,end],.34,brass)
  }
  a.box(0,40,end,2.3,1.11,2.3,trim)
 }
 a.box(0,40,0,.75,.75,12,brass)
 a.box(7.31,24.1,6.91,5,3.72,3.5,c)
 a.box(7.31,24.46,7.14,5.32,2.14,3.39,glass)
 for(const k of [-1,0,1])a.box(7.31+k*1.99,24.46,8.89,.15,2.19,.18,trim)
 a.box(7.31,26.08,7.14,5.61,.32,3.94,trim)
 a.box(-14,23,0,6,4,11,steel)
 a.box(3,21.4,0,3.8,2,12,shade)
 for(const s of both)a.beam([3,22,s*4],[3,13,s*4],.12,shade)
 a.box(3,13.01,0,3.6,.62,10.31,brass)
 a.d.block(a.at,3,11.28,0,3.2,2.91,10,teal,5)
 a.box(0,.12,0,43,.25,43,0x576579)
 for(const side of both){
  a.box(0,.31,side*6,42,.18,1.12,shade)
  a.box(0,.44,side*6,42,.08,.28,trim)
  a.box(0,.274,side*7.12,42,.04,.18,brass)
  for(let i=-8;i<=8;i++)a.box(i*2.38,.29,side*18,1.32,.04,.23,brass)
  for(const x of both){
   a.box(x*11,.82,side*6,5.3,1.54,1.8,shade)
   a.box(x*11,1.62,side*6,5.48,.31,1.96,c)
  }
 }
 for(let j=0;j<5;j++){
  const x=j*7.24-14.48
  for(const k of both)a.box(x+k*3.12,.287,12.25,.18,.032,5.77,trim)
  a.box(x,.286,15.1,6.44,.04,.22,trim)
  if(j%2===0){
   a.d.block(a.at,x,1.53,12.33,5.9,2.51,2.39,[0xe1a253,0x8e392a,0x178998][j/2],5)
   if(j===4)a.d.block(a.at,x,4.09,12.33,5.9,2.5,2.39,0x376194,4)
  }
 }
 for(let i=0;i<9;i++){
  const x=-10.4+1.04*i
  a.d.quad(a.at(x,.28,2),a.at(x+2,.28,4.5),a.at(x+2.56,.28,4.5),a.at(x+.56,.28,2),brass)
 }
 // Parked reach stacker, with articulated forks and an amber beacon.
 const cab=a.side(8.56,.65,12.31,-.28)
 cab.box(0,.59,0,2.48,1.48,4.58,0xdf8621)
 cab.box(0,1.95,-.64,2.1,1.53,2.29,glass)
 cab.box(0,2.83,-.64,2.42,.25,2.41,brass)
 cab.round(-.7,3,-1,.19,.16,.34,c,6)
 for(const k of both){
  for(const w of both)cab.side(k*1.15,.18,w*1.54,Math.PI*k/2).plate(0,0,0,.62,shade,10)
  cab.box(.71*k,1.82,2.3,.19,4.21,.25,steel)
  cab.box(.71*k,.17,3.37,.18,.21,2.18,shade)
 }
 for(let j=0;j<5;j++){
  for(let i=0;i<5;i++){
   const count=(j+1)*(i+2)%5+1
   for(let k=0;k<count;k++){
    const x=(j-2)*7.3,y=1.6+2.7*k,z=12+i*2.33-25
    const paint=[0x147f92,0xa43731,0xe79543,0x407474,0x314560][(j*7+i*3+k)%5]
    a.d.block(a.at,x,y,z,7.15,2.67,2.32,paint,4)
    if(i===4)for(let n=-3;n<=3;n++)a.box(x+n*.97,y,z+1.18,.12,2.55,.1,shade)
   }
  }
 }
}
