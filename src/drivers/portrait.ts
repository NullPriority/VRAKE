import {Builder,arc,TAU,type P} from '../passengers/model/builder'
import {suits} from './roster'
import {coiffure} from './wardrobe'

const ink=0x201628,ivory=0xfff3dc
export function portrait(b:Builder,i:number){
 const [skin,shade,hair,,coat,trim,iris]=suits[i]
 const w=[96,109,90,97,93,113,99,101][i],j=[55,95,64,60,54,101,65,75][i]
 const nose=[17,25,19,17,13,26,16,21][i]
 const grin=[1,.34,.6,.92,.68,.15,.8,.68][i]
 const height=[18,14,17,16,15,14,19,15][i]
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
  b.finish(.23,0,.6)
  layer(ink,height*.79,height*.96,-s*2,0,.7)
  layer(iris,height*.67,height*.84,-s*2,0,1.5)
  layer(ink,height*.47,height*.61,-s*2,1,2.2)
  b.ball(0xffffff,dome(4-s*2,5,3.6),[3.3,3.3,2],8,5)
  b.ball(ivory,dome(-4-s*2,-6,3.3),[1.2,1.2,1],6,4)
  if(i%2===0)b.tube(ink,[dome(s*12,height*.83,1),dome(s*22,height*.42,1),[x+s*32,15,-88]],[3,4,.2])
  b.target=2
  b.finish(.62)
  const a=[-4,-10,4,-5,-7,-13,4,-8][i]+s*(i===1?9:4)
  b.tube(i===2?hair:ink,[[s*14,30+a,-107],[s*30,34+a*.65,-109],[s*51,37,-103],[s*74,29,-81]],
   [2,i%2?10:6,i%2?9:5,1],8)
 }
 b.oval(skin,[[-43,4,7,-110],[-39,nose*.91,11,-117],[-32,nose,15,-118],[-25,nose*.86,14,-117],[-9,12,12,-108],[15,9,9,-103],[30,4,4,-102]],14)
 for(const s of [-1,1])b.ball(shade,[s*nose*.61,-38,-124],[nose*.23,2.5,4],8,4)
 b.target=5
 const mouth=(t:number,v:number):P=>{
  const u=2*t-1
  const curl=i===5?10*u:i===4?-11*u+8*u*u:grin*(15*u*u+5*u)
  return [u*(32+grin*16),-60+curl-v*(10+grin*14)*(1-u*u),-113+8*u*u+v*2]
 }
 b.tube(i===4?0xbc1545:shade,arc(14,t=>mouth(t,1)),arc(14,t=>.5+4*Math.sin(Math.PI*t)))
 b.grid(0x491528,16,4,mouth)
 if(i===4)b.tube(0xcf114a,arc(14,t=>mouth(t,0)),arc(14,t=>.5+4*Math.sin(Math.PI*t)))
 if(i!==4)b.grid(ivory,16,2,(u,v)=>{
  const p=mouth(.04+.92*u,.08+v*(i===5?.79:i===3?.36:.57));p[2]-=1;return p
 })
 b.target=2
 coiffure(b,i,w,hair,coat,trim)
}
