import {arc,mix,TAU,type P,type Builder} from '../builder'
import {palette} from '../style'

/** Controls are authored in head-local millimetres. Forward is -Z.
 * Each height station fixes half breadth, forward depth and rear depth.
 * The chin curves round to the neck, with distinct cheek and jaw lines. */
const rings=[-3,0,5,13,23,34,43,51,60,68,73,79,84,91,99,107,115,123,130,142,156,171,183,197,209,216,220]
const shapes=[
 // Nori, warm tan, strong cheek plane narrowing into a pointed chin.
 [[9,87,-70],[20,94,-49],[32,97,-23],[47,98,2],[58,98,33],[68,98,62],[74,99,75],[79,100,84],[83,100,90],[87,99,95],[89,98,98],[91,97,102],[92,96,104],[92,96,105],[91,96,106],[91,97,106],[90,98,106],[90,98,105],[90,98,104],[91,96,102],[90,93,97],[85,86,89],[78,76,80],[64,62,68],[46,45,50],[27,28,32],[2,5,8]],
 // Kei, broad, square jaw and a low orbital arch.
 [[24,91,-49],[42,98,-28],[58,101,-11],[75,102,25],[86,102,52],[91,103,70],[95,104,82],[97,103,88],[98,101,93],[98,101,96],[99,100,99],[99,99,101],[100,98,104],[100,97,107],[99,97,109],[99,98,110],[98,100,110],[98,101,110],[99,100,110],[99,99,108],[97,97,104],[93,89,98],[85,82,88],[72,65,72],[53,48,50],[32,31,37],[3,8,12]],
 // Mina, fuller jaw with high apple cheeks and soft temples.
 [[14,87,-67],[27,96,-38],[40,99,-16],[58,100,18],[71,101,45],[81,103,70],[87,103,81],[91,104,89],[95,103,96],[97,102,101],[99,101,103],[99,100,104],[99,99,105],[98,97,106],[97,96,107],[96,97,107],[95,98,108],[95,98,107],[95,98,106],[94,96,103],[92,93,100],[86,86,94],[81,78,86],[67,62,69],[49,45,53],[27,26,33],[3,6,10]],
 // Sato, long lower face and a distinctive narrow chin.
 [[9,92,-72],[23,100,-57],[34,104,-29],[44,104,-5],[55,102,27],[63,99,53],[69,99,68],[73,99,76],[76,99,83],[78,99,89],[80,98,92],[82,97,95],[84,96,98],[87,96,100],[88,96,102],[88,97,103],[87,98,103],[86,98,103],[86,98,102],[86,97,100],[85,94,95],[81,88,89],[73,78,78],[59,64,66],[42,45,47],[25,29,33],[2,6,8]],
]

export const mm=([x,y,z]:P):P=>[x*.001,y*.001,z*.001]
export const clamp=(x:number)=>Math.min(1,Math.max(0,x))
export const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
export const wave=(n:number,t:number)=>Math.sin(t*Math.PI)**n
export const gaussian=(u:number,v=0)=>Math.exp(-u*u-v*v)
export const sides=[-1,1]
export const walnut=0x28171d,ash=0x18151f,gold=0xffc25d,pearl=0xffeed6

