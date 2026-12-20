import {lerp, mix, samples, smooth, type P, type UV, type Add, type Part} from '../forge'
import {crown,deck} from '../body'

const ramp=(a:number,b:number,t:number,m0:number,m1:number)=>
 lerp(a,b,t*t*(3-2*t))+t*(1-t)*(m0*(1-t)-m1*t)

// One continuous longitudinal guide. Stations 0,1,2,3 are the cowl,
// front header, rear header and parcel shelf. Distances are in metres.
export const eaveX=(z:number,y:number)=>{
 const t=(y-.985)/.422
 return .75-.09*t-.035*t*t-.027*t**3-.031*(z-.205)**2
}
export function canopy(station:number,x:number):P{
 let rise:number, z:number, taper:number
 if(station<1){
  z=lerp(-.985,-.30,station)
  rise=ramp(crown(0,-.985)+.002,1.404,station,.467,.167)
  taper=station
 }else if(station<=2){
  z=lerp(-.30,.83,station-1)
  const zeta=2*station-3
  rise=1.46-.043*zeta*zeta-.013*zeta**4
  taper=1
 }else{
  const t=3-station
  z=lerp(1.50,.83,t)
  rise=ramp(crown(0,1.50)+.002,1.404,t,.397,.163)
  taper=t
 }
 const bow=lerp(.076,.031,taper)*(station<1?1:station>2?-1:3-2*station)
 const shoulder=.023+.034*taper
 const width=eaveX(z+bow,rise-shoulder)
 return [x*width,rise-.023*x*x-.034*taper*x**12,z+bow*x*x]
}
// The same stations are reused by the eaves. All four top corners then
// remain coincident when the front or rear rail deforms.
function glazing(front:boolean){
 const fore=front?.084:.075
 const aft=front?.928:.91
 const corners=samples(10,u=>lerp(fore,aft,u))
 return {fore,aft,corners,stations:[0,fore*.5,...corners,lerp(aft,1,.5),1]}
}
function windshield(add:Add,frame:Part,trim:Part,front:boolean){
 const end=front?-1:1
 const origin=front?0:3
 const glass=add(front?'glass_windshield':'glass_rear_window',canopy(origin,0),'glass')
 const at=(x:number,v:number,d=0):P=>{
  const p=canopy(origin-end*v,x)
  p[1]+=d*.79;p[2]+=end*d*.60
  return p
 }
 const edge=(v:number)=>front?.913-.025*v:.804+.05*v
 const perimeter=(v:number)=>edge(v)-.03*(1-smooth(.02,.18,v))-.022*smooth(.88,1,v)
 const {fore,aft,corners,stations}=glazing(front)
 const t=(v:number)=>stations[Math.round(v*(stations.length-1))]
 const nx=28
 glass.grid('glass',nx,corners.length-1,(u,v)=>{
  const q=corners[Math.round(v*(corners.length-1))]
  return at((u*2-1)*perimeter(q),q,-.004)
 })
 if(!front){
  // Baked-in copper demister. Use glass vertices at the same longitudinal
  // stations to avoid floating wires after the header caves in.
  for(let i=1;i<corners.length-1;i++){
   const q=corners[i]
   trim.grid('copper',nx,1,(u,v)=>at((u*2-1)*perimeter(q),q+.0028*(v-.5),-.005))
  }
  for(const k of [-1,1])trim.grid('copper',1,10,(u,v)=>at(k*(perimeter(lerp(fore,aft,v))-.01*u),lerp(fore,aft,v),-.005))
  // Raised third stop lens below the rear glass.
  trim.grid('black',12,2,(u,v)=>at((u-.5)*.56,.103+.064*v,-.026))
  trim.grid('signal',12,1,(u,v)=>at((u-.5)*.51,.116+.032*v,-.021))
 }
 for(const [a,b] of [[0,fore],[aft,1]]){
  trim.grid('black',nx,2,(u,v)=>{
   const q=lerp(a,b,v)
   return at((u*2-1)*perimeter(q),q)
  })
  const q=a===0?fore:aft
  frame.grid('black',nx,1,(u,v)=>at((u*2-1)*perimeter(q),q,-v*.009))
 }
 for(const k of [-1,1]){
  const n=stations.length-1
  // Black ceramic border, weatherstrip, rolled painted edge.
  frame.grid('black',1,n,(u,v)=>at(k*perimeter(t(v)),t(v),-.009*u))
  trim.grid('black',2,n,(u,v)=>{
   const q=t(v)
   return at(k*lerp(perimeter(q),edge(q)+.047,u),q)
  })
  trim.grid('graphite',3,n,(u,v)=>{
   const q=t(v)
   return at(k*lerp(edge(q)+.044,edge(q)+.062,u),q,.004*Math.sin(u*Math.PI))
  })
  frame.grid('cream',5,n,(u,v)=>{
   const q=t(v)
   return at(k*lerp(edge(q)+.062,1,u),q,.004*Math.sin(u*Math.PI))
  })
 }
 // A lipped cowl blocks the sight line under the glass and bridges the straight deck.
 frame.grid(front?'black':'petrol',32,3,(u,v)=>{
  const [x,y,z]=at(2*u-1,0)
  const z2=front?-.985:1.5
  return [x,lerp(y,crown(x,z2)-.001,v)-.03*v**9,lerp(z,z2+end*.004,v)]
 })
 if(front)for(const base of [-.02,.73]){
  // Staggered blade and hinge paths match the windshield surface.
  const point=(u:number,h:number,depth:number)=>at(base-u*.82,h+.024*Math.sin(Math.PI*u),depth)
  frame.tube('black',samples(9,u=>point(u,.05,.007)),.0075,5)
  frame.tube('trim',[point(-.01,.025,.008),point(.18,.025,.015),point(.46,.05,.018),point(.59,.048,.014)],.007,6)
  frame.tube('graphite',[point(.4,.05,.017),point(.53,.05,.017)],.011,6)
 }
 return glass
}

