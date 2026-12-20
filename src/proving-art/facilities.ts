import * as T from 'three/webgpu'
import {Batch,generator} from '../art/world/kit'
import {islet} from '../scenery/headlands'
import {grove} from '../scenery/architecture'
import {finish,District} from '../scenery/mesh'
import {dockCrane,seaPlane} from '../scenery/marina'
import {v} from '../world/streets'
import type {Stencils} from './stencils'
import type {Solid} from '../contracts'

const chalk=0xf4e5cf,oxford=0x142a37,jade=0x187077,red=0xfc5014,silver=0x8a989a
const glass=0x254458,black=0x18202a
const H=Math.PI/2

/** Test facility built on a breakwater with the service pits inland and the container
 * terminal across the inlet. All supports are beyond the outside wall. */
export function facilities(root:T.Group,b:Batch,art:Stencils,landing?:Solid){
 const r=generator(10231),district=new District(),coast=new T.Group()
 const end=landing?landing.p.z-landing.size.z/2:-290
 const level=landing?landing.p.y+landing.size.y/2:0
 const extension=-290-end
 coast.position.y=level-3.5
 seaPlane(coast)
 const ridges=[
  [-146,-110,38,48,128],[-356,-313,207,156,242],[-295,5,151,118,148],
  [-151,-487,145,91,81],[-63,-563,90,75,78],[32,-651,213,107,94],
  [148,-496,111,68,79],[251,-342,103,63,88],[410,-165,176,151,146],
  [427,37,142,208,184],[99,231,177,92,106],[-99,159,109,121,79]
 ]
 for(const [x,z,w,h,d] of ridges)islet(district,x,z<-290?z-extension:z,w,h,d,r)
 for(let i=0;i<66+extension/4.9;i++){
  const x=-72-r()*19,z=26-4.9*i
  grove(district,v(x,2-level,z),r,1.4+r()*1.45,i%4>0)
 }
 for(let i=0;i<19;i++)grove(district,v(47-i*5,2-level,end-25-r()*8),r,1+r(),i%3===1)
 district.add(coast,finish(),'Industrial headland')
 root.add(coast)
 const put=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>b.piece(v(x,y,z),w,h,d,color)
 const mid=level/2-2,height=4-level
 put(-72,mid,-123-extension/2,45,height,330+extension,0x928470)
 put(55,mid,-125-extension/2,11,height,330+extension,0xa39886)
 put(133,mid,-175,37,height,261,0x968c80)
 if(landing){
  // Close the seam between the 96 m wide upper slab and the quay.
  for(const k of [-1,1])put(48.75*k,mid,-47,1.51,height,174,0x928470)
 }
 for(const [x,z,yaw] of [[128,-79,1.5],[132,-129,1.1],[135,-192,1.25],[125,-270,.85],[46,end-20,.91],[-46,end-17,-2.21]])dockCrane(b,v(x,0,z),yaw)
 for(let i=0;i<48;i++){
  const x=121+i%3*6,z=-73-Math.floor(i/3)*13
  const h=2.6*(1+Math.floor(r()*4))
  put(x,h/2,z,3,h,11.9,[0x9d592c,0x244d62,0xb14b26,0xc68f43][i%4])
  for(const s of [-1,1])put(x-1.51,h/2,z+s*5.81,.09,h,.15,oxford)
 }
 for(const z of [-2,-28,-55,-107,-134,-161,-194,-221,-264,...(landing?[-291,-318,-367,-394]:[])]){
  const {piece:p}=b.local(v(-67,0,z),H)
  const trim=z===-28||z===-107?red:jade
  const h=7+Math.floor(3*r())
  p(0,h*.5,0,25.5,h,18,0xabaaa0)
  p(0,h+.19,0,26.04,.4,18.51,chalk)
  p(0,h-.2,9,25.2,.32,.35,black)
  p(0,h-.65,9,25.6,.6,.43,trim)
  for(let n=-1;n<=1;n++){
   const x=n*8.37
   p(x,2.4,9.11,7.64,4.8,.23,oxford)
   p(x,2.3,9.245,7.19,4.34,.18,0x90999d)
   for(let k=0;k<10;k++)p(x,.35+.408*k,9.35,7.19,.044,.07,0x49575a)
   p(x,3.37,9.38,7.22,.64,.1,glass)
   p(x,5.62,9.11,7.6,1.35,.36,glass)
   for(let k=-3;k<=3;k++){
    p(x+k,5.62,9.32,.067,1.34,.12,silver)
    p(x+k,3.37,9.46,.051,.64,.06,chalk)
   }
   for(const side of [-1,1]){
    p(x+side*3.93,3.22,9.27,.29,6.44,.6,0x58666b)
    p(x+side*3.93,2.2,9.61,.32,2.4,.13,red)
    p(x+side*3.93,4.58,9.84,.36,.45,.24,0xffc778)
   }
   p(x,4.85,9.98,8.13,.18,2.46,oxford)
   p(x,4.9,11.21,8.15,.16,.15,chalk)
   p(x,4.71,10.76,5,.15,.14,0xffefbc)
   p(x,h+.79,1.51,3.8,1,2.6,silver)
   p(x,h+1.26,1.51,3.94,.17,2.76,oxford)
   if(!landing||z>-107||z<-264)continue
   // Louvered service roof. Fans, weather cowls and extraction ducts
   // are most visible when the dolly rises beside the airborne car.
   p(x,h+.8,2.83,3.42,.63,.08,glass)
   for(let j=0;j<4;j++)p(x,h+.57+j*.154,2.9,3.46,.043,.157,0x566774,0,.28)
   for(const k of [-1,1]){
    p(x+k*.891,h+1.41,1.52,1.48,.181,1.48,black,0,0,0,'barrel')
    p(x+k*.891,h+1.495,1.52,1.21,.123,1.21,0x48616a,0,0,0,'barrel')
    for(const a of [0,1.05,2.1])p(x+k*.891,h+1.564,1.52,1.17,.042,.176,silver,a)
    p(x+k*.891,h+1.593,1.52,.31,.091,.31,oxford,0,0,0,'barrel')
   }
   // Parking guides and a row of inspection lines within each open bay.
   for(const k of [-1,1])p(x+3.49*k,.012,12.74,.106,.02,6.86,0xcdad70)
   p(x,.013,14.32,6.82,.02,.103,chalk)
   p(x,1.09,9.407,.38,1.98,.066,silver)
   p(x,1.11,9.45,.19,.48,.043,oxford)
   p(x,1.39,9.48,.17,.095,.071,red)
   if(n===0){
    p(-5.93,h+.58,3.19,5.17,.68,.84,silver)
    p(-8.19,h+1.65,3.19,1.11,2.44,1.11,glass,0,0,0,'barrel')
    p(-8.19,h+2.57,3.19,1.19,.43,1.19,red,0,0,0,'barrel')
    p(-8.19,h+2.93,3.19,1.27,.15,1.27,black,0,0,0,'barrel')
   }
  }
  if(h>7)art.wall('#STRΛKE   //   WORKS',-57.36,h-1.43,z,16,1.15,H)
 }
 // Cantilevered timing lounge, roof aerials and mesh-fronted walkway.
 for(const z of [-80,-242]){
  const {piece:p,at}=b.local(v(-67,0,z),H)
  p(0,9,0,14,18,9.5,chalk)
  p(0,12,4.8,5,24,1.83,oxford)
  p(0,12,5.81,2,24,.45,red)
  for(const floor of [8,13,18]){
   p(0,floor,1,21,.64,17,silver)
   p(0,floor+1.88,1,19,3.21,15,glass)
   for(let i=-5;i<=5;i++)p(i*1.83,floor+1.88,8.5,.14,3.22,.23,chalk)
   for(const side of [-1,1]){
    for(let i=-3;i<=3;i++)p(9.56*side,floor+1.88,1+2.16*i,.13,3.24,.12,chalk)
    b.beam(at(side*6,floor-3.6,1),at(side*9,floor-.3,8.9),.38,oxford)
   }
   p(0,floor+3.61,1.8,21,.29,17.94,oxford)
   p(0,floor+3.84,1.9,21,.24,17.9,red)
  }
  p(0,22.26,1.82,22.91,.54,18.9,chalk)
  p(0,22.63,1.76,23.1,.27,19.22,oxford)
  p(0,23.92,3,18,2.66,.35,oxford)
  art.wall('#TIDEBREAK    /    04',-63.8,23.92,z,18,2.66,H)
  for(const x of [-6,4,8]) {
   p(x,26,-2,.18,11,.18,silver)
   p(x,31,-2,.23,.81,.23,red)
  }
 }
 // Alternating banks of stadium lamps and survey flags on the windward fence.
 for(const side of [-1,1])for(let i=0;i<10+Math.floor(extension/31.5);i++){
  const z=21-31.5*i
  const {piece:p,at}=b.local(v(side*52.6,0,z),-side*H)
  p(0,6.6,0,.34,13.2,.34,oxford,0,0,0,'barrel')
  p(0,1,0,.61,2,.61,silver)
  p(0,9,0,.37,3.9,.37,chalk)
  p(0,13.2,.1,4.2,.23,.32,silver)
  for(let j=-2;j<=2;j++){
   p(j*.8,13.9,.1,.66,1.26,.52,oxford,0,.36)
   p(j*.8,13.79,.36,.57,1.11,.04,0xfff8d4,0,.36)
  }
  b.beam(at(0,11.24,0),at(1.92,13.2,0),.11,silver)
  b.beam(at(0,11.24,0),at(-1.92,13.2,0),.11,silver)
  if(side===1)for(const k of [-1,1]){
   p(7*k,4.7,.75,.089,9.4,.089,silver)
   p(7*k,6.52,.75,.96,5.31,.07,k===1?red:jade)
   for(let j=0;j<3;j++)p(7*k,7.36+j*.36,.81,.86,.24,.061,chalk,0,0,.26)
  }
 }
 // Run-off backstop, measuring tower and dense row of parallel energy-absorbing modules.
 put(0,level/2-1,end-15,118,2-level,30,silver)
 put(0,5,end-13,86,10,15,oxford)
 for(let i=-13;i<=13;i++){
  put(i*3.1,6.3,end-5.41,2.95,4.8,1.02,i%5===0?0x658389:glass)
  put(i*3.1,9.3,end-5.1,3,.71,.74,i%3===0?chalk:red)
 }
 put(0,10.2,end-13,88,.42,20,chalk)
 art.wall('#TIDEBREAK     //     PROVING   GROUND',0,6.2,end-4.86,36,4.4)
 for(const s of [-1,1])for(let i=0;i<12;i++){
  put(s*(18+2*i),4.74,end-4.32,1.94,5.96,.43,i%6===0?red:glass)
  put(s*(18+2*i),3.23,end-4.02,1.95,.09,.2,chalk)
  put(s*(18+2*i),6.23,end-4.02,1.95,.09,.2,chalk)
 }
}
