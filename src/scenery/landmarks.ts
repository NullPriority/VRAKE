import type {Group} from 'three/webgpu'
import type {V} from '../contracts'
import {Lot,Quarter,coal,cream,timber,mint,type QuarterId} from './quarter'

const tau=2*Math.PI
function market(l:Lot){
 const {a,d,theme:t}=l
 // Tall bottle kilns behind the copper ridge. Their two narrow necks
 // and the shallow bracketed roofs are visible from the uphill return.
 for(const side of [-1,1]){
  const x=7.54*side
  l.drum(x,.15,-3.56,3.2,3.62,6.8,t.dark,16)
  l.drum(x,6.9,-3.56,3.62,3.06,4.2,t.accent,16)
  l.drum(x,11.1,-3.56,3.06,1.43,2.49,t.wall,16)
  l.drum(x,13.57,-3.56,1.43,.862,7.97,t.accent,16)
  for(const h of [11.1,13.57,15.9,18.76,21.49]){
   const rad=h===11.1?3.15:1.57-(h-13.57)*.068
   l.drum(x,h,-3.56,rad,rad,.25,h>21?cream:t.dark,16)
  }
  l.drum(x,21.75,-3.56,.871,.871,.082,coal,16)
  l.box(x,3.8,1.72,12.2,7.6,5.42,t.wall,10)
 }
 l.box(0,3.91,-1.3,11.7,7.83,8.8,t.wall)
 for(const [y,radius] of [[8,14.59],[10.94,9.73]]){
  const half=radius*.64
  for(const s of [-1,1]){
   d.quad(a(-radius,y,1.05+s*6.32),a(-half,y+2.29,1.05),a(half,y+2.29,1.05),a(radius,y,1.05+s*6.32),cream,8)
   d.tri(a(radius*s,y,-5.27),a(half*s,y+2.29,1.05),a(radius*s,y,7.37),cream,8)
   l.box(0,y-.09,1.05+s*6.32,radius*2,.25,.36,t.dark)
   l.box(0,y+.13,1.05+s*6.32,radius*2+.17,.085,.38,t.sun)
   l.box(s*(radius-.22),y,1.05,.51,.36,12.63,t.dark)
  }
  l.box(0,y+2.32,1.05,2*half+.65,.29,.35,t.dark)
  for(let j=-8;j<=8;j++)l.box(j*radius*.113,y-.32,6.9,.15,.32,1.25,timber)
 }
 l.box(0,9.47,1.05,17.96,3.42,10.52,t.dark)
 for(let i=-8;i<=8;i++)l.box(i,9.79,6.36,.81,1.61,.11,i%2?0x9c5b28:0xe7993d)
 l.arcade(26.62,.08,4.48,9,4.87)
 for(let i=-4;i<=4;i++){
  const x=i*2.96
  // Split curtains above fruit stands and hand-thrown ceramic displays.
  for(const s of [-1,1])l.box(x+s*.654,4.5,5.62,1.24,1.51,.072,i%2?mint:t.accent)
  l.drum(x,3.31,6.79,.24,.261,.57,0xff9e2e,8)
  l.drum(x,3.87,6.79,.261,.12,.09,t.dark,8)
  l.box(x,5.87,6.77,.055,3.86,.055,coal)
  if(Math.abs(i)>1){
   l.box(x,.73,6.06,2.49,1.28,1.19,timber,11)
   for(let j=0;j<5;j++)l.drum(x+(j-2)*.461,1.33,6.16,.181,.22,.16+.2*l.r(),j%2?t.wall:mint,6)
  }
 }
 for(const x of [-13.63,-5.8,5.8,13.63]){
  l.box(x,3.98,6.14,.45,7.94,.45,t.accent)
  l.box(x,.51,6.14,.67,1,.67,t.dark)
  l.box(x,7.35,6.14,.87,.32,.86,t.sun)
 }
 l.sign(0,6.49,7.55,13.74,2.35)
 for(const s of [-1,1])l.flowers(s*10.63,6.33,6.78,5.72,6)
}