export class Head{
 readonly skin:number
 readonly shade:number
 readonly hair:number
 readonly light:number
 readonly eyeX:number
 readonly eyeY:number
 constructor(readonly b:Builder,readonly i:number){
  const p=palette[i]
  this.skin=p.skin;this.shade=p.shade
  this.hair=p.hair;this.light=p.highlight
  this.eyeX=[39,41,42,37][i];this.eyeY=[102,103,103,109][i]
 }
 section(y:number){
  const points=shapes[this.i]
  let lo=0
  while(lo<rings.length-2&&rings[lo+1]<y)lo++
  const t=clamp((y-rings[lo])/(rings[lo+1]-rings[lo]))
  return {w:mix(points[lo][0],points[lo+1][0],t),f:mix(points[lo][1],points[lo+1][1],t),r:mix(points[lo][2],points[lo+1][2],t)}
 }
 /** Continuous cheek, socket, brow and nose. All secondary details are
  * evaluated relative to this same surface rather than a floating mask. */
 z(x:number,y:number){
  const {w,f,r}=this.section(y)
  const i=this.i,a=Math.abs(x)
  const t=clamp(a/w),side=t*t
  const plane=-f+(r+f)*.5*(1-Math.sqrt(1-side))*(.72+.28*side)
  const eye=a-this.eyeX,h=y-this.eyeY
  const blush=[10,8,15,8][i]
  const nose=[22,25,21,27][i]
  const bridge=[11,14.5,12.5,10][i]
  const wings=[12,16,14,11][i]
  const tip=[71,72,74,78][i]
  const fold=gaussian((a-(30+.52*(67-y)))/6,(y-55)/17)
  const detail=
   8.1*gaussian(eye/24,h/14)
   -(i===1?9:5.2)*gaussian((eye+6)/31,(h-19)/10)
   -blush*gaussian((eye-12)/22,(h+21)/17)
   -4.1*gaussian(a/34,(y-43)/21)
   -3.1*gaussian(a/23,(y-13)/10)
   +2.35*gaussian((a-38)/6,(y-50)/7)
   +[1.5,2.4,3.8,2][i]*fold
   +1.8*gaussian(a/4,(y-54)/7)
   -(nose*.65)*gaussian(a/bridge,(y-tip-16)/25)
   -(nose*.89)*gaussian(a/(bridge+4.2),(y-tip)/10.55)
   -(i===1?12:8.1)*gaussian((a-wings)/7.6,(y-tip+3)/7.1)
   -4.9*gaussian(a/4,(y-tip+7)/5.8)
  return plane+detail*(1-ease((t-.78)/.17))
 }
 face=(x:number,y:number,d=0):P=>[x,y,this.z(x,y)-d]
 grid(c:number,n:number,m:number,fn:(u:number,v:number)=>P,w?:(u:number,v:number)=>number,loop=false){
  this.b.grid(c,n,m,(u,v)=>mm(fn(u,v)),w,undefined,loop)
 }
 ball(c:number,center:P,radii:P,n=9,m=5,tilt=0){this.b.ball(c,mm(center),mm(radii),n,m,tilt)}
 line(c:number,points:P[],radii:number|number[],n=5){
  this.b.tube(c,points.map(mm),typeof radii==='number'?radii*.001:radii.map(q=>q*.001),n)
 }
 trace(c:number,n:number,fn:(u:number)=>P,r:(u:number)=>number,k=5){this.line(c,arc(n,fn),arc(n,r),k)}
 sculpt(){
  const {b,i}=this
  const start=b.pos.length
  b.finish(.54,.01,.064)
  const n=80
  const rows=[...rings,64,70.5,76,82].sort((a,b)=>a-b)
  // Give the eyelids, cheeks and nose most of the radial samples.
  this.grid(this.skin,n,rows.length-1,(u,t)=>{
   const j=Math.round(t*(rows.length-1))
   const y=rows[j],{w,f,r}=this.section(y)
   const k=u*n
   if(k<=64){
    const phase=(k-32)/32
    const x=w*Math.sin(Math.PI*.5*(.57*phase+.43*phase**3))
    return this.face(x,y)
   }
   const angle=Math.PI*(k-64)/16
   return [w*Math.cos(angle),y,(r-f)*.5+(r+f)*.5*Math.sin(angle)]
  },undefined,true)
  for(let j=start;j<b.pos.length;j+=3){
   const x=Math.abs((b.pos[j]-b.offset[0])*1e3)
   const y=(b.pos[j+1]-b.offset[1])*1e3,z=(b.pos[j+2]-b.offset[2])*1e3
   const front=ease((-z-8)/60)
   const warmth=front*(gaussian((x-this.eyeX-11)/23,(y-79)/15)*[.32,.21,.45,.23][i]
     +.19*gaussian(x/15,(y-72)/13))
   const orbital=front*gaussian((x-this.eyeX)/24,(y-this.eyeY-6)/13)
   const attenuate=.77+.24*ease(y/24)-.31*orbital-.05*ease((x-64)/24)
   b.color[j]*=attenuate*(1+.13*warmth)
   b.color[j+1]*=attenuate*(1-warmth)
   b.color[j+2]*=attenuate*(1-.78*warmth)
  }
  for(const s of sides){
   this.ear(s)
   const x=s*[11.5,14.6,12.5,10.5][i],y=[65.6,66.1,68.3,72][i]
   this.trace(i===1?0x4b1d16:0x763824,6,u=>{
    return this.face(x+s*8*(u-.5),y+1.21*wave(1,u)+1.1*u,1.45)
   },u=>.15+1.42*wave(.68,u))
   if(i===0||i===2){
    for(const [dx,dy,w] of [[18,0,1.36],[12,3,1.27],[10,-2,1],[22,4,1.11],[16,-5,.96],[6,.8,.87]]){
     const x=s*(this.eyeX+dx),yy=80+dy+Math.sin(dx*s)*2.55
     this.ball(i===0?0x993f27:0xbe684d,this.face(x,yy,.64),[w,w*.92,.67],6,3)
    }
   }
  }
 }
 ear(s:number){
  const x=[92,99,98,87][this.i]
  const at=(u:number,v:number,d=0):P=>[s*(x+u),86+v,-3+u*.28-d]
  this.ball(this.skin,at(4,0),[17.3,28,12],12,8,-s*.23)
  this.ball(this.shade,at(6,1,8),[10,19,6],10,6,-s*.3)
  this.trace(this.skin,15,t=>{
   const a=TAU*t
   return at(5+11*Math.cos(a)+4.2*Math.sin(a),3+22*Math.sin(a),9)
  },t=>3.2+1.01*Math.sin(TAU*t))
  this.trace(this.skin,8,t=>at(4+5*Math.sin(t*Math.PI),-8+t*22,14),u=>1.14+.79*wave(1,u))
  this.ball(this.skin,at(2,-18,4),[8,10,7])
  if(this.i===0||this.i===2){
   this.b.finish(.25,.77,.4)
   const rad=this.i===0?6:10.5
   this.ball(gold,at(5,-19,13),[3.2,3.2,2.5],7,4)
   this.trace(gold,16,u=>at(5+rad*.73*Math.cos(TAU*u),-19-rad+rad*Math.sin(TAU*u),13+rad*.6*Math.cos(TAU*u)),()=>1.9,6)
   this.b.finish(.61)
  }
 }
}
