import {lerp,rect,samples,smooth,tau,type Part,type Finish,type P,type UV} from './forge'
import {crown,skin,skinZ} from './body'
import type {Build} from '../../garage/build'

// All coordinates are authored on the standing, undeformed body. Add parts
// to the owner's indexed buffer *before* the per-section crush binding.
type F=Finish
const sides=[-1,1]
const lid=(x:number,z:number,h:number):P=>[x,crown(x,z)+h,skinZ(x,z)]
function fastener(part:Part,p:P,s:number,r=.012){
 const cap=(d:number,size:number)=>samples(6,t=>[p[0]+s*d,p[1]+size*Math.sin(tau*t),p[2]+size*Math.cos(tau*t)] as P).slice(0,6)
 part.loft('graphite',cap(-.005,r*1.4),cap(.003,r*1.4))
 part.solid('steel',cap(.003,r),cap(.008,r*.81))
 part.face('black',cap(.0085,r*.42))
}

function intakes(hood:Part,style:number){
 if(!style)return
 const split=style>=3
 for(const s of split?sides:[1]){
  const width=split?.274:style===1?.596:.726
  const center=split?.324*s:0
  const scoop=(start:number,end:number,rise:number,flare:number)=>{
   const along=Math.sign(end-start)
   // Level the mouth across the stamped deck ridges. The gasket bridges
   // the clearance to the curved skin, narrowing to zero behind the lip.
   const base=Math.max(...samples(12,u=>crown(center+(u-.5)*width,start)))+.007
   const onThroat=(x:number,z:number,h:number,v=0):P=>[
    x,lerp(base,crown(x,z),smooth(.05,.79,v))+h,skinZ(x,z)]
   // A rolled oval throat on a teardrop pressing. Height falls back into
   // the deck, with the last ring sunk into the crown instead of capped.
   const contour=(v:number,shrink=0,lip=0)=>{
    const f=Math.min(1,v)
    const w=width*(1+flare*f-.26*f*f+.059*Math.sin(Math.PI*f))-shrink
    const h=rise*(1-smooth(.08,1,v))+.01-shrink*.55
    const z=lerp(start,end,v)
    const centerY=rise*.53*(1-smooth(.08,1,v))-.023*f**8
    return samples(40,u=>{
     const a=tau*u
     const curve=(n:number)=>Math.sign(n)*Math.abs(n)**.52
     const t=curve(Math.sin(a))
     const corner=curve(Math.cos(a))
     const x=center+w*.5*corner*(.947-.053*t)
     const y=centerY+h*.5*t-.013*corner**2
     return onThroat(x,z+along*(.029*corner**2+lip-.021*t),y,v)
    }).slice(0,-1)
   }
   const mouth=contour(0)
   const rim=contour(0,.009,-.009)
   const bevel=contour(0,.023,-.011)
   const edge=contour(0,.035,-.002)
   const back=contour(0,.044,.067)
   hood.loft('petrol',mouth,rim)
   hood.loft('tangerine',rim,bevel)
   hood.loft('aluminum',bevel,edge)
   hood.loft('graphite',edge,back)
   hood.face('black',back)
   const shape=samples(19,u=>contour(u))
   for(const k of sides){
    const basePoint=(u:number,v:number):P=>{
     const side=shape[Math.round(u*19)][k>0?0:20]
     const x=side[0]+.013*k*v
     return [x,lerp(side[1],crown(x,side[2])-.006,v),side[2]]
    }
    hood.grid('petrol',19,3,basePoint)
   }
   hood.grid('graphite',20,2,(u,v)=>{
    const [x,y,z]=shape[0][Math.round(20+20*u)%40]
    return [x,lerp(y,crown(x,z)-.006,v),z]
   })
   hood.grid(style===1?'graphite':'cream',40,19,(u,v)=>shape[Math.round(v*19)][Math.round(u*40)%40])
   for(const k of sides){
    const rib=samples(18,u=>{
     const row=shape[Math.round(16*u)]
     const [x,y,z]=row[k>0?6:14]
     return [x,y+.001,z] as P
    }).filter((p,i,a)=>!i||a[i-1][2]!==p[2])
    hood.tube('petrol',rib,.0048,6)
   }
   // Recessed perforated grille. Shorten outer rows under the curved lip.
   const half=split?4:9
   for(let j=-half;j<=half;j++){
    const t=j/half
    const x=center+t*(width-.076)*.44,z=start+along*(.038+.023*t*t)
    const level=rise*.53-.009*t*t
    hood.box('trim',onThroat(x,z,level),[.004,rise*(.70-.25*t**4),.008])
   }
   for(const t of [-.18,0,.18]){
    hood.tube('trim',samples(16,u=>{
     const k=2*u-1
     return onThroat(center+.431*k*(width-.077),start+along*(.033+.023*k*k),rise*(.53+t)-.009*k*k)
    }),.0025)
   }
  }
  if(style===4){
   const patch=(u:number,v:number,d:number)=>lid(center+(u-.5)*width,-1.919+.723*v,d)
   hood.grid('graphite',10,18,(u,v)=>patch(u,v,.007))
   for(let j=0;j<7;j++){
    const fin=(u:number,v:number,d:number)=>patch(.038+.924*u,(j+.25+v*.75)/7,d+.008+.035*v*(1-(2*u-1)**6))
    hood.grid('trim',14,2,(u,v)=>fin(u,v,0))
    hood.grid(j===0?'tangerine':'steel',14,1,(u,v)=>fin(u,1,-.005*v))
   }
  }else if(style===2)scoop(-1.105,-2.017,.101,-.43)
  else if(style===1)scoop(-1.79,-1.219,.155,-.18)
  else scoop(-1.92,-1.131,.116,.08)
 }
 for(const s of sides){
  const p=(r:number,h:number)=>samples(14,u=>lid(s*.536+r*Math.cos(tau*u),-1.947+r*Math.sin(tau*u),h)).slice(0,14)
  hood.solid('graphite',p(.034,.002),p(.031,.008))
  hood.solid('steel',p(.021,.008),p(.02,.012))
  hood.tube('tangerine',samples(10,u=>lid(s*.536+.013*Math.cos(tau*u),-1.947+.023*Math.sin(tau*u),.016)),.003)
 }
}

