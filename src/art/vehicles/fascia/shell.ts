import {crown,shoulderEnd,sideX,skinZ} from '../body'
import {lerp,mix,samples,smooth,type Finish,type P,type Part,type UV} from '../forge'

export type Wrap=(a:number,y:number,d?:number)=>P
export type Row=(a:number)=>UV
export const mirrored=(points:UV[],k:number):UV[]=>points.map(([a,y])=>[a*k,y])
export const loop=(p:Wrap,contour:UV[],d:number)=>contour.map(([a,y])=>p(a,y,d))

/** Front and rear terminate at the quarter-panel seam. a is signed distance
 * across the flat section, with the final .32 rolling around the corner. */
export function envelope(s:number){
 const front=s<0, z=2.25*s
 const top=(a:number):P=>a<=.68?[a,crown(a,z),skinZ(a,z)]:shoulderEnd((a-.68)/.32,s)
 const height=(a:number)=>top(Math.abs(a))[1]
 const edge=(a:number)=>height(a)-.024+.017*smooth(.58,.883,Math.abs(a))
 const point:Wrap=(u,y,d=0)=>{
  const a=Math.abs(u),[x,h,depth]=top(a)
  const t=smooth(.68,1,a)
  const dx=(sideX(y,s*1.994)-sideX(h,s*1.994))*t
  // Offset along the rolling skin's normal. Tangent and seam lock at the side.
  const angle=(Math.PI/2)*smooth(.61,1,a)
  const fold=d*(1-smooth(.747,1,a))
  return [Math.sign(u)*(x+dx+fold*Math.sin(angle)),y,depth+s*fold*Math.cos(angle)]
 }
 // A soft stamped shoulder rising under the light aperture.
 const ledge=(a:number)=>front?
  .517+.076*smooth(.38,.568,a)+.062*smooth(.507,.963,a):
  .547+.098*smooth(.448,.597,a)+.04*smooth(.54,.89,a)
 const panel:Wrap=(a,y,d=0)=>{
  const f=(edge(a)-y)/(edge(a)-ledge(Math.abs(a)))
  return point(a,y,d+lerp(.011,-.013,f)+.0035*Math.sin(2*Math.PI*f))
 }
 // Hood and trunk edge round-over. Match the actual deck's subdivisions,
 // including the wrap onto the quarter panel.
 const deck=[...samples(14,t=>.68*t),...samples(16,t=>.68+.32*t).slice(1)]
 const columns=[...deck.slice(1).reverse().map(a=>-a),...deck]
 const brow=(part:Part)=>{
  const n=columns.length-1
  part.grid('petrol',n,3,(u,v)=>{
   const a=columns[Math.round(u*n)],y=lerp(height(a),edge(a),v)
   return point(a,y,.011*(1-(1-v)**2))
  })
  part.tube('black',columns.filter(a=>Math.abs(a)<=.68).map(a=>point(a,height(a)-.002,.001)),.003,4)
 }
 // Where an aperture adds stations, interpolate the exact adjacent edge rather
 // than leaving tiny cracks between the analytic curve and the coarser strip.
 const skinPoint:Wrap=(a,y)=>{
  const high=y===edge(a),low=y===ledge(Math.abs(a))
  if(!high&&!low)return panel(a,y)
  const stations=high?columns:across
  const j=stations.findIndex(t=>t>=a)
  const at=(x:number)=>panel(x,high?edge(x):ledge(Math.abs(x)))
  if(j<=0||stations[j]===a)return at(a)
  const l=stations[j-1],r=stations[j]
  return mix(at(l),at(r),(a-l)/(r-l))
 }
 return {point,ledge,panel,height,edge,brow,skinPoint,columns}
}
const stations=[0,.093,.185,.277,.297,.329,.346,.405,.45,.477,.507,.545,.579,.632,.68,.715,.753,.796,.833,.867,.902,.939,.972,1]
export const across=[...stations.slice(1).reverse().map(a=>-a),...stations]
/** Each list of rows has continuous normals. Start a new strip at a sharp crease. */
export function strip(part:Part,p:Wrap,f:Finish,...rows:Row[]){
 const n=across.length-1,m=rows.length-1
 part.grid(f,n,m,(u,v)=>{
  const a=across[Math.round(u*n)]
  const [y,d]=rows[Math.round(v*m)](Math.abs(a))
  return p(a,y,d)
 })
}
/** Matched dark coating on the recessed intake and grille. */
export function darkMetal(part:Part,start:number){
 for(let j=start;j<part.finish.length;j+=3){
  part.finish[j]=.62
  part.finish[j+1]=.92
 }
}

