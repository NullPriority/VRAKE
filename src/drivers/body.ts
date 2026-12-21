import {tailor} from '../passengers/cast/tailoring'
import {Builder,arc,type P,TAU,type Binding} from '../passengers/model/builder'
import {suits} from './roster'

export const buildWidth=[0,32,5,15,-4,39,2,23]
export function seated(b:Builder,i:number){
 const [skin,,,,coat,trim]=suits[i],ink=0x18223b,white=0xfff3da
 const bulk=buildWidth[i]
 b.joint(0,[0,0,0])
 b.ball(i===1?0x866344:ink,[0,678,-57],[170,92,129])
 for(const s of [-1,1]){
  const knee:P=[s*114,721,-347]
  b.tube(i===1?0x866344:ink,[[s*86,670,-79],knee,[s*102,623,-574]],[83,74,42],10)
  b.ball(i===1?0x866344:ink,knee,[73,74,76])
  b.ball(coat,[s*102,633,-624],[51,47,95])
  b.ball(trim,[s*102,611,-632],[53,15,98])
  for(let k=0;k<3;k++)b.ball(white,[s*102,675-k*2,-636-k*14],[32,5,6],8,4)
 }
 b.target=1
 tailor(b,12+i,coat,trim,ink,164+bulk,[0,2,4,6].includes(i),skin,true)
 // Blend the trapezius into the collar, keep the throat behind the
 // chin and soften the under-jaw light across the last two rings.
 const neck=[38,49,39,43,38,53,39][i]
 const rings=[[977,114,85,-22],[1013,88,73,-16],[1029,neck*1.48,57,-16],
   [1043,neck*1.16,48,-18],[1061,neck,43,-20],[1085,neck*1.02,47,-25],[1116,neck*1.08,51,-30]]
 b.grid(skin,36,6,(u,t)=>{
  const [y,w,d,z]=rings[Math.round(6*t)],angle=u*2*Math.PI
  const ridge=4*Math.exp(-((Math.abs(Math.sin(angle))-(.36+.53*t))**2)/.028)*Math.max(0,Math.cos(angle))
  return [(w+ridge)*Math.sin(angle),y-5*Math.cos(angle)*Math.sin(t*Math.PI),z-(d+ridge)*Math.cos(angle)]
 },(u,t)=>(.66+.13*Math.cos(2*Math.PI*u)+.055*Math.sin(12*Math.PI*u))*(1-.47*Math.max(0,t-.51)*2),
 (_,t)=>[1,2,Math.min(1,Math.max(0,(t-.3)/.56))],true)
 for(const s of [-1,1]){
  const shoulder=164+bulk
  const arm=s<0?6:11
  b.target=arm
  // Profile the deltoid continuously into the sleeve. Each ring carries
  // its own pitch, so the decoration cannot float across a bend.
  const tank=i===5||i===3,short=i===0||i===6
  const w=[49,60,51,54,50,66,47][i]
  const sleeve=[
   [shoulder-65,993,-35,3,0],[shoulder-44,999,-32,w*.44,.03],
   [shoulder-26,998,-34,w*.76,.095],[shoulder-7,987,-36,w*.94,.19],
   [shoulder+5,964,-48,w*1.08,.43],[shoulder+12,944,-75,w*1.06,.68],
   [shoulder+16,930,-101,w*1.04,.87],[shoulder+20,920,-120,w*1.02,.98],
   [shoulder+23,913,-130,w*1.01,1],[shoulder+25,901,-147,w,1.02],
   [194+bulk*.45,894,-158,w*.96,1.02],[198+bulk*.42,887,-170,w,1.03],
   [205+bulk*.25,870,-196,w*.92,1.01],[208+bulk*.19,855,-212,w*.95,.94],
   [210,840,-229,w*.83,.93],[210,823,-249,52,.95],[210,815,-260,51,1.57],
   [210,825,-274,51,2.12],[208,837,-289,53,2.41],
   [204,862,-311,54,2.49],[196,883,-329,51,2.49],[193,891,-338,47,2.49],
   [190,898,-345,49,2.49],[187,917,-365,45,2.49],[184,932,-380,43,2.49],
   [183,938,-386,45,2.49],[177,954,-404,42,2.49],[173,966,-413,38,2.49]]
  function point(a:number,j:number,out=0):P{
   const [x,y,z,r,angle]=sleeve[j]
   const exposed=tank||(j>12&&short)||(i===1&&j>13)
   const d=r*(exposed&&j>18?.78:1)+out+(exposed?.6:1.9)*Math.cos(4*a+j*.79)
   // Elliptic cap slopes away from the clavicle, including when the
   // shoulder lifts. The upper sleeve is fuller in depth than width.
   const cap=Math.max(0,1-j/8)
   return [s*x+d*(1-.1*cap)*Math.sin(a),y+d*Math.sin(angle)*Math.cos(a)-s*cap*d*.19*Math.sin(a),z-d*(1+.27*cap)*Math.cos(angle)*Math.cos(a)]
  }
  function at(j:number):Binding{
   if(j<6)return [1,arm,Math.min(1,.10+j*.17)]
   if(j<14)return arm
   if(j<19)return [arm,arm+1,(j-14)/4]
   return arm+1
  }
  function band(color:number,lo:number,hi:number,out=0){
   const step=(t:number)=>lo+Math.round((hi-lo)*t)
   b.grid(color,20,hi-lo,(u,t)=>point(u*TAU,step(t),out),
    (u,t)=>.88+.085*Math.sin(u*TAU*4+step(t)*.8)+.05*Math.cos(step(t)*3.8),(_,v)=>at(step(v)),true)
  }
  if(tank){
   band(skin,0,27)
   // Tank armholes are edged on the chest, leaving the full deltoid bare.
  }else{
   const hem=short?10:i===1?13:27
   band(coat,0,hem)
   if(hem<27){
    band(skin,hem,27)
    if(i===1){
     band(0x415675,10,13,4)
     band(coat,11,12,7)
     band(0x8092a2,12,13,6)
    }else band(trim,9,10,1.6)
   }else{
    band(ink,24,27,2)
    if(i===2)band(trim,25,26,4)
    b.target=arm+1
    b.tube(ink,arc(18,u=>point(TAU*u,24,4)),2,4)
   }
  }
  // The heel of the hand narrows around the wrist and fans outward
  // into individual knuckles. Bone indices stay on the steering skeleton.
  b.target=arm+2
  b.oval(skin,[[944,23,23,-399,s*177],[964,30,26,-408,s*174],[989,37,23,-412,s*171],[1012,42,20,-412,s*170],[1031,41,17,-412,s*170],[1044,35,13,-412,s*170]],18,.82,[[arm+1,arm+2,.12],[arm+1,arm+2,.56],arm+2,arm+2,arm+2,arm+2])
  const nail=([0xf9b59a,0xf5bf96,0xd58c71,0xf8b37e,0xf9b799,0xb77a61,0xffceac])[i]
  if(i===0||i===3||i===5){
   b.target=arm+1
   for(let j=0;j<3;j++)b.tube([ink,trim,white][j],arc(18,u=>point(TAU*u,24+j,1)),j===1?4:2.4,6)
  }
  const fingers=s<0?20:25
  b.target=fingers
  const thumb:P=[s*119,1034,-393]
  b.tube(skin,[[s*151,981,-413],[s*131,1005,-394],thumb],[18,14,10],10)
  b.ball(skin,thumb,[10,11,10],10,6)
  for(let k=0;k<4;k++){
   const x=s*(140+k*20),dx=s*(k-1.5)*3.2
   const y=1076+[4,9,2,-10][k],tip:P=[x+dx*2,y+[27,30,28,26][k],-409]
   const w=[10.3,10.1,9.9,8.4][k]
   b.target=k<2?fingers+1+2*k:arm+3
   b.ball(skin,[x,1033,-411],[w*1.1,14,14],9,5)
   b.tube(skin,[[x,1029,-412],[x,1044,-413],[x+dx,1061,-412],[x+dx,y,-412]],[w*1.1,w,w*.92,w],9)
   if(i===4&&k===2)b.tube(0xf7b859,[[x,1044,-413],[x+dx*.3,1049,-413]],w+1.6,10)
   b.ball(skin,[x+dx,y,-412],[w,w,w],9,6)
   b.target=k<2?fingers+2+2*k:arm+4
   b.tube(skin,[[x+dx,y-5,-412],[x+dx*1.6,y+12,-410],tip],[w,w*.86,w*.8],9)
   b.ball(skin,tip,[w*.82,w*.92,w*.82],9,6)
   b.ball(i===4?0xa22145:nail,[tip[0],tip[1]-3,-416],[w*.65,7,1.8],8,5)
  }
  b.target=1
 }
}
