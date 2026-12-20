import {lerp, rect, rounded, samples, scale, tau, type Finish, type Part, type P, type UV} from '../forge'
import {strake} from '../spec'
import {deck} from '../body'
import {bench} from './door'

/** Swept, two-tone mirror bowl and a recessed, slightly convex silver backing. */
export function mirror(m:Part,s:number){
 const floor=deck(-.626)-.024
 m.tube('black',[[.762*s,floor,-.634],[.79*s,floor+.036,-.622]],.046,9)
 m.tube('graphite',[[.78*s,floor+.016,-.637],[.827*s,1.032,-.616],[.875*s,1.059,-.61]],.04,10)
 // A superellipse gives a rounded rectangle and curved shank. The lower
 // material breaks at the same latitude all the way around the bowl.
 const curve=(t:number)=>Math.sign(t)*Math.pow(Math.abs(t),.59)
 const shape=(a:number,w:number,h:number,z:number):P=>{
  const u=curve(Math.cos(a)),v=curve(Math.sin(a))
  const x=.924+w*u+.007*v
  return [x*s,1.066+h*v+.004*u-.473*(.07-h),z-.24*(x-.92)]
 }
 const sections:P[]=[
  [.026,.021,-.7],[.067,.047,-.698],[.082,.055,-.692],[.095,.064,-.676],
  [.102,.069,-.654],[.105,.071,-.589],[.104,.07,-.559],[.10,.066,-.555]
 ]
 const layer=(j:number,a:number)=>shape(a,...sections[j])
 for(const [f,a,b,n] of [['petrol',-.285,Math.PI+.285,16],['graphite',Math.PI+.285,tau-.285,10]] as const){
  m.grid(f,n,sections.length-1,(u,v)=>layer(Math.round(v*(sections.length-1)),lerp(a,b,u)))
  m.face(f,samples(n,t=>layer(0,lerp(a,b,t))))
 }
 for(const a of [-.285,Math.PI+.285])m.tube('black',sections.map((_,i)=>layer(i,a)),.0017,4)
 const ring=(f:Finish,a:P,b:P)=>m.grid(f,24,1,(u,v)=>shape(u*tau,...(v===0?a:b)))
 ring('black',sections.at(-1)!,[.1,.066,-.551])
 ring('graphite',[.1,.066,-.551],[.093,.061,-.547])
 ring('black',[.093,.061,-.547],[.089,.056,-.555])
 ring('steel',[.089,.056,-.555],[.002,.002,-.55])
 m.face('steel',samples(10,u=>shape(tau*u,.002,.002,-.55)))
}

/** A folded bolster with a shadow seam. Use the same footprint on both
 * sides of the car so the left-hand steering controls stand out. */
