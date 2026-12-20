import {lerp, rect, scale, type Part, type P, type UV} from '../forge'
import {strake} from '../spec'

/** The two mounting sockets exist on both liveries. The pod is visual
 * equipment only and the simulation retains the sedan's mass profile. */
export function sign(m:Part){
 const z=strake.taxiStation
 const pad=(contour:UV[],h:number)=>contour.map(([x,w]):P=>[x,h,w])
 for(const s of [-1,1]){
  const foot=rect(s*strake.taxiMountX,z,.124,.159,.039)
  m.solid('graphite',pad(foot,1.444),pad(scale(foot,.78),1.467))
  m.solid('black',pad(scale(foot,.7),1.466),pad(foot,1.488))
 }

 // Sections ascend from the rubber lower seal and roll around the crown.
 // Values are height, fore-aft depth, outer width, cream insert width.
 const section=[
  [1.476,.073,.416,.28],[1.483,.093,.44,.282],
  [1.496,.108,.447,.281],[1.503,.112,.446,.279],
  [1.526,.116,.436,.269],[1.573,.11,.409,.253],
  [1.607,.099,.378,.237],[1.628,.088,.337,.229],
  [1.639,.073,.29,.225],[1.644,.053,.237,.223]
 ]
 const sectionAt=(q:number)=>{
  const i=Math.min(Math.floor(q),section.length-2)
  return section[i].map((a,j)=>lerp(a,section[i+1][j],q-i))
 }
 const surface=(k:number,x:number,q:number,d=0):P=>{
  const [y,depth]=sectionAt(q)
  return [k*x,y-.006*(x/.44)**2,z+k*(depth-.027*(x/.44)**2+d)]
 }
 for(const k of [-1,1]){
  for(const [a,b] of [[0,3],[3,9]]){
   m.grid(a===0?'graphite':'cablight',12,b-a,(u,v)=>{
    const q=lerp(a,b,v)
    return surface(k,(2*u-1)*sectionAt(q)[3],q)
   })
   for(const s of [-1,1]){
    m.grid(a===0?'graphite':'lens',6,b-a,(u,v)=>{
     const q=lerp(a,b,v)
     const [,,width,insert]=sectionAt(q)
     const p=surface(k,s*lerp(insert,width,u),q)
     p[2]-=k*.023*u**5
     return p
    })
    if(k===1)m.grid('graphite',4,b-a,(u,v)=>{
     const q=lerp(a,b,v),width=sectionAt(q)[2]
     const p=surface(k,s*width,q)
     p[0]+=k*s*.01*Math.sin(Math.PI*u)
     p[2]=lerp(p[2]-k*.023,2*z-p[2]+k*.023,u)
     return p
    })
   }
  }
  for(const s of [-1,1]){
   // Three fluted amber sections per dark end.
   for(let j=0;j<3;j++)m.grid('amber',2,2,(u,v)=>{
    const x=s*(.297+.035*j+.032*u-.019*v)
    return surface(k,x,3.76+.84*v,.004)
   })
  }
  const glyph=(points:UV[])=>m.face('black',points.map(([x,y]):P=>{
   const q=4.18+1.99*y
   return surface(k,.098*(x-1.75)+.019*y,q,.006)
  }))
  // Raked stencil lettering, independently readable from either face.
  glyph([[0,.76],[.96,.76],[.96,1],[0,1]])
  glyph([[.34,0],[.62,0],[.62,.81],[.34,.81]])
  glyph([[.84,0],[1.12,0],[1.53,1],[1.27,1]])
  glyph([[1.58,0],[1.87,0],[1.57,1],[1.34,1]])
  glyph([[1.12,.19],[1.64,.19],[1.64,.38],[1.12,.38]])
  glyph([[1.98,1],[2.31,1],[3,0],[2.66,0]])
  glyph([[1.89,0],[2.22,0],[3.04,1],[2.71,1]])
  glyph([[3.13,0],[3.41,0],[3.41,1],[3.13,1]])
 }
 for(const q of [0,9]){
  const width=sectionAt(q)[2]
  m.grid(q===0?'graphite':'cream',14,1,(u,v)=>{
   const x=width*(2*u-1)
   const p=surface(1,x,q)
   p[2]=lerp(2*z-p[2],p[2],v)
   return p
  })
 }
 const cap=rect(0,z,.183,.16,.044)
 m.solid('black',pad(cap,1.64),pad(scale(cap,.94),1.653))
 m.solid('amber',pad(scale(cap,.91),1.653),pad(scale(cap,.745),1.684))
 m.solid('amber',pad(scale(cap,.745),1.684),pad(scale(cap,.642),1.692))
 for(const k of [-1,1]){
  // Warm core between the two ribs of the beacon cap.
  const start=m.finish.length
  m.grid('amber',6,3,(u,v)=>[(u-.5)*.079,1.655+.028*v,z+k*(.0729-.012*v+.001*Math.sin(u*Math.PI))])
  for(let i=start;i<m.finish.length;i+=3){
   const x=m.positions[i],y=m.positions[i+1]+m.pivot[1]
   const glow=Math.max(0,1-(x/.04)**2-((y-1.669)/.015)**2)
   m.colors[i+1]+=.28*glow
   m.colors[i+2]+=.054*glow
   m.finish[i+2]=2+1.93*glow
  }
 }
 for(const x of [-1,1]){
  const rib=rect(.042*x,z,.004,.152,.002)
  m.solid('tangerine',pad(rib,1.653),pad(scale(rib,.7),1.693))
 }
}
