import {Builder,arc,type P} from '../passengers/model/builder'
import {suits} from './roster'

export const buildWidth=[0,32,5,15,-4,39,2,23]
export function seated(b:Builder,i:number){
 const [skin,,,,coat,trim]=suits[i],ink=0x18223b,white=0xfff3da
 const bulk=buildWidth[i]
 b.joint(0,[0,0,0])
 b.ball(ink,[0,678,-57],[170,92,129])
 for(const s of [-1,1]){
  const knee:P=[s*114,721,-347]
  b.tube(ink,[[s*86,670,-79],knee,[s*102,623,-574]],[83,74,42],10)
  b.ball(ink,knee,[73,74,76])
  b.ball(coat,[s*102,633,-624],[51,47,95])
  b.ball(trim,[s*102,611,-632],[53,15,98])
  for(let k=0;k<3;k++)b.ball(white,[s*102,675-k*2,-636-k*14],[32,5,6],8,4)
 }
 b.target=1
 b.oval(coat,[[644,151,98,-38],[753,144+bulk,110,-49],[875,160+bulk,125,-44],[967,175+bulk,124,-37],[1004,162+bulk,111,-33],[1033,81,79,-29],[1037,1,1,-29]],20,.84,[0,[0,1,.45],1,1,1,1,1])
 b.oval(skin,[[998,57,61,-29],[1073,52,61,-30],[1142,62,62,-31]],14,1,[1,[1,2,.4],2])
 b.tube(ink,[[0,715,-161],[0,907,-171],[0,985,-160],[0,1020,-125]],8)
 for(const s of [-1,1]){
  b.tube(trim,[[s*22,721,-160],[s*24,900,-171],[s*37,976,-162],[s*76,1022,-127]],[5,7,12,12])
  const shoulder:P=[s*(164+bulk),957,-35],elbow:P=[s*210,818,-258]
  const arm=s<0?6:11
  b.target=arm
  b.ball(coat,shoulder,[74,75,88])
  b.tube(coat,[shoulder,[s*(192+bulk),924,-114],elbow],[79,73,55],12)
  b.ball(coat,elbow,[56,58,58])
  b.tube(trim,[[s*(181+bulk),955,-80],[s*(196+bulk),921,-125]],77,12)
  b.tube(white,[[s*(196+bulk),917,-134],[s*(197+bulk),908,-146]],74,12)
  b.target=arm+1
  b.tube(i===5?skin:coat,[elbow,[s*205,851,-299],[s*173,965,-412]],[53,56,38],12)
  b.tube(trim,[[s*183,932,-381],[s*175,961,-410]],44,10)
  // Driving gloves. The cuff and knuckles articulate independently so
  // the palm can fan open, scoop and close around the rim again.
  b.target=arm+2
  b.ball(ink,[s*170,1002,-412],[46,53,26],12,8)
  b.ball(coat,[s*170,1012,-433],[39,31,9],12,6)
  b.tube(trim,[[s*147,1007,-442],[s*165,1018,-442],[s*191,1008,-440]],4,6)
  for(let k=0;k<2;k++)b.ball(white,[s*(159+21*k),1023,-438],[4,4,4],6,4)
  const fingers=s<0?20:25
  b.target=fingers
  b.tube(ink,[[s*148,985,-413],[s*128,1008,-394],[s*120,1036,-393]],[19,15,12],8)
  b.ball(trim,[s*120,1036,-393],[11,12,11],8,5)
  for(let k=0;k<4;k++){
   const x=s*(138+k*21),dx=s*(k-1.5)*4
   const y=1079+[4,10,3,-7][k],tip:P=[x+dx*2,y+32,-409]
   b.target=k<2?fingers+1+2*k:arm+3
   b.tube(ink,[[x,1031,-412],[x+dx,y,-412]],[11.6,9.5],8)
   b.ball(trim,[x,1045,-421],[8,9,5],7,4)
   b.tube(trim,[[x+dx,1061,-412],[x+dx,1067,-412]],10.8,8)
   b.ball(ink,[x+dx,y,-412],[10,11,10],7,4)
   b.target=k<2?fingers+2+2*k:arm+4
   b.tube(i===5||i===4?skin:i===0||i===2||i===6?coat:ink,[[x+dx,y-8,-412],tip],[10,9],8)
   b.ball(trim,tip,[9,9,9],8,5)
  }
  b.target=1
 }
 // Distinct neckwear, left shoulder harness and enamel dispatch badge
 if(i===4||i===7||i===3){
  b.oval(trim,[[983,78,79,-60],[1012,128,105,-53],[1060,106,95,-40],[1074,68,73,-35]],18)
  for(let k=0;k<3;k++)b.tube(coat,arc(12,u=>[(u-.5)*182,1011+k*15+20*u,-155+49*(u*2-1)**2]),3)
 }else if(i===2||i===6){
  for(const s of [-1,1])b.ball(white,[s*49,1012,-122],[48,49,26],12,8,-s*.72)
  b.ball(trim,[0,982,-161],[29,28,16])
 }else{
  for(const s of [-1,1])b.tube(trim,[[s*49,980,-154],[s*94,1043,-81],[s*84,1052,-2]],[10,35,23],9)
 }
 b.tube(ink,[[-148,1023,12],[-130,1021,-108],[-75,951,-179],[25,837,-185],[156,681,-137]],22,8)
 b.tube(0x385068,[[-139,1029,-111],[-85,953,-195],[17,836,-202],[148,680,-154]],4)
 b.ball(ink,[103,937,-150],[33,35,15])
 b.ball(trim,[103,937,-159],[27,30,13])
 for(let k=0;k<3;k++)b.ball(ink,[92+11*k,937,-172],[3,13,3],8,4,-.45)
}