function wing(trunk:Part,style:number){
 if(!style)return
 if(style===1){
  const profile:UV[]=[[1.902,-.008],[1.966,.009],[2.093,.074],[2.207,.128],[2.233,.131],[2.238,.116],[2.198,.096],[2.156,-.005]]
  for(let i=0;i<profile.length-1;i++)trunk.grid(i===4?'tangerine':i>4?'graphite':'cream',36,3,(u,v)=>{
   const x=u*2-1
   const [z,h]=profile[i], [z2,h2]=profile[i+1]
   return lid(.665*x,lerp(z,z2,v)-.105*x**6,lerp(h,h2,v)*(1-.58*x**8))
  })
  for(const s of sides)trunk.face('petrol',profile.map(([z,h])=>lid(s*.665,z-.105,h*.42)))
  return
 }
 const height=[0,0,1.186,1.442,1.332,1.283][style]
 const span=[0,0,.803,.978,.941,.829][style]
 const center=style===2?2.008:2.124
 const chord=style===3?.24:.215
 const foil=(top:number,depth:number,pos:number,coat:F)=>{
  // Closed section with curved leading edge, upturned trailing edge and
  // a gentle forward sweep as each wingtip approaches the quarter.
  const profile:UV[]=[[-.52,0],[-.47,.012],[-.22,.019],[.15,.033],[.485,.061],[.52,.061],[.5,.05],[.17,.009],[-.26,-.019],[-.45,-.013],[-.52,0]]
  const point=(x:number,[z,h]:UV):P=>[span*x,top+h*depth/chord+.045*x**4,pos+depth*z-.097*x**4]
  for(let i=0;i<profile.length-1;i++){
   trunk.grid(i===4?'tangerine':i>5?'graphite':coat,32,1,(u,v)=>point(2*u-1,profile[i+v]))
  }
  for(const s of sides)trunk.face('trim',profile.slice(0,-1).map(q=>point(s,q)))
 }
 foil(height,chord,center,style===3?'graphite':'petrol')
 if(style===4)foil(height+.105,.125,center+.112,'tangerine')
 for(const s of sides){
  const x=s*(style===2?.552:style===5?.548:.36)
  const plate=(outline:UV[],offset:number,thickness:number,color:F)=>{
   const half=(d:number):P[]=>outline.map(([z,y])=>[offset+s*d,y,z])
   trunk.solid(color,half(-thickness/2),half(thickness/2))
  }
  const foot=lid(x,1.99,.004)
  trunk.box('graphite',foot,[.093,.024,.246])
  const y=foot[1]
  if(style===3){
   plate([[1.913,y],[2.016,y],[1.987,height+.022],[2.12,height+.046],[2.135,height+.017],[2.146,height+.022],[2.153,height+.084],[1.918,height+.08],[1.884,height+.047]],x,.028,'trim')
   trunk.tube('tangerine',[[x+s*.016,y,1.933],[x+s*.016,height+.047,1.904],[x+s*.016,height+.062,2.13]],.005)
  }else{
   const body:UV[]=[[1.884,y-.006],[2.086,y-.006],[center+.084,height+.026],[center-.041,height+.006],[1.935,y+.048]]
   const edge:UV[]=[[1.896,y+.005],[2.079,y+.005],[center+.077,height+.025],[center-.035,height+.003],[1.943,y+.044]]
   const cheek=(d:number,loop:UV[]):P[]=>loop.map(([z,h])=>[x+s*d,h,z])
   const color=style===2?'cream':'graphite'
   plate(body,x,.052,color)
   for(const k of sides){
    trunk.loft(color,cheek(.026*k,body),cheek(.035*k,edge))
    trunk.face(color,cheek(.035*k,edge))
   }
   if(style===2){
    const web:UV[]=[[1.943,y+.019],[2.061,y+.019],[2.071,height-.009],[1.983,height-.009]]
    plate(web,x,.073,'graphite')
    trunk.box('graphite',[x,height+.002,center-.028],[.094,.027,.123])
    for(const k of sides){
     trunk.tube('tangerine',[[x+k*.037,y+.035,1.966],[x+k*.037,height-.02,2.005]],.007)
     for(const z of [1.995,2.043])fastener(trunk,[x+k*.037,y+.044,z],k,.009)
    }
   }
   if(style===5)plate([[1.722,y],[1.859,y],[2.074,height+.141],[2.119,height+.199],[1.983,height+.166]],x,.036,'petrol')
  }
  if(style===3||style===4){
   const top=height+(style===4?.217:.151)
   plate([[1.836,height],[1.883,top-.038],[2.232,top],[2.209,height-.063],[1.895,height-.031]],span*s,.018,'graphite')
   plate([[1.868,top-.043],[1.889,top-.032],[2.229,top],[2.226,top-.024]],span*s,.021,'tangerine')
   for(const z of [1.979,2.093])fastener(trunk,[s*(span+.011),height+.069,z],s,.008)
  }
 }
}

