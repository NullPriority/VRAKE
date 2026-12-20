import {Color} from 'three/webgpu'
import {Part, lerp, rect, rounded, samples, scale, smooth, tau, type Finish, type P, type UV} from '../art/vehicles/forge'

export type Recipe={
 model:string; color:number; radius:number; axle:number; deck:number
 start:number; frontTop:number; rearTop:number; end:number; roofInset:number
}
export const fleet:Recipe[]=[
 {model:'Breakwater pickup',color:0x8d335c,radius:.343,axle:1.304,deck:.943,start:-.921,frontTop:-.486,rearTop:.271,end:.372,roofInset:.157},
 {model:'Pier 7 shuttle',color:0xf05d1b,radius:.369,axle:1.661,deck:1.017,start:-2.398,frontTop:-2.132,rearTop:2.17,end:2.402,roofInset:.112},
 {model:'Seaglass hatch',color:0x38b9a3,radius:.309,axle:1.17,deck:.875,start:-.885,frontTop:-.327,rearTop:.97,end:1.549,roofInset:.195}
]
export type Coat=Finish|number
export const ivory=0xffedc8, marine=0x123f4b, copper=0xea8c3f
export const sides=[-1,1]
type Surface=(u:number,v:number)=>P
type Face=(u:number,v:number,d:number)=>P

/** Parametric skin. Use the shared part tessellator for one indexed vertex-colour batch. */
export class Skin extends Part{
 coat(c:Coat,draw:(f:Finish)=>void){
  if(typeof c==='string'){draw(c);return}
  const offset=this.colors.length,col=new Color(c)
  draw('petrol')
  for(let i=offset;i<this.colors.length;i+=3){
   this.colors[i]=col.r;this.colors[i+1]=col.g;this.colors[i+2]=col.b
  }
 }
 skin(c:Coat,n:number,m:number,fn:Surface){this.coat(c,f=>this.grid(f,n,m,fn))}
 slab(c:Coat,p:P,s:P){this.coat(c,f=>this.box(f,p,s))}
 band(c:Coat,a:P[],b:P[],closed=true){this.coat(c,f=>this.loft(f,a,b,closed))}
 cap(c:Coat,p:P[]){this.coat(c,f=>this.face(f,p))}
 // The returned edge and the front have different normals so trim catches a narrow highlight.
 plaque(c:Coat,at:Face,points:UV[],d:number,t=.012,shrink=.95){
  const row=(p:UV[],h:number)=>p.map(([u,v])=>at(u,v,h))
  const back=row(points,d-t),face=row(scale(points,shrink),d)
  this.band(c,back,face)
  this.cap(c,face)
 }
 round(c:Coat,at:Face,x:number,y:number,w:number,h:number,d:number,r=.03,t=.015){
  this.plaque(c,at,rect(x,y,w,h,r),d,t)
 }
 disc(c:Coat,at:Face,x:number,y:number,r:number,d:number,t=.012){
  this.plaque(c,at,Array.from({length:14},(_,i)=>[x+r*Math.cos(i*tau/14),y+r*Math.sin(i*tau/14)]),d,t,.9)
 }
}

