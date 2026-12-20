import type {Streets} from '../../world/streets'
import {height,location,v} from '../../world/streets'
import {verge} from '../../art/world/terrain'

export const mix=(a:number,b:number,u:number)=>a+(b-a)*u
export const clamp=(x:number)=>x<0?0:x>1?1:x
export const fade=(u:number)=>u*u*(3-2*u)
export const smooth=(a:number,b:number,x:number)=>fade(clamp((x-a)/(b-a)))

function hash(x:number,z:number){
 let a=Math.imul(x,0x727a3bef)+Math.imul(z,0x51e3d0eb)
 a=Math.imul(a^(a>>>16),0x7feb352d)
 a=Math.imul(a^(a>>>15),0x846ca68b)
 return (a^(a>>>16))/2147483648
}
export function noise(x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z)
 const f=fade(x-i),g=fade(z-j)
 return mix(mix(hash(i,j),hash(i+1,j),f),mix(hash(i,j+1),hash(i+1,j+1),f),g)
}

export type Ridge={x:number;z:number;width:number;depth:number;height:number;salt:number;far:boolean}
export const ridge=(x:number,z:number,width:number,height:number,depth:number,salt:number,far=false):Ridge=>({x,z,width,height,depth,salt,far})
// The eastern shipping channel, harbor approach and low saddle just east
// of north stay unobstructed. Two independent range layers create parallax.
const upper=[
 [-247,-214,147,228,176],[-162,-523,142,210,136],[155,-694,144,177,105],
 [285,284,154,229,129],[502,-50,100,113,67],[675,47,110,156,112],
 [969,-214,118,175,121],[577,-737,181,143,97],[61,256,112,202,92],
 [917,-578,123,125,124],[376,-536,91,113,87],
 [-125,157,60,61,52],[411,131,57,70,58],[824,-130,48,70,40],
 [187,-583,39,53,33],[318,-445,30,28,31],[-123,-77,51,75,49]
]
const lower=[
 [-205,-234,104,93,76],[236,-445,126,91,95],[411,-130,118,111,136],
 [146,237,92,110,107],[-151,95,96,84,103],[301,49,37,41,42],
 [-58,-315,54,52,49],[156,-366,31,33,23],[-175,-136,29,28,37]
]
function archipelago(fare:boolean){
 const list=(fare?lower:upper).map(([x,z,w,y,d],i)=>ridge(x,z,w,y*(fare?.93:x>450?.61:.88),d,i+1))
 for(let j=0;j<19;j++){
  const a=(j+.11)*Math.PI*2/19
  const x=(fare?82:317)+Math.cos(a)*(fare?666:1001)
  const z=(fare?-71:-253)+Math.sin(a)*(fare?601:785)
  const saddle=smooth(.035,.36,Math.abs(Math.atan2(x,-z)-.51))
  const y=(fare?141:228)*(1+.32*Math.sin(a*7))*(.3+.76*saddle)
  list.push(ridge(x,z,226+48*Math.sin(j*2.56),y,187+34*Math.cos(j*1.74),31+j,true))
 }
 return list
}
const course=archipelago(false),district=archipelago(true)
export const ranges=(fare:boolean)=>fare?district:course

/** Faulted ridges over a lava shelf. Distort the footprint, raise offset
 * folded spines, then carve gullies across each flank as nested scales. */
export function summit(b:Ridge,x:number,z:number){
 let u=(x-b.x)/b.width,w=(z-b.z)/b.depth
 if(u*u+w*w>1.32)return -9
 const seed=b.salt*4.571
 const a=u+seed,d=w-seed
 const cut=noise(6*a,6*d)*.058+noise(16*a,16*d)*.023
 const width=Math.sqrt(u*u+w*w)+cut+.066*noise(a*2.9,d*3.75)
 if(width>1.02)return -9
 const cap=1-smooth(.5,1.01,width)
 const warp=noise(a*2.35,d*3.21)
 u+=warp*.091+cut
 w+=noise(2.74*d,3.14*a)*.15+.175*Math.sin(seed)*u
 const summitX=.17*Math.sin(4.3*seed),summitZ=.232*Math.cos(seed)
 const transverse=Math.abs(w-summitZ+.125*Math.sin(5*u+seed))
 const line=1-.81*Math.abs(u-summitX)-1.36*transverse
 const spur=.92-1.25*Math.abs(u+.42*w+.33)-1.03*Math.abs(w+.21)
 const peak=Math.max(0,Math.max(line,spur*.79))
 let rake=Math.abs(noise(4*a,5*d))
 rake+=.57*Math.abs(noise(9*a+1.64*warp,7*d-warp))
 rake+=.32*Math.abs(noise(18*a,15*d))
 rake+=.146*Math.abs(noise(a*39,d*32))
 const shoulder=.355-.233*width+peak*.83
 const mass=Math.max(.091,shoulder+.196*(.766-rake)+.103*warp)
 const strata=mass+.014*Math.sin(64*mass)
 return b.height*strata*cap-5.5
}

export function islandHeight(x:number,z:number,fare:boolean){
 let high=-9
 for(const b of ranges(fare)){
  if(Math.abs(x-b.x)>1.15*b.width||Math.abs(z-b.z)>1.15*b.depth)continue
  high=Math.max(high,summit(b,x,z))
 }
 return high
}

export function uplandHeight(t:Streets,x:number,z:number){
 const variation=noise(x*.056,z*.068)+.5*noise(x*.122,z*.161)+.22*noise(x*.41,z*.321)
 if(t.mode==='fare'){
  const radial=Math.hypot(Math.max(0,-23-x,x-187), Math.max(0,z-23,-165-z))
  const shelf=height(z)-2.1
  const hills=smooth(4,39,radial)*(smooth(9,62,z)*19+variation*4.3)
  return mix(shelf+hills,-6.8,smooth(36,72,radial))-smooth(164,175,-z)*7.3
 }
 if(x< -166||x>819||z< -686||z>155)return -9
 const spot=location(t,v(x,0,z)),radius=Math.sqrt(spot.residual)
 if(radius>150)return -9
 const edge=verge(spot.l,spot.along/spot.l.length,spot.across<0?-1:1)
 const lift=(spot.across<0?.15:-.052)*(radius-20)
 const boundary=51+edge.y*.74+noise(x*.013,z*.017)*12+variation*5
 const crest=smooth(20,39,radius)
 let y=edge.y-1.02-8.15*(1-smooth(14,23,radius))
 y+=crest*(lift+variation*5.1+Math.max(0,-x)*.35)
 if(z>18)y-=48*smooth(18,78,z)
 y=mix(y,-8,smooth(.33*boundary,boundary,radius))
 return y
}