function flare(part:Part,s:number,a:number,style:number){
 if(!style)return
 const width=[0,.048,.087,.073][style]
 const path=(u:number,band:number,extra=0):P=>{
  const t=u*1.38-.19,angle=Math.PI*Math.min(1,Math.max(0,t))
  const r=.421+band*.098
  const p=skin(s,a+r*Math.cos(angle),.429+r*Math.sin(angle)-1.32*Math.max(0,-t,t-1))
  const lip=.958-.076*(1-Math.min(1,Math.max(0,(p[1]-.17)/.56)))
  const outer=Math.max(lip,Math.abs(p[0]))
  const x=lerp(outer+width,Math.abs(p[0]),band**1.6)
  return [s*(x+.005+extra),p[1],p[2]]
 }
 const coat=style===3?'trim':'petrol'
 part.grid(coat,60,9,(u,v)=>path(u,v))
 part.grid('graphite',60,2,(u,v)=>path(u,0,-v*(width+.025)))
 part.grid(style===3?'tangerine':'trim',60,2,(u,v)=>path(u,.045+.068*v,.002))
 for(const i of [0,1])part.grid('trim',8,1,(u,v)=>path(i,u,-v*(width+.025)*(1-u)))
 if(style!==1)for(let i=0;i<=10;i++)fastener(part,path(.035+.093*i,.38),s)
 if(style===3){
  const mud=(u:number,v:number):P=>[s*(.687+.28*u),.305-.214*v,a+.463+.082*v]
  part.grid('rubber',4,6,mud)
  part.grid('tangerine',4,1,(u,v)=>{const p=mud(u,.79+.083*v);p[2]+=.002;return p})
 }
}