type Arc=[UV,UV,UV,UV]
function cubic([a,b,c,d]:Arc,t:number):UV{
 const u=1-t
 const dim=(i:number)=>a[i]*u**3+3*b[i]*t*u*u+3*c[i]*u*t*t+d[i]*t**3
 return [dim(0),dim(1)]
}
// The black reveal wraps around the fixed rear quarter. The outer and inner
// curves share parameter stations with the forward and aft rails.
const aperture:Arc[]=[
 [[-.828,.976],[-.619,1.125],[-.385,1.279],[-.18,1.326]],
 [[-.18,1.326],[-.07,1.351],[.114,1.361],[.235,1.361]],
 [[.235,1.361],[.462,1.361],[.668,1.349],[.785,1.303]],
 [[.785,1.303],[.932,1.266],[1.063,1.2],[1.151,1.128]],
 [[1.151,1.128],[1.18,1.103],[1.173,1.016],[1.117,1.009]],
]
const rim:Arc[]=[
 [[-.859,.98],[-.646,1.136],[-.402,1.3],[-.193,1.35]],
 [[-.193,1.35],[-.045,1.385],[.085,1.388],[.235,1.388]],
 [[.235,1.388],[.465,1.388],[.661,1.371],[.78,1.332]],
 [[.78,1.332],[.932,1.291],[1.067,1.236],[1.171,1.138]],
 [[1.171,1.138],[1.203,1.107],[1.206,1.02],[1.137,1.01]]
]
function sideWindow(s:number,add:Add,frame:Part,trim:Part,door:Part,quarter:Part){
 const side=([z,y]:UV,d=0):P=>[s*(eaveX(z,y)+d),y,z]
 const name=s<0?'left':'right'
 const panes=[
  add('glass_door_front_'+name,side([-.785,.975]),'glass'),
  add('glass_door_rear_'+name,side([.175,.989]),'glass')
 ]
 const aft=glazing(false).stations.map(v=>3-v).reverse()
 const stations=[glazing(true).stations,samples(8,u=>1+.5*u),samples(8,u=>1.5+.5*u),aft.slice(0,10),aft.slice(9)]
 const sill=(z:number):UV=>[z,deck(z)+.005]
 const posts:UV[][]=[]
 for(let i=0;i<5;i++){
  const section=stations[i],n=section.length-1
  const station=(t:number)=>section[Math.round(t*n)]
  const rail=(t:number)=>canopy(station(t),1)
  const weather=(t:number)=>cubic(rim[i],t)
  const reveal=(t:number)=>cubic(aperture[i],t)
  const eave=(u:number):P=>{
   const [x,y,z]=rail(u)
   return [s*x,y,z]
  }
  const roll=(u:number,v:number)=>{
   const p=mix(eave(u),side(weather(u)),v)
   const depth=.005+.01*smooth(1.86,2.67,station(u))
   p[0]+=s*Math.sin(v*Math.PI)*depth
   return p
  }
  if(i===0){
   // The A-post keeps its cream return beside the screen. A dark gloss
   // finisher runs from the mirror sail panel up to the roof header.
   frame.grid('graphite',n-2,5,(u,v)=>roll(u*(n-2)/n,v))
   frame.grid('cream',2,5,(u,v)=>roll(1-(1-u)*2/n,v))
  }else frame.grid('cream',n,5,roll)
  frame.grid('graphite',n,3,(u,v)=>{
   const p=mix(side(weather(u)),side(reveal(u)),v)
   p[0]+=s*.003*Math.sin(v*Math.PI)
   return p
  })
  frame.grid('black',n,1,(u,v)=>side(reveal(u),-.021*v))
  const [a,b]=[[-.828,-.18],[-.18,.175],[.175,.826],[.826,1.076],[1.076,1.117]][i]
  const pane=i>2?quarter:panes[i<2?0:1]
  const panePos=(u:number,v:number):UV=>{
   const [z,y]=reveal(u)
   const bottom=sill(lerp(a,b,u))
   return [lerp(bottom[0],z,v),lerp(bottom[1],y,v)]
  }
  pane.grid('glass',n,5,(u,v)=>side(panePos(u,v),-.013))
  if(i===2){
   for(const u of [0,1])door.tube('graphite',samples(8,v=>side(panePos(u,v),-.012)),.012,6)
   door.tube('black',samples(10,u=>side(reveal(u),-.013)),.012,6)
  }
  if(i>=3){
   // A thicker dark ceramic border on the small fixed quarter follows the
   // glass reveal, then curls around to the sill. Leave the bar in relief.
   const frit:Arc=i===3
    ? [[.854,1.241],[.87,1.278],[1.083,1.139],[1.107,1.113]]
    : [[1.107,1.113],[1.146,1.072],[1.127,1.038],[1.081,1.038]]
   const surface=(outer:UV,inner:UV,v:number)=>side([lerp(outer[0],inner[0],v),lerp(outer[1],inner[1],v)],-.006)
   trim.grid('graphite',n,1,(u,v)=>surface(reveal(u),cubic(frit,u),v))
   if(i===4){
    trim.grid('graphite',5,1,(u,v)=>surface(sill(lerp(1.117,.826,u)),cubic([[1.081,1.038],[1.021,1.038],[.877,1.035],[.849,1.062]],u),v))
    trim.grid('graphite',8,1,(u,v)=>surface(posts[1][Math.round(8*u)],cubic([[.849,1.062],[.842,1.113],[.851,1.226],[.854,1.241]],u),v))
   }
  }
  if(i===2||i===3)posts.push(samples(8,v=>panePos(0,v)))
 }
 for(const [j,post] of posts.entries()){
  // Split B-pillar moulding, then the slimmer rear quarter bar.
  const half=j===0?.052:.023
  const point=(u:number,v:number,d=0)=>{
   const [z,y]=post[Math.round(v*(post.length-1))]
   return side([z+half*u,y+(.011-(j===1?.008*u:0))*v**6],d)
  }
  trim.grid('black',4,8,(u,v)=>point(2*u-1,v,.003*Math.sin(Math.PI*u)))
  for(const k of [-1,1]){
   trim.grid('black',1,8,(u,v)=>point(k,v,-.022*u))
   trim.grid('graphite',2,8,(u,v)=>point(k*(.85+.15*u),v,.002))
  }
  if(j===0)trim.grid('black',1,8,(u,v)=>point(.06*(2*u-1),v,.004))
 }
 for(const [a,b,owner] of [[canopy(0,1)[2],.175,trim],[.175,.826,door],[.826,canopy(3,1)[2],trim]] as const){
 const length=(u:number)=>lerp(a,b,u)
 owner.grid('soft',14,1,(u,v)=>{
  const z=length(u)
  const returnDepth=.042*(1-smooth(-.843,-.747,z)+smooth(1.029,1.15,z))
  return [s*lerp(owner===door?.708:.63,eaveX(z,deck(z))-.009,v),deck(z)-.014+.03*v-returnDepth,z]
 })
 owner.grid('black',16,2,(u,v)=>{
  const z=length(u)
  return [s*lerp(owner===door?.712:.665,eaveX(z,deck(z)),v),deck(z)-.035*(1-v),z]
 })
 owner.grid('black',14,2,(u,v)=>{
  const z=lerp(Math.max(a,-.857),Math.min(b,1.15),u)
  return side([z,deck(z)+lerp(-.008,.02,v)],.002+.004*Math.sin(v*Math.PI))
 })
 owner.grid('graphite',14,1,(u,v)=>{
  const z=lerp(Math.max(a,-.857),Math.min(b,1.15),u)
  return side([z,deck(z)+.02-.012*v],.002-v*.027)
 })
 }
}
export function shell(add:Add,frame:Part,trim:Part,doors:Part[]){
 frame.grid('cream',40,24,(u,v)=>canopy(1+v,2*u-1))
 if(frame.spec?.livery===2){
  for(const s of [-1,1])for(const i of [0,1]){
   frame.grid(i?'petrol':'tangerine',6,24,(u,v)=>{
    const x=s*(i?.216+.017*u:.024+.171*u)
    const p=canopy(1+v,x/canopy(1+v,1)[0])
    p[1]+=.0025
    return p
   })
  }
 }
 const quarter=windshield(add,frame,trim,false)
 windshield(add,frame,trim,true)
 for(const k of [-1,1]){
  frame.tube('soft',samples(14,v=>canopy(1+v,k*lerp(.951,.916,v))),.0019,4)
  sideWindow(k,add,frame,trim,doors[k<0?0:1],quarter)
 }
}