export function interior(m:Part){
 for(const k of [-1,1]){
  for(const front of [true,false]){
   const z=front?.13:.937
   const x=k*(front?.34:.388)
   const at=(u:number,y:number,d:number):P=>[x+u,y+(front?0:-.052),z+.16*(y-.74)+d]
   const back=rounded([[-.227,.55],[.227,.55],[.225,.895],[.17,1.07],[.116,1.099],[-.116,1.099],[-.17,1.07],[-.225,.895]],.065,2)
   const head=rounded([[-.144,1.094],[.144,1.094],[.119,1.28],[-.119,1.28]],.046)
   for(const ps of [back,head]){
    const ring=(a:number,d:number)=>scale(ps,a).map(([u,y])=>at(u,y,d))
    const n=ps.length,rings=[ring(.77,.067),ring(.962,.05),ring(1,.018),ring(.99,-.046),ring(.93,-.07),ring(.7,-.081)]
    m.grid('seat',n,5,(u,v)=>rings[Math.round(5*v)][Math.round(u*n)%n])
    m.face('seat',rings[0]);m.face('soft',rings[5])
   }
   if(front)for(const sign of [-1,1]){
    m.grid('belt',3,7,(u,v)=>{
     const y=.76+.327*v
     const d=-.049-.104*Math.sin(Math.PI*v*.91)
     return at(sign*(.12+.042*u+.046*(1-v)),y,d)
    })
    m.tube('belt',samples(8,t=>at(sign*(.117-.017*t),1.106+.147*t,-.072)),.002,4)
   }
  }
 }
 const centerHead=rect(0,1.106,.214,.149,.041)
 const bolster=(a:number,z:number)=>scale(centerHead,a).map(([x,y]):P=>[x,y,z])
 m.solid('seat',bolster(.92,.86),bolster(1,.948))
 m.solid('soft',bolster(1,.948),bolster(.84,.98))
 // Keep the rigid front footwell inside a full-depth lateral intrusion.
 // The formed side pads below bend with the door.
 m.box('graphite',[0,.505,-.424],[1.029,.156,.938])
 bench(m)
 m.box('soft',[0,.946,1.203],[1.352,.124,.616])
 for(const s of [-1,1]){
  // Use a formed door pad rather than a flat cuboid. Its support points
  // follow the same lateral intrusion as the exterior skin.
  m.grid('seat',18,14,(u,v)=>[s*(.703+.016*Math.sin(v*Math.PI)),.32+.622*v,-.891+1.05*u])
  for(const [a,b] of [[-.985,.175],[.826,1.5]]){
  m.grid('soft',14,2,(u,v)=>{
   const z=lerp(a,b,u)
   return [lerp(.627,.746,v)*s,deck(z)-.022-.039*(1-v)**3,z]
  })
  m.grid('graphite',14,1,(u,v)=>{
   const z=lerp(a,b,u)
   return [s*.731,deck(z)-.021+.026*v,z]
  })
  }
 }
 // Dashboard wraps down under the windshield. Raised binnacle on the left.
 m.grid('soft',16,7,(u,v)=>{
  const x=2*u-1
  return [x*.68,.894+.086*Math.sin(Math.PI*(v+.18))-.013*x*x,-.984+.43*v+.056*x*x]
 })
 m.box('graphite',[0,.781,-.706],[1.343,.186,.394])
 m.grid('graphite',14,5,(u,v)=>[-.34+.208*Math.cos(u*Math.PI),.947+.088*Math.sin(u*Math.PI)*v,-.802+.237*v])
 m.tube('black',samples(28,t=>[-.34+.167*Math.sin(tau*t),.951+.166*Math.cos(tau*t),-.444-.058*Math.cos(tau*t)]),.022,7)
 m.tube('graphite',[[-.34,.951,-.447],[-.34,.864,-.698]],.052,8)
 for(const p of [[-.496,.983,-.457],[-.186,.983,-.457],[-.34,.8,-.4]] as P[])m.tube('graphite',[[-.34,.951,-.447],p],.018,6)
 m.box('trim',[0,.631,-.311],[.175,.135,.992])
 m.tube('graphite',[[0,.69,-.39],[0,.792,-.414]],.022,6)
 // Rear-view mirror with a continuous central mounting stalk.
 m.tube('graphite',[[0,1.392,-.249],[0,1.314,-.343],[0,1.301,-.337]],.017,7)
 const mirror=rect(0,1.307,.213,.071,.025)
 const edge=(a:number,d:number)=>scale(mirror,a).map(([x,y]):P=>[x,y,d+x*.12])
 m.solid('graphite',edge(.88,-.365),edge(1,-.338))
 m.loft('black',edge(1,-.338),edge(.86,-.334))
 m.face('steel',edge(.86,-.335))
}

export function cap(m:Part,s:number){
 const cap=rect(s*strake.taxiMountX,strake.taxiStation,.084,.129,.043)
 const path=(size:number,h:number)=>scale(cap,size).map(([x,z]):P=>[x,h-.047*(Math.abs(x)-strake.taxiMountX),z])
 m.loft('black',path(1,1.432),path(1,1.454))
 m.loft('trim',path(1,1.454),path(.88,1.458))
 m.face('graphite',path(.88,1.458))
 for(const x of [-1,1])for(const z of [-1,1]){
  const a=s*strake.taxiMountX+x*.021,b=strake.taxiStation+z*.038
  m.tube('steel',[[a,1.457,b],[a,1.459,b]],.003,4)
 }
}