/** Cut convex windows in a ruled surface. Scan at every corner and wrap
 * station, sharing vertices along neighboring strips for clean corner normals. */
export function skin(part:Part,p:Wrap,finish:Finish,low:(x:number)=>number,high:(x:number)=>number,
  holes:UV[][],columns=across,ribbon?:(a:number)=>UV){
 const list=[...new Set([...columns,...holes.flat().map(([x])=>x)])].sort((a,b)=>a-b)
 const vertices=new Map<string,number>()
 function vertex(x:number,y:number,f:Finish){
  const key=f+Math.round(x*1e7)+','+Math.round(y*1e7)
  let i=vertices.get(key)
  if(i===undefined){
   i=part.positions.length/3
   vertices.set(key,i)
   part.vertex(p(x,y),f)
  }
  return i
 }
 for(let i=1;i<list.length;i++){
  const a=list[i-1],b=list[i],m=(a+b)/2
  if(b-a<1e-7) continue
  const cuts:UV[]=[[low(a),low(b)],[high(a),high(b)]]
  for(const contour of holes){
   for(let j=0;j<contour.length;j++){
    const [x0,y0]=contour[j],[x1,y1]=contour[(j+1)%contour.length]
    if(m<=Math.min(x0,x1)||m>=Math.max(x0,x1)) continue
    const y=(x:number)=>lerp(y0,y1,(x-x0)/(x1-x0))
    cuts.push([y(a),y(b)])
   }
  }
  cuts.sort(([x,y],[u,v])=>x+y-u-v)
  const band=(l:number,r:number,u:number,v:number,f:Finish)=>{
   if(l===u&&r===v)return
   const A=vertex(a,l,f),B=vertex(b,r,f),C=vertex(b,v,f),D=vertex(a,u,f)
   if(B!==C)part.indices.push(A,B,C)
   if(A!==D)part.indices.push(A,C,D)
  }
  for(let j=0;j<cuts.length;j+=2){
   const [l,r]=cuts[j],[u,v]=cuts[j+1]
   // Integrate the livery in the same mesh so the paint never intersects
   // or floats above the lamp rim, including under physical deformation.
   if(!ribbon||Math.abs(m)<.79){band(l,r,u,v,finish);continue}
   const [l0,l1]=ribbon(a).map(y=>Math.min(u,Math.max(l,y)))
   const [r0,r1]=ribbon(b).map(y=>Math.min(v,Math.max(r,y)))
   band(l,r,l0,r0,finish)
   band(l0,r0,l1,r1,'tangerine')
   band(l1,r1,u,v,finish)
  }
 }
}
/** Break long, nominally straight lamp edges so they follow fascia curvature. */
export function subdivide(loop:UV[],span=.037){
 return loop.flatMap(([x,y],i)=>{
  const [u,v]=loop[(i+1)%loop.length]
  const n=Math.max(1,Math.ceil(Math.abs(u-x)/span))
  return Array.from({length:n},(_,i)=>[lerp(x,u,i/n),lerp(y,v,i/n)] as UV)
 })
}
export function cap(part:Part,p:Wrap,f:Finish,outline:UV[],d:number){
 const [lo,hi]=outline.reduce(([a,b],[x])=>[Math.min(a,x),Math.max(b,x)],[1,-1])
 const rows=[...new Set(outline.map(([x])=>x))].sort((a,b)=>a-b)
 // Convex contour filled with strips of short triangles instead of a long fan.
 const edge=(x:number,k:number)=>{
  const ys:number[]=[]
  for(let j=0;j<outline.length;j++){
   const [a,b]=outline[j],[u,v]=outline[(j+1)%outline.length]
   if(x===a)ys.push(b)
   if(x>Math.min(a,u)&&x<Math.max(a,u))ys.push(lerp(b,v,(x-a)/(u-a)))
  }
  return k<0?Math.min(...ys):Math.max(...ys)
 }
 if(hi>lo)skin(part,(a,b)=>p(a,b,d),f,x=>edge(x,-1),x=>edge(x,1),[],rows)
}
