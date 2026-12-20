import {Builder,arc,TAU,type P} from '../passengers/model/builder'
import {suits} from './roster'
import {coiffure} from './wardrobe'

const ink=0x201628,ivory=0xfff3dc
export function portrait(b:Builder,i:number){
 const [skin,shade,hair,,coat,trim,iris]=suits[i]
 const w=[96,109,90,97,93,113,99,101][i],j=[55,95,64,60,54,101,65,75][i]
 const nose=[17,25,19,17,13,26,16,21][i]
 const height=[18,16,19,16,16,16,19,15][i]
 const look=[1,-2,0,1,-3,2,0,-1][i]
 b.finish(.56)
 b.oval(skin,[[-119,3,4,-52],[-115,j*.53,34,-57],[-103,j*.82,56,-46],[-85,j,78,-29],
 [-69,(w+j)*.5,91,-16],[-46,w*.97,104,-5],[-25,w,109],[-8,w*.99,108],
 [13,w*.97,108],[30,w*.99,111],[58,w,108],[83,w*.93,98],[104,w*.71,76],[117,35,40],[120,2,2]],32,.84)
 for(const s of [-1,1]){
  b.ball(skin,[s*w,-22,1],[20,31,17],12,8,-s*.2)
  b.ball(shade,[s*(w+5),-21,-11],[10,20,7])
  b.ball(skin,[s*(w+3),-25,-16],[7,11,4])
  if([0,2,4,6].includes(i)){
   b.finish(.24,.33,.5)
   b.ball(trim,[s*(w+4),-47,-9],[10,10,10])
   if(i===0||i===4)b.tube(0xffcf67,arc(15,t=>[s*(w+5)+Math.cos(t*TAU)*13,-66+Math.sin(t*TAU)*19,-10]),3.4)
  }
  b.finish(.59)
  const x=s*w*.42
  b.tube(shade,[[s*24,-18,-105],[s*42,-22,-101],[s*60,-21,-94]],[.1,2,.1])
  if(i===0||i===3||i===6)for(let k=0;k<5;k++){
   const u=37+k*7
   b.ball(shade,[s*u,-32+k%2*5,-110+16*(u/65)**2],[2.2,1.6,2.2],6,4)
  }
  // Smile creases, small eyebrow accents and lower lash line.
  if(i===5||i===1||i===7)b.tube(shade,[[s*42,-49,-101],[s*51,-57,-96],[s*53,-66,-92]],[.3,2.8,.3],7)
  b.target=s<0?3:4
  // Concentric curved patches follow one scleral dome. A small lift at
  // each pigment boundary keeps the iris seated even in profile.
  const dome=(u:number,v:number,lift:number):P=>[
   x+u,1+v+.10*s*u,-117+s*u*.35+10*(u*u/529+v*v/(height*height))-lift
  ]
  const layer=(color:number,rx:number,ry:number,dx:number,dy:number,lift:number)=>{
   b.grid(color,24,4,(u,v)=>dome(dx+rx*v*Math.sin(TAU*u),dy+ry*v*Math.cos(TAU*u),lift),(_,v)=>1.05-.15*v,undefined,true)
  }
  layer(ink,26,height+3,0,1,-.8)
  layer(ivory,23,height,0,0,0)
  b.target=s<0?18:19
  b.finish(.23,0,.6)
  layer(ink,height*.79,height*.96,-s*2+look,0,.7)
  layer(iris,height*.67,height*.84,-s*2+look,0,1.5)
  layer(0xffd994,height*.48,height*.32,-s*2+look,-height*.39,1.95)
  layer(ink,height*.47,height*.61,-s*2+look,1,2.2)
  b.ball(0xffffff,dome(4-s*2+look,5,3.6),[3.3,3.3,2],8,5)
  b.ball(ivory,dome(-4-s*2+look,-6,3.3),[1.2,1.2,1],6,4)
  b.target=s<0?3:4
  // Curved lids follow the eye dome and occlude the iris with a
  // distinct slant and aperture on each side of the face.
  const shut=[.12,.5,.03,.22,.42,.52,.02,.28][i]+s*[.03,.16,.015,.06,.09,-.21,0,.12][i]
  const upper=(t:number,v:number):P=>{
   const u=2*t-1,edge=Math.sqrt(Math.max(0,1-u*u))
   const rise=height*edge
   return dome(24*u,rise*(1.24-(shut+.26)*v)+(i===5||i===1?5:1)*s*u,4.28)
  }
  b.finish(.57)
  b.grid(skin,16,3,upper,(_,v)=>1-v*.21)
  b.tube(ink,arc(14,t=>upper(t,1)),arc(14,t=>.24+2.06*Math.sin(Math.PI*t)))
  if(i%2===0)b.tube(ink,[dome(s*12,height*.83,1),dome(s*22,height*.42,1),[x+s*32,15,-88]],[3,4,.2])
  b.target=2
  b.finish(.62)
  b.target=s<0?16:17
  const a=[-4,-9,8,-5,-4,-10,4,-7][i]+s*(i===1?9:i===5?12:4)
  b.tube(i===2?hair:ink,[[s*14,30+a,-107],[s*30,34+a*.65,-109],[s*51,37,-103],[s*74,29,-81]],
   [2,i%2?10:6,i%2?9:5,1],8)
 }
 b.target=2
 b.oval(skin,[[-43,4,7,-110],[-39,nose*.91,11,-117],[-32,nose,15,-118],[-25,nose*.86,14,-117],[-9,12,12,-108],[15,9,9,-103],[30,4,4,-102]],14)
 for(const s of [-1,1])b.ball(shade,[s*nose*.61,-38,-124],[nose*.23,2.5,4],8,4)
 b.target=5
 const mouth=(t:number,v:number):P=>{
  const u=2*t-1
  const curl=[14*u*u+6*u,-5*u*u-4*u,8*(1-u*u),11*u*u+4*u,-11*u+8*u*u,8*u-4*u*u,17*u*u,11*u*u-11*u][i]
  const wide=[47,35,18,46,38,43,42,44][i]
  const open=[23,8,23,25,10,12,20,15][i]
  const depth=i===2?Math.sqrt(1-u*u):1-u*u
  return [u*wide,-62+curl-v*open*depth,-114+8*u*u+v*2]
 }
 b.tube(i===4?0xbc1545:shade,arc(14,t=>mouth(t,1)),arc(14,t=>.5+4*Math.sin(Math.PI*t)))
 b.grid(0x491528,16,4,mouth)
 if(i===4)b.tube(0xcf114a,arc(14,t=>mouth(t,0)),arc(14,t=>.5+4*Math.sin(Math.PI*t)))
 if(i!==4&&i!==2&&i!==1)b.grid(ivory,16,2,(u,v)=>{
  const p=mouth(.04+.92*u,.08+v*(i===5?.79:i===3?.36:.57));p[2]-=1;return p
 })
 if(i!==5&&i!==1)b.grid(0xe8727d,12,3,(u,v)=>{
  const p=mouth(.29+.42*u,.975-v*.22*Math.sin(Math.PI*u))
  p[2]-=1.5;return p
 })
 b.target=2
 coiffure(b,i,w,hair,coat,trim)
}