export class Coach extends Skin {
 pickup:boolean
 bus:boolean
 hatch:boolean
 z:number
 w:number
 y:number
 shoulder:number
 constructor(public k:number,public recipe:Recipe,width:number,height:number,length:number){
  super(recipe.model)
  this.bus=k===1;this.pickup=k===0;this.hatch=k===2
  this.w=width/2;this.z=length/2-.108;this.y=height+(this.bus?-.064:.039)
  this.shoulder=recipe.deck-.084
 }
 corner(z:number){
  const u=Math.max(0,1-(this.z-Math.abs(z))/.211)
  return .178*u*u
 }
 width(y:number,z:number){
  const t=y/this.shoulder
  return this.w-.046-this.corner(z)-.018*(2*t-1)**2-.027*(1-t)**4
 }
 flank(s:number):Face{return(z,y,d)=>[s*(this.width(y,z)+d),y,z]}
 endFace(s:number):Face{return(x,y,d)=>[x,y,s*(this.z+d)]}
 /** All attached trim shares the same swept nose curvature and panel boundaries. */
 rollEnds(){
  const {deck,start,end}=this.recipe
  for(let i=0;i<this.positions.length;i+=3){
   const x=this.positions[i],y=this.positions[i+1],z=this.positions[i+2]
   if(!this.bus&&(z<start||this.hatch&&z>end)){
    const q=z<start?(start-z)/(start+this.z):(z-end)/(this.z-end)
    const slope=z<start?(this.hatch?.087:.073):.049
    this.positions[i+1]-=slope*Math.min(1,q*q)*smooth(.44,deck,y)
   }
   if(this.bus&&y>deck)continue
   const scale=this.bus?.046:.087
   this.positions[i+2]-=Math.sign(z)*scale*(x/this.w)**2*smooth(this.z-.222,this.z,Math.abs(z))
  }
 }
 hoodPoint(u:number,v:number):P{
  const z=lerp(-this.z,this.pickup?.455:this.z,.5-.5*Math.cos(v*Math.PI))
  return [(2*u-1)*(this.width(this.shoulder,z)-.099),this.recipe.deck+.016*Math.sin(u*Math.PI)*Math.sin(v*Math.PI),z]
 }
 body(){
  const {color,radius:r,axle,deck}=this.recipe
  const sill=.176,lip=r+.036,base=r+.02
  const quarter=(s:number,phi:number,t:number,z:number):P=>{
   const u=lip+t
   const d=phi<0?-1:phi>Math.PI?1:0
   const y=d?sill:base+u*Math.sin(phi)
   return this.flank(s)(z-(d||-Math.cos(phi))*u,y,.024+.013*Math.sin(t/.054*Math.PI))
  }
  for(const s of sides){
   const side=this.flank(s)
   const zs:UV[]=[]
   const piece=(a:number,b:number,n:number)=>{for(let i=0;i<=n;i++)zs.push([lerp(a,b,i/n),sill])}
   piece(-this.z,-this.z+.211,5)
   zs.push([-axle-lip,sill])
   for(const z of [-axle,axle]){
    for(const t of samples(16,u=>Math.PI*(1-u)))zs.push([z+lip*Math.cos(t),base+lip*Math.sin(t)])
    const path=[-1,...samples(16,u=>u*Math.PI),4]
    this.skin(this.hatch?color:'graphite',path.length-1,3,(u,v)=>{
     const p=quarter(s,path[Math.round(u*(path.length-1))],v*.054,z)
     if(v===1)p[0]-=s*.027
     return p
    })
    this.skin('rubber',path.length-1,1,(u,v)=>{
     const p=quarter(s,path[Math.round(u*(path.length-1))],0,z)
     if(v)p[0]=s*(this.w-.31)
     return p
    })
    if(z<0)piece(-axle+lip,axle-lip,10)
   }
   zs.push([axle+lip,sill])
   piece(this.z-.211,this.z,5)
   const zAt=(u:number)=>zs[Math.round(u*(zs.length-1))]
   this.skin(color,zs.length-1,5,(u,v)=>{
    const [z,low]=zAt(u)
    return side(z,lerp(low,this.shoulder,v),0)
   })
   this.skin(color,zs.length-1,4,(u,v)=>{
    const z=zAt(u)[0],a=Math.PI*v*.5
    const x=this.width(this.shoulder,z)-.1*(1-Math.cos(a))
    return [x*s,this.shoulder+.084*Math.sin(a),z]
   })
   // Recessed rocker panels and a contrast coach line clear the wheel cutouts.
   const span=axle-lip-.054
   this.round('graphite',side,0,sill+.046,span*2,.111,.022,.022,.048)
   this.round(this.bus?ivory:'aluminum',side,0,sill+.085,span*1.96,.026,.031,.01)
   const bandZ=this.z-.229
   this.skin(this.bus?ivory:this.pickup?copper:marine,16,1,(u,v)=>
    side(lerp(-bandZ,bandZ,u),this.shoulder-.052+v*(this.bus?.074:.022),.005))
   // The creased kick-up runs back into the rear wheel flare.
   const span0=span-.024
   this.skin(this.pickup?copper:this.bus?marine:ivory,12,1,(u,v)=>
    side(lerp(-span0,span0,u),.309+Math.pow(u,4)*.11+v*(this.bus?.142:.048),.005))
  }
  for(const s of sides){
   this.skin(color,1,6,(u,v)=>{
    const y=lerp(sill,this.shoulder,v)
    return [(2*u-1)*this.width(y,this.z),y,s*this.z]
   })
   this.skin(color,1,4,(u,v)=>{
    const a=Math.PI*v*.5
    return [(2*u-1)*(this.width(this.shoulder,this.z)-.1*(1-Math.cos(a))),this.shoulder+.084*Math.sin(a),s*this.z]
   })
  }
  this.skin(color,8,20,(u,v)=>this.hoodPoint(u,v))
  this.slab('rubber',[0,.222,0],[this.w*2-.558,.086,this.z*2-.157])
  if(this.pickup)this.bed()
 }
 bed(){
  const {color,deck}=this.recipe
  const a=.42,b=this.z-.12,c=(a+b)*.5,span=b-a,edge=this.w-.16
  this.slab('graphite',[0,deck-.224,c],[2*edge,.08,span])
  for(let i=-5;i<=5;i++)this.slab('trim',[i*.122,deck-.177,c],[.066,.02,span])
  for(const s of sides){
   this.slab(color,[s*(edge-.02),deck-.09,c],[.07,.18,span+.04])
   this.slab('graphite',[s*(edge-.018),deck+.003,c],[.102,.025,span+.04])
   this.slab(color,[0,deck-.101,c+s*span/2],[edge*2,.202,.089])
  }
  this.slab(color,[0,deck-.02,this.z-.065],[edge*2-.098,.04,.132])
  for(const s of sides)this.tube('steel',[[s*.611,deck,.653],[s*.611,1.404,.401],[s*.589,1.463,.39],[0,1.463,.39]],.03,6)
 }
 cabin(){
  const {deck,start,end,frontTop,rearTop,roofInset,color}=this.recipe
  const base=this.w-.135,top=this.w-roofInset-.062
  const roof=this.y-.055,h=roof-deck
  const lower=deck-.01
  const x=(v:number)=>lerp(base,top,v)+.012*Math.sin(v*Math.PI)
  const z=(u:number,v:number)=>lerp(lerp(start,frontTop,v),lerp(end,rearTop,v),u)
  const y=(v:number)=>lerp(lower,roof,v)
  const trim=this.pickup?color:ivory
  // The window faces are tinted reflective enamel. Their lighting is baked into
  // per-vertex colour while environment reflections remain live on the surface.
  const glazing=(at:Face,outline:UV[],depth:number)=>{
   this.plaque('graphite',at,outline,depth,.012,.996)
   const pane=scale(outline,.969,.94)
   const first=this.colors.length
   this.plaque('glass',at,pane,depth+.008,.008,.992)
   for(let i=first;i<this.colors.length;i+=3){
    const t=(this.positions[i+1]-lower)/h
    const col=new Color(0x132336).lerp(new Color(0x468296),Math.max(0,t-.17)*.68)
    this.colors[i]=col.r;this.colors[i+1]=col.g;this.colors[i+2]=col.b
   }
   // Give the glazing a continuous normal across the compound trapezoid.
   const a=at(0,.5,depth),b=at(1,.5,depth),d=at(.5,.9,depth),e=at(.5,.1,depth)
   const nx=(b[1]-a[1])*(d[2]-e[2])-(b[2]-a[2])*(d[1]-e[1])
   const ny=(b[2]-a[2])*(d[0]-e[0])-(b[0]-a[0])*(d[2]-e[2])
   const nz=(b[0]-a[0])*(d[1]-e[1])-(b[1]-a[1])*(d[0]-e[0])
   const len=Math.hypot(nx,ny,nz)
   for(let i=this.colors.length/3-pane.length;i<this.colors.length/3;i++)this.normals.set(i,[nx/len,ny/len,nz/len])
  }
  for(const s of sides){
   const side:Face=(u,v,d)=>[s*(x(v)+d),y(v),z(u,v)]
   this.skin(trim,4,5,(u,v)=>side(u,v,0))
   const cuts=this.bus?[.02,.207,.391,.58,.782,.98]:this.pickup?[.054,.937]:[.035,.507,.969]
   for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i]
    const back=this.hatch&&i===2?.049:0
    glazing(side,rounded([[a,.053],[b,.053],[b-back,.925],[a,.925]],.029,3),.024)
    if(this.bus)this.skin('graphite',1,1,(u,v)=>side(lerp(a,b,u),.714+.02*v,.042))
   }
   const lowerDoor=cuts[1],doorZ=z(lowerDoor,0)
   const body=this.flank(s)
   const seam=this.bus?-1.153:doorZ
   this.skin('graphite',1,6,(u,v)=>body(seam+.009*u,lerp(.294,this.shoulder,v),.011))
   if(!this.bus){
    this.round('graphite',body,doorZ-.14,this.shoulder-.117,.186,.054,.019)
    this.round('aluminum',body,doorZ-.14,this.shoulder-.112,.151,.023,.031)
   }
   if(this.bus){
    this.round('graphite',body,z(cuts[2],0),.536,.029,.689,.012,.009)
    this.round('steel',body,z(cuts[2],0)-.128,.728,.029,.15,.025,.009)
   }
   const pos=z(.059,.197)
   this.tube('graphite',[[s*(base-.014),deck+.034,pos],[s*(this.w-.061),deck+.142,pos]],.025,5)
   const mirror:Face=(u,v,d)=>[u,v,pos+d]
   this.round(color,mirror,s*(this.w-.102),deck+.15,.192,.119,.035,.053,.095)
   this.cap(color,rect(s*(this.w-.102),deck+.15,.192,.119,.053).map(([u,v])=>mirror(u,v,-.06)))
   this.round('steel',mirror,s*(this.w-.102),deck+.15,.155,.084,.04,.039,.014)
   const glass:Face=(u,v,d)=>[x(v)*u,y(v),z(s<0?0:1,v)+s*d]
   this.skin(trim,1,5,(u,v)=>glass(2*u-1,v,0))
   glazing(glass,rect(0,.484,1.83,.868,.101),.018)
   if(s<0){
    this.tube('rubber',[glass(-.72,.11,.043),glass(-.03,.153,.043)],.012,4)
    this.tube('rubber',[glass(.025,.106,.043),glass(.74,.158,.043)],.012,4)
   }
  }
  const a=frontTop-.033,b=rearTop+.033
  const ring=(v:number)=>{
   const t=v*Math.PI*.5,k=1-Math.cos(t)
   return rect(0,(a+b)/2,2*top+.058-.162*k,b-a+.035-.159*k,.116).map(([u,w]):P=>[u,roof-.025+.071*Math.sin(t),w])
  }
  const rings=samples(3,ring)
  this.skin(trim,16,3,(u,v)=>rings[Math.round(v*3)][Math.round(u*16)%16])
  this.cap(trim,rings[3])
  if(this.bus){
   this.slab(ivory,[0,roof+.101,.854],[1.082,.108,1.262])
   for(let i=0;i<8;i++)this.slab('graphite',[0,roof+.16,.44+i*.119],[.764,.017,.057])
  }
 }
}
