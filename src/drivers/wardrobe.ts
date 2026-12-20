import {Builder,arc,TAU,type P} from '../passengers/model/builder'
import {suits} from './roster'

const ink=0x20172b,gold=0xffbc39,white=0xfff7df
const sides=[-1,1]
export function coiffure(b:Builder,i:number,w:number,h:number,c:number,t:number){
 const light=suits[i][3]
 b.finish(.58)
 // Sweep the hairline from the temples up to the forehead.
 const cap=(color:number,scale=1,lift=0)=>{
  b.grid(color,28,10,(u,v)=>{
   const a=u*TAU,r=(1-v)*(2.1-Math.cos(a)*.97)+.002
   return [Math.sin(a)*Math.sin(r)*(w+10)*scale,Math.cos(r)*135+lift,-Math.cos(a)*Math.sin(r)*123*scale]
  },(_,v)=>.67+.35*v,undefined,true)
 }
 const ring=(s:number,r:number,z:number,color:number,width:number,y=2,x=w*.42)=>{
  b.tube(color,arc(24,t=>[s*(x+r*Math.sin(TAU*t)),y+r*Math.cos(TAU*t),z+Math.sin(TAU*t)*6]),width,7)
 }
 const headphones=(s:number)=>{
  b.finish(.34,.18,.36)
  for(const [k,color] of [ink,t,c,t].entries()){
   b.ball(color,[s*(w+8+k*9),-4,0],[18,51-9*k,51-9*k],16,10)
  }
 }
 cap(h)
 switch(i){
  case 0: // vinyl rosettes, orange record grooves and DJ cans
   for(const s of sides){
    b.ball(h,[s*96,96,6],[54,54,58],16,10)
    for(let k=0;k<9;k++){
     const a=k*TAU/9
     b.ball(k%3? h:light,[s*(96+34*Math.cos(a)),96+34*Math.sin(a),-6],[24,25,43])
    }
    ring(s,27,-51,t,4,96,96)
    b.ball(ink,[s*96,96,-48],[24,24,9])
    b.ball(t,[s*96,96,-57],[11,11,3])
    headphones(s)
   }
   b.tube(t,arc(14,u=>[122*Math.cos(Math.PI*u),145*Math.sin(Math.PI*u),0]),7)
   for(let k=0;k<5;k++)b.ball(k===1?light:h,[66-32*k,92-6*k,-78],[26,41,48],12,8,-.79)
   break
  case 1: // mechanic's billed cap and handlebar
   b.finish(.76)
   cap(t,1.04,9)
   b.ball(c,[0,60,-102],[115,10,73],24,6)
   b.ball(t,[0,66,-102],[115,9,73],24,6)
   b.ball(c,[0,99,-94],[28,24,12])
   for(let k=-1;k<=1;k++)b.ball(t,[k*11,99,-106],[3,11,3],8,4,-.45)
   for(const s of sides){
    b.tube(h,[[0,-48,-112],[s*26,-51,-120],[s*56,-64,-103],[s*76,-50,-88],[s*79,-35,-83]],[8,16,13,7,1],10)
    b.tube(light,[[s*11,-45,-135],[s*32,-51,-135],[s*55,-60,-116]],[1,3,1])
    b.ball(h,[s*97,3,-39],[16,45,23])
   }
   break
  case 2: // cloud curls and brass orbit spectacles
   for(let k=0;k<17;k++){
    const a=k*TAU/17
    b.ball(k%3?h:white,[Math.sin(a)*86,45+42*Math.cos(a)+9*Math.sin(a*4),-85*Math.cos(a)],[38,43,38])
   }
   b.ball(h,[32,110,22],[65,52,66],16,10)
   b.finish(.22,.45,.5)
   for(const s of sides){
    ring(s,32,-125,ink,5)
    ring(s,32,-129,gold,3)
    b.tube(gold,[[s*70,6,-117],[s*86,9,-81],[s*101,1,-16]],4)
    b.ball(t,[s*67,18,-125],[7,7,7])
   }
   b.tube(gold,[[-9,2,-126],[0,6,-127],[9,2,-126]],4)
   break
  case 3: // surf helmet with dorsal fin
   b.finish(.28,.16,.52)
   cap(c,1.07,6)
   b.tube(t,arc(19,u=>[122*Math.cos(Math.PI*u),64*Math.sin(Math.PI*u),-123*Math.sin(Math.PI*u)]),7)
   for(const s of sides){
    headphones(s)
    for(let k=0;k<3;k++)b.ball(ink,[s*(65+k*15),74-k*10,-95+k*12],[4,12,7],8,5,-s*.35)
   }
   b.oval(t,[[106,18,109,-12],[141,13,71,-14],[164,8,38,5],[177,1,3,47]],12)
   break
  case 4: // sculpted violet bob with a lightning streak
   b.ball(h,[-19,109,-31],[90,36,77],16,9,-.17)
   for(const s of sides)for(let k=0;k<6;k++){
    b.tube(k===1?light:h,[[s*53,103,24],[s*(85+k*2),57,-61+k*26],[s*95,-40,-62+k*29],[s*(104+k*3),-91+k*4,-54+k*26],[s*(112+k*3),-126+k*4,-37+k*23]],[21,34,26,18,1],10)
   }
   for(let k=0;k<6;k++)b.tube(k===2?t:h,[[74,90,2],[46-k*15,109,-63+k*4],[-22-k*10,75,-102+k*3],[-60-k*6,24+k*8,-94+k*4]],[14,29,20,2],10)
   for(const k of [0,1])b.ball(gold,[79+k*7,53-k*13,-79],[22,4,8],10,6,.53)
   break
  case 5: // double fade, temple braids, chin beard
   for(let k=-4;k<=4;k++){
    const x=k*23,r=Math.sqrt(1-(x/120)**2)
    b.tube(k===-3?gold:h,arc(10,u=>[x,r*141*Math.sin(.4+u*2.35),-r*118*Math.cos(.4+u*2.35)]),14,8)
   }
   for(const s of sides){
    b.tube(h,[[0,-106,-88],[s*55,-99,-74],[s*89,-68,-42],[s*107,-9,-23],[s*109,44,-20]],[30,32,24,13,12],10)
    b.ball(gold,[s*121,-43,-11],[8,8,8])
   }
   b.ball(h,[0,-105,-100],[49,27,21])
   b.ball(0xfbc590,[56,37,-102],[8,15,6],10,6,-.4)
   break
  case 6: // striped candy visor and a soft serve swirl
   for(const s of sides)for(let k=0;k<3;k++)b.ball(h,[s*(91+k*4),17-k*27,56],[38,55,53])
   for(let k=0;k<4;k++)b.ball(k%2?light:h,[k*12-20,98+18*k,2],[108-k*23,30-k*2,99-21*k],16,8,.17)
   b.ball(t,[50,151,-23],[20,20,20])
   b.oval(t,[[45,109,119],[51,113,122],[74,105,117],[81,101,110]],24)
   b.oval(white,[[56,113,123],[63,111,122]],24)
   b.ball(t,[0,46,-100],[109,7,67],22,6)
   for(const s of sides)b.ball(h,[s*96,25,-23],[17,44,38])
   break
  case 7: // painted flight shell with raised goggles
   b.finish(.31,.12,.58)
   cap(c,1.07,8)
   b.tube(t,arc(19,u=>[0,8+135*Math.sin(.6+u*2.45),-130*Math.cos(.6+u*2.45)]),13)
   for(const s of sides){
    headphones(s)
    b.tube(ink,[[s*53,79,-94],[s*111,63,-33],[s*118,51,21]],13)
    b.ball(ink,[s*45,82,-90],[49,39,36],16,10)
    b.ball(t,[s*45,84,-98],[43,34,34],16,10)
    b.ball(0x17607c,[s*45,85,-104],[38,30,32],16,10)
    b.ball(0x77e4ed,[s*45+6,94,-134],[19,4,4],10,6,-.48)
   }
   b.tube(ink,[[-132,-17,-14],[-118,-61,-63],[-62,-78,-123]],4)
   b.ball(ink,[-60,-79,-123],[19,11,10])
 }
}
