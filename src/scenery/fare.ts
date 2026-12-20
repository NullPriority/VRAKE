import type {Group,Material} from 'three/webgpu'
import {height,point,v,type Streets} from '../world/streets'
import {grove,pagoda,villa} from './architecture'
import {basis} from './mesh'
import {generator} from '../art/world/kit'
import {Lot,Quarter,storefront,type QuarterId} from './quarter'
import {landmark} from './landmarks'

/** Stable IDs map to jobs and palette families. Interchangeable 15 m
 * frontages use their own seeds. A change on one corner cannot shift
 * a different storefront's geometry. */
export const destinationLots=[
 {id:0,name:'kiln',x:18,z:34,h:0},
 {id:1,name:'pump',x:0,z:-176,h:Math.PI},
 {id:2,name:'terminal',x:145,z:-176,h:Math.PI},
 {id:3,name:'cinema',x:141,z:34,h:0},
] as const

const half=Math.PI/2
function serviceBlock(q:Quarter,id:QuarterId,x:number,z:number){
 const a=basis(v(x,height(z),z),0)
 const seed=1907+id*131
 const d=q.walls
 const eastWest=(id===1||id===3)?-1:1
 for(const side of [-1,1]){
  // Side storefronts face one of the fast avenues or the narrow canal.
  // Keep the deepest awning behind the 24.25 m collision half-width.
  const stall=new Lot(q,a(side*19.17,.12,0),side*half,id,seed+side)
  storefront(stall,side===eastWest?2:3)
  d.block(stall.a,0,-1.38,0,14.98,3,9.6,0xae9886,10)
  // Three modular lots facing the horizontal streets. Leave a planted
  // break between each outer shop and the central destination business.
  const h=side>0?0:Math.PI
  const streetY=height(z-side*17)
  const loc=basis(v(x,streetY,z-side*11.56),h)
  const mid=new Lot(q,loc(0,0,0),h,id,seed+3*side)
  d.block(loc,0,-1.32,0,48.32,2.86,10.72,0x948879,10)
  storefront(mid,1)
  for(const j of [-1,1]){
   const style=[[0,4],[1,5],[3,7],[2,6]][id][j===1?1:0]
   villa(d,loc(15.87*j,.13,-.88),h,mid.r,13.48,6.91,j===side?2:3,1,style)
   grove(d,loc(8.14*j,.12,-.5),mid.r,.95,id===1||id===2)
   mid.flowers(j*8.32,.51,4.08,1.86,2)
  }
 }
 const central=new Lot(q,a(0,.19,0),0,id,seed)
 central.box(0,2,0,28,4.1,14.1,central.theme.wall,10)
 // Roof landmarks let the player distinguish all four corners from the
 // parallel streets without occupying any receiving or launch corridor.
 if(id===0){
  pagoda(d,a(-1.63,3.5,0),.13,central.r,.92)
 }else if(id===1){
  for(const i of [-1,0,1]){
   const h=9.43-.57*i
   central.drum(i*8.19,4,0,3.65,3.65,h,0x889890,16)
   for(const y of [4.11,h+3.57])central.drum(i*8.19,y,0,3.77,3.77,.31,0x345968,16)
   central.drum(i*8.19,h+3.88,0,3.62,.16,1.17,central.theme.accent,16)
  }
 }else if(id===2){
  for(let j=-1;j<=1;j++){
   const x=j*8.24
   central.box(x,9.43,0,.31,14.86,.31,0x205669)
   d.tri(a(x+.1,16.29,0),a(x+.1,6.01,0),a(x+7.6,6,0),0xffedd2)
   d.tri(a(x-.1,15.43,0),a(x-.1,6.31,0),a(x-3.43,6.31,0),central.theme.accent)
  }
 }else{
  const dark=central.theme.dark
  central.box(0,7.59,0,19.54,7.29,10,dark)
  for(let j=-3;j<=3;j++){
   const h=5.68-Math.abs(j)
   central.box(j*2.55,11.19+.5*h,0,2.5,h,4.52,central.theme.accent)
   central.box(j*2.55,11.27+h,0,2.56,.24,4.91,central.theme.sun)
  }
 }
}

export function fareShore(t:Streets,root:Group,material:Material){
 const q=new Quarter(),d=q.walls,r=generator(14987)
 for(const block of t.solids.filter(s=>s.id.startsWith('block/'))){
  const {x,z}=block.p
  const id=x<82?(z< -71?1:0):(z< -71?2:3)
  serviceBlock(q,id,x,z)
 }
 for(const {id,x,z,h} of destinationLots){
  // All four lots are behind the seawalls. Piers rise from the channel.
  const lot=new Lot(q,v(x,height(z),z),h,id,1289+id*137)
  lot.box(0,-height(z)*.5,0,29.61,height(z),15.5,0xaf9c85,10)
  landmark(lot)
  for(const k of [-1,1]){
   lot.drum(k*13.51,0,7.13,.44,.38,1.59,lot.theme.dark)
   lot.drum(k*13.51,1.48,7.13,.49,.49,.22,lot.theme.sun)
  }
 }
 // Keep the district edges and corridors readable at speed.
 for(let j=-16;j<=180;j+=12){
  if(destinationLots.every(l=>l.z<0||Math.abs(l.x-j)>21.34))villa(d,v(j,12,31),0,r,11.01,8.14,j%3?3:2,1)
  if(j%36===8&&Math.abs(j-145)>18&&Math.abs(j)>18){
   d.block(basis(v(j,0,-170),0),0,1.8,0,7.4,4.4,7.4,0xa79586,10)
   grove(d,v(j,4,-170),r,.91)
  }
 }
 for(let j=0;j<5;j++){
  const p=v(-32,height(-j*35),-j*35)
  villa(d,p,half,r,13,10.58,2.35,2,j<2?4:1)
  grove(d,point(p,0,4.3,9),r,1.24)
 }
 pagoda(d,v(-50,10,-53),1.12,r,1.38)
 for(let i=0;i<12;i++){
  const p=v(199,11-i*.73,15-i*14)
  if(i%4===3)grove(d,p,r,1.45)
  else villa(d,p,-half,r,11,10,2+Math.floor(r()*2),1,i<6?2:3)
 }
 q.add(root,material)
}