function bumper(part:Part,front:boolean,style:number){
 if(!style)return
 const s=front?-1:1,attack=style===3
 const xMax=attack?.998:.948
 const skirt=(u:number,v:number,h:number):P=>{
  const x=2*u-1
  const length=2.289+(attack?.122:.05)-.153*x*x-.171*x**10
  return [x*xMax,.143+h+.026*x**6,s*(length-.23*v)]
 }
 if(style===2){
  const guard=(y:number,k:number)=>samples(22,u=>{const x=u*2-1;return [.907*x,y+.102*x**6,s*(2.338-.142*x*x-.16*x**8+k)] as P})
  part.tube('trim',guard(.28,0),.042,10)
  part.tube('steel',guard(.291,.028),.018,7)
  for(const k of sides){
   part.tube('graphite',[[.375*k,.208,2.12*s],[.375*k,.28,2.33*s],[.36*k,.561,2.33*s],[.342*k,.58,2.19*s]],.033,8)
   if(front)for(const offset of [.093,.276]){
    const lens=(r:number,z:number)=>samples(20,t=>[k*offset+r*Math.cos(t*tau),.436+r*Math.sin(t*tau),z] as P).slice(0,20)
    part.loft('trim',lens(.082,-2.243),lens(.089,-2.379))
    part.loft('aluminum',lens(.089,-2.379),lens(.075,-2.393))
    part.face('amber',lens(.075,-2.391))
    for(const j of [-1,0,1])part.box('graphite',[k*offset+j*.04,.436,-2.397],[.007,.148,.01])
   }
  }
  part.tube('graphite',samples(12,u=>[.716*(u-.5),.551+.037*Math.sin(Math.PI*u),2.329*s]),.026,7)
  return
 }
 for(const f of [0,1]){
  part.grid('graphite',46,3,(u,v)=>skirt(u,v,-.036*f))
  part.grid('trim',44,1,(u,v)=>skirt(u,f,-.036*v))
  part.grid('trim',4,1,(u,v)=>skirt(f,u,-.036*v))
 }
 part.tube('tangerine',samples(44,u=>skirt(u,0,-.006)),.009)
 if(front){
  for(const k of sides){
   part.tube('steel',[[.378*k,.316,-2.226],[.394*k,.141,-(attack?2.365:2.295)]],.009,6)
   if(attack)for(const j of [0,1]){
    const fin=(u:number,v:number):P=>[k*(.603+.341*u+.039*v),.309+.11*j+.104*u*u-.015*v,-2.104+.179*u+.032*j-.166*v]
    const point=(u:number,v:number,h:number):P=>{
     const p=fin(u,v)
     p[1]+=.032*u**8+h
     return p
    }
    for(const k of [0,1]){
     part.grid('graphite',14,3,(u,v)=>point(u,v,-.021*k))
     part.grid('trim',14,1,(u,v)=>point(u,k,-.021*v))
     part.grid('trim',3,1,(u,v)=>point(k,u,-.021*v))
    }
    part.grid('petrol',4,2,(u,v)=>point(1,u,.027*v))
    part.tube('tangerine',samples(12,t=>point(t,1,0)),.005)
   }
  }
 }else{
  for(const j of [-3,-2,-1,1,2,3]){
   const x=j*.116
   const f=(d:number):P[]=>[[x+d,.153,2.084],[x+d,.22,2.287],[x+d,.202,attack?2.421:2.344],[x+d,.083,2.347],[x+d,.095,2.084]]
   part.solid('graphite',f(-.009),f(.009))
  }
 }
}