function pump(l:Lot){
 const {theme:t,a,d}=l
 // The drum, trussed legs and external supply pipes form a readable
 // silhouette from the far end of the avenue.
 l.box(0,4.33,-.68,27.98,8.66,11.32,t.wall,10)
 l.box(0,8.72,-.68,28.69,.52,11.74,t.dark)
 l.box(0,9.01,-.68,28.19,.19,11.65,t.accent)
 l.box(0,5.31,-.42,9.01,10.56,12.65,0xb8552d,10)
 l.box(0,10.83,-.42,9.89,.65,13.06,t.dark)
 l.box(0,11.16,-.42,10.14,.18,13.36,cream)
 for(const s of [-1,1]){
  l.drum(s*11.88,8.97,-2.36,1.15,.791,8.17,t.dark)
  for(const h of [11.9,13.8,16.85])l.drum(s*11.88,h,-2.36,1.18-(h-9)*.043,1.18-(h-9)*.043,.61,t.accent)
  for(let i=0;i<3;i++){
   const x=s*(6.51+i*2.69)
   l.box(x,4.39,5.063,2.01,5.64,.33,coal)
   l.box(x,4.39,5.26,1.77,5.34,.11,0x427384)
   for(let j=-2;j<=2;j++)l.box(x,4.43+j*.85,5.35,1.91,.081,.095,t.dark)
   l.box(x,4.37,5.36,.094,5.42,.103,t.dark)
  }
  l.drum(s*4.37,.09,6.51,.389,.389,8.51,t.accent)
  for(const y of [.6,3.1,6.6,8.49])l.drum(s*4.37,y,6.51,.478,.478,.193,coal)
  l.box(s*9.07,1.09,5.84,9.03,.41,.48,t.accent)
  l.box(s*9.07,.38,5.84,9.03,.39,.48,t.accent)
  l.box(s*13.53,4.2,5.42,.42,8.45,.48,t.dark)
  for(const z of [-3.53,2.97]){
   l.box(s*3.38,14.88,z,.39,7.37,.44,t.dark)
   l.beam(s*3.38,11,-s*3.38,18.54,z,.21,t.dark)
  }
 }
 l.drum(0,17.88,0,5.07,5.07,.56,coal,24)
 l.drum(0,18.44,0,4.52,4.52,5.34,t.accent,24)
 l.drum(0,19.7,0,4.57,4.57,2.87,cream,24)
 for(let j=0;j<20;j++){
  const u=j*tau/20
  l.box(4.96*Math.cos(u),19.06,4.96*Math.sin(u),.121,1.32,.12,t.dark)
 }
 l.drum(0,23.72,0,4.86,4.86,.39,coal,24)
 l.drum(0,24.03,0,5.13,.48,2.34,t.dark,24)
 l.drum(0,26.26,0,.23,.23,2.38,cream)
 l.box(.94,28.12,0,1.92,.962,.06,t.accent)
 // Gauge frame and the white numeral on the tower.
 l.circle(0,21.11,4.72,2.33,t.dark,32)
 l.circle(0,21.11,4.74,2.14,coal,32)
 l.circle(0,21.52,4.78,1.02,cream,24)
 l.circle(0,21.52,4.81,.541,coal,24)
 l.beam(-.797,21.02,.344,19.59,4.79,.56,cream)
 l.arcade(6.9,.05,6.04,3,4.21)
 l.sign(0,7.08,7.26,15.38,2.62)
 l.box(0,8.71,7.01,15.97,.31,1.12,t.accent)
 for(const s of [-1,1])d.quad(a(s*7.47,8.92,6.21),a(s*7.22,9.61,6.21),a(s*4.83,10.36,6.21),a(s*4.83,8.92,6.21),t.dark)
}

function terminal(l:Lot){
 const {a,d,theme:t}=l
 // Three glazed barrel vaults and a tall pair of sail fins face the quay.
 for(let i=-1;i<=1;i++){
  const x=i*9.38,y=i===0?9.64:6.87
  l.box(x,y*.5,-.36,9.35,y,11.56,t.dark)
  for(let j=0;j<14;j++){
   const q=j*Math.PI/14,t1=q+Math.PI/14
   const arch=(q:number,z:number)=>a(x+4.66*Math.cos(q),y+4.62*Math.sin(q),z)
   d.quad(arch(q,-6.14),arch(t1,-6.14),arch(t1,5.58),arch(q,5.58),j%2?0x408ea5:0x64b6c6)
   d.tri(arch(q,5.575),a(x,y,5.58),arch(t1,5.575),j%2?0x194862:0x2d7389)
   l.beam(x+4.66*Math.cos(q),y+4.62*Math.sin(q),x+4.66*Math.cos(t1),y+4.62*Math.sin(t1),5.71,.3,cream)
   if(j%2===0)l.beam(x,y,x+4.66*Math.cos(q),y+4.62*Math.sin(q),5.68,.086,t.sun)
  }
  for(let j=-2;j<=2;j++){
   l.box(x+j*1.77,y*.52,5.57,1.61,y*.94,.25,j%2?0x247483:0x24516b)
   l.box(x+j*1.77,y*.61,5.78,1.765,.142,.12,t.sun)
  }
  for(const s of [-1,1])l.box(x+s*4.56,y*.5,5.71,.33,y+.38,.31,cream)
 }
 for(const s of [-1,1]){
  l.box(s*10.9,10.51,-1.33,.239,21.63,.28,cream)
  d.tri(a(s*10.74,20.56,-1.41),a(s*10.74,10.31,.02),a(s*2.28,10.31,-1.41),cream)
  d.tri(a(s*11.09,18.27,-1.4),a(s*11.09,10.93,-1.4),a(s*14.81,10.93,-1.4),t.accent)
  l.box(s*11.54,20.69,-1.31,1.31,.83,.061,t.accent)
 }
 l.box(0,4.67,6.42,28.85,.38,2.5,t.accent)
 l.box(0,4.36,6.42,28.05,.26,2.21,cream)
 for(let j=-4;j<=4;j++)l.box(j*3.2,2.19,7.16,.27,4.38,.27,t.dark)
 l.circle(0,11.1,5.88,1.89,t.dark,32)
 l.circle(0,11.1,5.92,1.62,cream,32)
 for(let i=0;i<12;i++){
  const q=tau*i/12
  l.beam(1.27*Math.sin(q),11.1+1.27*Math.cos(q),1.51*Math.sin(q),11.1+1.51*Math.cos(q),5.96,.11,t.dark)
 }
 l.beam(0,11.1,-.77,11.98,6,.15,t.dark)
 l.beam(0,11.1,.72,11.42,6,.18,t.dark)
 l.sign(0,6.65,7.29,18.66,2.89)
}

