import {Color} from 'three/webgpu'
import {Part, lerp, rect, rounded, samples, scale, smooth, tau, type Finish, type P, type UV} from '../art/vehicles/forge'

import {trafficCatalog, type TrafficFamily} from './catalog'

export type Recipe={
 color:number; accent:number; radius:number; axle:number; deck:number
 start:number; frontTop:number; rearTop:number; end:number; roofInset:number
}
export const ivory=0xffedc8, marine=0x123f4b, copper=0xea8c3f
export const fleet:Record<TrafficFamily,Recipe>={
 pickup: {color:0x9d2949,accent:copper,radius:.35,axle:1.304,deck:.961,start:-.956,frontTop:-.509,rearTop:.263,end:.372,roofInset:.146},
 shuttle:{color:0xe75611,accent:marine,radius:.369,axle:1.661,deck:1.017,start:-2.398,frontTop:-2.132,rearTop:2.17,end:2.402,roofInset:.125},
 hatch:  {color:0x30bda0,accent:marine,radius:.309,axle:1.17,deck:.876,start:-.941,frontTop:-.359,rearTop:.896,end:1.549,roofInset:.193},
 coupe:  {color:0xf4ac16,accent:0x40222f,radius:.333,axle:1.351,deck:.864,start:-.945,frontTop:-.229,rearTop:.602,end:1.595,roofInset:.229},
 wagon:  {color:0x296ac2,accent:0xe18138,radius:.32,axle:1.405,deck:.902,start:-1.19,frontTop:-.534,rearTop:1.617,end:2.02,roofInset:.159}
}
export type Coat=Finish|number
export const sides=[-1,1]
type Surface=(u:number,v:number)=>P
export type Face=(u:number,v:number,d:number)=>P

/** Parametric skin. Use the shared part tessellator for one indexed vertex-colour batch. */
export class Skin extends Part{
 constructor(name:string){super(name,[0,0,0],'traffic')}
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
  this.plaque(c,at,rounded([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],r,h<.09?1:2),d,t)
 }
 disc(c:Coat,at:Face,x:number,y:number,r:number,d:number,t=.012){
  this.plaque(c,at,Array.from({length:14},(_,i)=>[x+r*Math.cos(i*tau/14),y+r*Math.sin(i*tau/14)]),d,t,.9)
 }
}

export class Coach extends Skin {
 get pickup(){return this.family==='pickup'}
 get bus(){return this.family==='shuttle'}
 get hatch(){return this.family==='hatch'}
 get coupe(){return this.family==='coupe'}
 get wagon(){return this.family==='wagon'}
 readonly panes=new Skin('glazing')
 readonly recipe:Recipe
 readonly z:number
 readonly w:number
 readonly y:number
 readonly shoulder:number
 constructor(public family:TrafficFamily){
  const {model,size}=trafficCatalog[family]
  super(model)
  this.recipe=fleet[family]
  this.w=size.x/2;this.z=size.z/2-.108
  this.y=size.y+(this.bus?-.064:this.wagon?-.095:.039)
  this.shoulder=this.recipe.deck-.084
 }
 corner(z:number){
  const u=Math.max(0,1-(this.z-Math.abs(z))/.211)
  return (this.coupe?.256:this.hatch?.206:.174)*u*u
 }
 width(y:number,z:number){
  const t=y/this.shoulder
  const fender=1-smooth(.19,.766,Math.abs(Math.abs(z)-this.recipe.axle))
  const shoulder=smooth(.55,.91,t)*(1-smooth(.92,1.09,t))
  const waist=smooth(.36,.68,t)*(1-smooth(.72,.95,t))
  return this.w-.054-this.corner(z)-.023*(2*t-1)**2-.048*(1-t)**4
   +.029*fender*shoulder-(this.coupe?.054:.021)*waist*(1-fender)
 }
 flank(s:number):Face{return(z,y,d)=>[s*(this.width(y,z)+d),y,z]}
 endFace(s:number):Face{return(x,y,d)=>[x,y,s*(this.z+d)]}
 /** All attached trim shares the same swept nose curvature and panel boundaries. */
 rollEnds(){
  const {deck,start,end}=this.recipe
  for(let i=0;i<this.positions.length;i+=3){
   const x=this.positions[i],y=this.positions[i+1],z=this.positions[i+2]
   if(!this.bus&&(z<start||(this.hatch||this.coupe||this.wagon)&&z>end)){
    const q=z<start?(start-z)/(start+this.z):(z-end)/(this.z-end)
    const slope=z<start?(this.hatch?.116:this.coupe?.139:this.pickup?.069:.089):this.coupe?-.035:.049
    this.positions[i+1]-=slope*Math.min(1,q*q)*smooth(.44,deck,y)
   }
   if(this.bus&&y>deck)continue
   const scale=this.bus?.046:this.coupe?.141:.087
   this.positions[i+2]-=Math.sign(z)*scale*(x/this.w)**2*smooth(this.z-.222,this.z,Math.abs(z))
  }
 }
 hoodPoint(u:number,v:number):P{
  const z=lerp(-this.z,this.pickup?.455:this.z,.5-.5*Math.cos(v*Math.PI))
  const q=2*u-1
  const ridge=(1-smooth(.02,.27,Math.abs(Math.abs(q)-(.66+.08*(z+1.48)))))*smooth(-this.z,-this.z+.24,z)*(1-smooth(-1.14,-.87,z))
  return [q*(this.width(this.shoulder,z)-.1),this.recipe.deck+.026*((1-q*q)*Math.sin(v*Math.PI)+ridge),z]
 }
 body(){
  const {color,radius:r,axle,deck}=this.recipe
  const sill=.176,lip=r+.036,base=r+.02
  const quarter=(s:number,phi:number,t:number,z:number):P=>{
   const u=lip+t
   const d=phi<0?-1:phi>Math.PI?1:0
   const y=d?sill:base+u*Math.sin(phi)
   return this.flank(s)(z-(d||-Math.cos(phi))*u,y,.021+.014*Math.sin(t/.054*Math.PI))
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
    this.skin(this.hatch||this.coupe?color:'graphite',path.length-1,3,(u,v)=>{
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
   this.skin(color,zs.length-1,7,(u,v)=>{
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
   this.skin(this.bus?ivory:this.recipe.accent,16,1,(u,v)=>
    side(lerp(-bandZ,bandZ,u),this.shoulder-.052+v*(this.bus?.074:.022),.005))
   // The creased kick-up runs back into the rear wheel flare.
   const span0=span-.024
   if(!this.bus)this.skin(this.hatch?ivory:this.recipe.accent,12,1,(u,v)=>
    side(lerp(-span0,span0,u),.309+Math.pow(u,4)*.11+v*(this.coupe?.106:.048),.005))
  }
  for(const s of sides){
   this.skin(color,8,6,(u,v)=>{
    const y=lerp(sill,this.shoulder,v)
    return [(2*u-1)*this.width(y,this.z),y,s*this.z]
   })
   this.skin(color,8,4,(u,v)=>{
    const a=Math.PI*v*.5
    return [(2*u-1)*(this.width(this.shoulder,this.z)-.1*(1-Math.cos(a))),this.shoulder+.084*Math.sin(a),s*this.z]
   })
  }
  this.skin(color,14,20,(u,v)=>this.hoodPoint(u,v))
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
}