function marks(find:(name:string)=>Part,s:number,style:number){
 if(style<2)return
 const hood=find('hood'),trunk=find('trunk_lid')
 if(style===2){
  for(const part of [hood,trunk])for(const i of [0,1]){
   part.grid(i?'petrol':'tangerine',5,36,(u,v)=>{
    const x=s*(i?.216+.017*u:.024+.171*u)
    return lid(x,part===hood?lerp(-2.25,-.985,v):lerp(1.5,2.25,v),.0045)
   })
  }
 }
 const tag=s<0?'left':'right'
 for(const [panel,from,to] of [['front',-.754,.171],['rear',.18,.804]] as const){
  const p=find('door_'+panel+'_'+tag)
  const ribbon=(f:F,a:number,b:number,z0:number,z1:number,y:(z:number)=>number)=>{
   const start=Math.max(from,z0),end=Math.min(to,z1)
   if(end<=start)return
   p.grid(f,23,6,(u,v)=>{
    const z=lerp(start,end,u)
    return skin(s,z,y(z)+lerp(a,b,v),.005)
   })
  }
  if(style===2){
   ribbon('cream',0,.104,-1,1,()=>.318)
   ribbon('tangerine',0,.017,-1,1,()=>.282)
  }else if(style===3){
   for(let i=0;i<5;i++){
    const x=-.695+.284*i
    if(x>to||x+.42<from)continue
    p.grid(i%2?'cream':'tangerine',8,26,(u,v)=>{
     const a=x+.174*u
     const t=lerp(Math.max(0,(from-a)/.246),Math.min(1,(to-a)/.246),v)
     return skin(s,Math.min(to,Math.max(from,a+.246*t)),.275+.548*Math.max(0,Math.min(1,t)),.006)
    })
   }
  }else{
   ribbon('tangerine',0,.129,-1,1,z=>.317+.343*((z+.754)/1.558)**2)
   ribbon('cream',0,.031,-1,1,z=>.484+.332*((z+.754)/1.558)**2)
   ribbon('cream',0,.023,-1,1,z=>.264+.325*((z+.754)/1.558)**2)
  }
 }
}
// The larger casing also sweeps a wider arc when steered. Raise the
// wheelhouse ceiling and roll the edge of the pressed fender with it,
// tapering the relief out before it reaches the shoulder and door seam.
function relieve(part:Part){
 for(let j=0;j<part.positions.length;j+=3){
  const y=part.positions[j+1]+part.pivot[1]
  const z=part.positions[j+2]+part.pivot[2]
  const h=y-.429
  if(h<=0)continue
  const radius=Math.hypot(Math.abs(z)-1.35,h)
  part.positions[j+1]+=.027*smooth(0,.355,h)*(1-smooth(.47,.524,radius))
 }
}
export function kit(parts:Part[],build:Build){
 const find=(name:string)=>parts.find(p=>p.id===name)!
 intakes(find('hood'),build.hood)
 wing(find('trunk_lid'),build.spoiler)
 for(const s of sides){
  const front=s===-1
  bumper(find(front?'bumper_front':'bumper_rear'),front,build.bumper)
  for(const axle of sides){
   const panel=find('fender_'+(axle<0?'front_':'rear_')+(s<0?'left':'right'))
   flare(panel,s,axle*1.35,build.arches)
   if(build.tune.tires===1)relieve(panel)
  }
  if(build.bumper&&build.bumper!==2){
   const p=find('chassis_core')
   const ledge=(u:number,v:number,h:number):P=>[s*(.78+.162*v),.154+.089*(u**8)*v+h,lerp(-.888,.888,u)]
   p.grid('trim',25,4,(u,v)=>ledge(u,.327,.046*v))
   p.grid('trim',25,3,(u,v)=>ledge(u,v,0))
   p.grid('graphite',25,2,(u,v)=>ledge(u,1,-.026*v))
   p.tube('tangerine',samples(25,u=>ledge(u,1,0)),.009)
  }
  marks(find,s,build.livery)
 }
}