function cinema(l:Lot){
 const {theme:t}=l
 l.box(0,5.48,-1.17,27.46,10.96,10.64,t.dark,11)
 l.arcade(25.75,.05,4.29,9,3.39)
 for(let i=-3;i<=3;i++){
  const x=i*4.02,h=21.2-Math.abs(i)*3.42
  l.box(x,h*.51,1.12,3.98,h,6.56,t.wall)
  l.box(x,h+.42,1.15,4.16,.33,6.84,t.accent)
  for(let j=-1;j<=1;j++)l.box(x+j*.87,(h+7.9)*.5,4.5,.25,h-7.91,.28,t.accent)
  l.box(x,h+.03,4.56,3.76,.21,.32,t.sun)
 }
 for(const s of [-1,1]){
  const x=5.46*s,y=13.44
  l.circle(x,y,4.98,2.44,t.dark,24);l.circle(x,y,5.03,2.22,t.sun,24)
  for(let i=0;i<5;i++)l.circle(x+1.37*Math.cos(i*tau/5),y+1.37*Math.sin(i*tau/5),5.08,.548,t.dark)
  l.circle(x,y,5.07,.346,t.dark)
  l.box(s*11.74,6.22,4.98,3.94,4.86,.79,t.accent)
  l.box(s*11.74,6.22,5.42,3.53,4.54,.11,cream)
  for(let i=-2;i<=2;i++)l.box(s*11.74,6.22+.68*i,5.54,2.7-Math.abs(i)*.41,.36,.13,t.dark)
 }
 l.box(0,5.92,6.17,19.57,3.64,3.37,t.accent)
 l.sign(0,5.92,7.88,17.53,2.61)
 for(const s of [-1,1]){
  l.box(0,5.92+s*1.66,7.86,19.65,.31,.23,t.dark)
  for(let i=-20;i<=20;i++)l.circle(i*.46,5.92+s*1.66,7.996,.128,t.sun,8)
 }
 for(let i=0;i<5;i++){
  const q=tau*i/5
  l.beam(0,16.42,1.73*Math.sin(q),16.42+1.73*Math.cos(q),4.72,.39,t.sun)
 }
}

export function landmark(l:Lot){
 l.box(0,-1.84,0,29.72,3.81,15.96,0x9d957f,10)
 l.box(0,.02,0,29.99,.24,15.99,cream)
 ;[market,pump,terminal,cinema][l.id](l)
 // Cross-street traffic sees the end wall first. Repeat the name above
 // the side entrance so either of the quay approaches can identify it.
 for(const side of [-1,1]){
  const sideLot=new Lot(l.q,l.a(side*14.14,0,-.56),l.h+side*Math.PI/2,l.id,1)
  sideLot.box(0,3.2,0,9.11,6.23,.23,l.theme.dark)
  sideLot.arcade(8.61,.16,.096,4,3.67)
  sideLot.sign(0,5.19,.356,8.42,1.91)
  sideLot.box(0,6.33,.12,9.51,.21,.88,l.theme.accent)
  for(const s of [-1,1]){
   sideLot.box(s*4.33,2.98,.413,.19,5.83,.19,l.theme.wall)
   sideLot.drum(s*3.02,2.93,.47,.154,.169,.61,l.theme.sun,8)
  }
 }
}

export function sampleLandmark(root:Group,p:V,h:number,seed:number){
 const q=new Quarter()
 landmark(new Lot(q,p,h,(seed&3) as QuarterId,seed))
 q.add(root)
}
