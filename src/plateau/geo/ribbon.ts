import type {Section,PlateauRoad} from '../geometry'
import type {DistrictTheme,V} from '../../contracts'
import type {Deck} from '../../urban/types'

const color={fast:0xff7857,safe:0x6ccfff,stunt:0xffc03e,shared:0xffebb8}
const v=(x:number,y:number,z:number)=>({x,y,z})
const lerp=(a:number,b:number,u:number)=>a+(b-a)*u
const mix=(a:V,b:V,u:number)=>v(lerp(a.x,b.x,u),lerp(a.y,b.y,u),lerp(a.z,b.z,u))
export const offset=(a:Section,x:number,rise=0)=>v(a.p.x+a.right.x*x,a.p.y+a.right.y*x+rise,a.p.z+a.right.z*x)
function quad(d:Deck,a:V,b:V,c:V,e:V){
 if((b.z-a.z)*(c.x-a.x)<(b.x-a.x)*(c.z-a.z))d.points.push(a,c,b,c,e,b)
 else d.points.push(a,b,c,c,b,e)
}

export function bake(f:PlateauRoad,theme:DistrictTheme){
 const skin=theme==='city'?'asphalt':theme
 const deck=(role:Deck['role'],color:number,visualOnly=true)=>{
  const d:Deck={role,color,surface:skin,points:[],visualOnly}
  f.decks.push(d)
  return d
 }
 const road=deck('paving',0xffffff,false)
 const walk=deck('concrete',theme==='snow'?0xcbcdd0:0xb7ab9a)
 const rim=deck('curb',0x918e89)
 const paint=deck('paint',0xfffae3),stripe=deck('paint',color[f.branch])
 const abut=deck('wall',0x7e7873)
 f.boxes=[];f.solids=[]
 const a=f.sections
 const lines=(d:Deck,i:number,x:number,y:number,w:number,t=0,u=1,h=.025)=>{
  const left=offset(a[i],x-w*.5,h),right=offset(a[i],x+w*.5,h)
  const end=offset(a[i+1],y-w*.5,h),outer=offset(a[i+1],y+w*.5,h)
  quad(d,mix(left,end,t),mix(right,outer,t),mix(left,end,u),mix(right,outer,u))
 }
 for(let i=0;i<a.length-1;i++){
  const p=a[i],q=a[i+1],w=p.width*.5,z=q.width*.5
  const left=offset(p,-w),right=offset(p,w),e=offset(q,-z),b=offset(q,z)
  // A one-span ribbon twists the surface at every diagonal in a bank.
  // Six strips limit the vertical interpolation error at tire scale.
  const strips=f.type==='main'||f.type==='out'?6:1
  for(let j=0;j<strips;j++){
   const k=j/strips,l=(j+1)/strips
   quad(road,mix(left,right,k),mix(left,right,l),mix(e,b,k),mix(e,b,l))
  }
  for(const side of [-1,1]){
   const edge=side<0?left:right,exit=side<0?e:b
   const closed=side===-1?p.leftWall:p.rightWall
   const k=side*p.drive*.5,l=side*q.drive*.5
   if(!closed)continue
   quad(walk,offset(p,k,.043),offset(p,side*w,.043),offset(q,l,.043),offset(q,side*z,.043))
   lines(rim,i,k,l,.31,0,1,.058)
   lines(paint,i,k-side*.27,l-side*.27,.115)
   quad(abut,edge,exit,{...edge,y:edge.y-8},{...exit,y:exit.y-8})
   // Outside collision faces follow the same crowned section as the paving.
   const dx=exit.x-edge.x,dz=exit.z-edge.z,dy=exit.y-edge.y
   const len=Math.hypot(dx,dz),yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(dy,len)
   const h=p.shop?3.55:1.15
   const center=mix(edge,exit,.5)
   center.x+=side*(-dz/len)*.19;center.z+=side*dx/len*.19
   center.y+=h*.5-.22
   const size=v(.48,h+.44,Math.hypot(len,dy)+.14)
   const cy=Math.cos(yaw/2),sy=Math.sin(yaw/2),cp=Math.cos(pitch/2),sp=Math.sin(pitch/2)
   f.solids!.push({id:f.id+'/barrier/'+i+'/'+side,kind:'wall',family:'facade',p:center,size,q:{x:cy*sp,y:sy*cp,z:-sy*sp,w:cy*cp}})
   f.boxes!.push({p:center,size,yaw,pitch,color:p.shop?0x968478:0xb2a391})
   if(!p.shop)f.boxes!.push({p:{...center,y:center.y+.77},size:v(.57,.135,size.z),yaw,pitch,color:i%5?0xe6dac5:color[f.branch]})
  }
  const merge=f.id.endsWith('-spur')&&p.s>f.sections.at(-1)!.s-65
  if(!merge&&(f.type==='main'||f.type==='cut'||f.type==='out')){
   if(Math.floor(p.s/5)%2===0)lines(stripe,i,0,0,.15)
   if(p.drive>=15)for(const sign of [-1,1])if(i%3===0)lines(paint,i,p.drive*sign*.25,q.drive*sign*.25,.1)
  }
  if(f.launch&&p.p===f.launch){
   for(let j=-4;j<=4;j++)lines(stripe,i,j*1.55,j*1.55,.89,0,.24,.042)
  }
 }
 if(road.points.length)f.solids!.unshift({id:f.id+'/deck',kind:'road',family:'ribbon',p:v(0,0,0),q:{x:0,y:0,z:0,w:1},size:v(1,1,1),points:road.points,surface:skin})
 f.decks=f.decks.filter(d=>d.points.length)
}
