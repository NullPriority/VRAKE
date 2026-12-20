import type * as T from 'three/webgpu'
import type {EndlessStage} from '../../../world/endless'
import type {Streetscape} from '../modules/surfacing'
import {Batch} from '../kit'
import {v} from '../../../world/streets'

/** The root district has no predecessor uphill. Its pavement begins
 * at +24 m, so close that seam with an overlook and the bay below it.
 * These skyline elements retire with the opening district. */
export function harbor(s:EndlessStage,district:T.Group,palette:Streetscape){
 const b=new Batch(),iron=0x25414b,cap=0x9e9985,red=0xbb401d,tan=0xf1cda0
 const {x,y,z}=s.pickup
 const p=(u:number,h:number,d:number)=>v(x+u,y+h,z+d)
 const box=(u:number,h:number,d:number,w:number,l:number,m:number,c:number)=>b.piece(p(u,h,d),w,l,m,c)
 box(0,-3.03,29,212,6,10,0xa8967d)
 box(0,-2.12,19,212,3.56,11,0xa8967d)
 for(let i=-26;i<=26;i++){
  const u=i*4
  box(u,.46,26,.35,1.07,.41,cap)
  box(u,1.03,26,.45,.12,.51,tan)
  if(i<26){
   box(u+2,.12,26,4,.24,.39,cap)
   for(let k=0;k<3;k++)box(u+2,.36+k*.29,26,4,.055,.085,iron)
  }
  if(i%4===2||i%4===-2){
   box(u,2.44,27,.13,5.12,.13,iron)
   box(u,4.78,27,.55,.18,.55,iron)
   b.piece(p(u,5.18,27),.54,.73,.54,0xffeca7,0,0,0,'lamp')
   box(u,5.52,27,.53,.095,.53,iron)
   box(u+.63,3.2,27,1.04,1.76,.08,0x138d93)
   for(const k of [-1,1])b.beam(p(u+.63+k*.46,3.37,26.94),p(u+.63,2.92,26.94),.102,tan)
  }
 }
 // Two riveted portal towers and a stitched catenary across the tide.
 const span=142,mid=36
 for(let i=-1;i<=1;i+=2){
  const u=mid+i*span*.5
  box(u,-12,159,9,25,20,cap)
  for(const d of [152,166]){
   box(u,13,d,3.3,55,3.4,red)
   box(u,40,d,3.95,1.36,4.25,red)
   for(let j=-1;j<=1;j++)box(u+1.26*j,14,d-1.79,.24,51,.31,0xdd5535)
   box(u,41,d,.48,1.59,.46,iron)
   box(u,41.81,d,.65,.42,.65,0xffab2b)
  }
  for(let j=0;j<5;j++)box(u,15+5.3*j,159,3.04,1.63,13.7,red)
 }
 box(mid,6,159,370,2.38,14,red)
 box(mid,7.54,159,370,.68,15,iron)
 for(const d of [152,166]){
  const h=(u:number)=>Math.abs(u)<=71?11+28*(u/71)**2:9+30*((176-Math.abs(u))/105)**2
  for(let i=-35;i<=35;i++){
   const a=i*5,bottom=p(mid+a,8,d),top=p(mid+a,h(a),d)
   b.beam(top,bottom,.14,red)
   if(i<35){
    b.beam(top,p(mid+a+5,h(a+5),d),.51,red)
    b.beam(p(mid+a,5,d),p(mid+a+5,7,d),.22,0xea713a)
   }
  }
 }
 for(let j=0;j<18;j++){
  const u=j*30-247
  b.piece(p(u,-39,254+12*Math.sin(j)),113,87+25*Math.sin(j*1.42),96,0x618177,0,0,0,'geo')
 }
 const group=b.mesh('Crown overlook · suspension bridge',palette.fixtures,false)
 group.userData.station=0;group.userData.length=40
 district.add(group)
}
