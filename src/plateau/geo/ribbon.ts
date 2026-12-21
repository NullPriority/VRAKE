import type {Section,PlateauRoad} from '../geometry'
import type {DistrictTheme,V} from '../../contracts'
import type {Deck} from '../../urban/types'

const color={fast:0xff7857,safe:0x6ccfff,stunt:0xffc03e,shared:0xffebb8}
const v=(x:number,y:number,z:number)=>({x,y,z})
const lerp=(a:number,b:number,u:number)=>a+(b-a)*u
const mix=(a:V,b:V,u:number)=>v(lerp(a.x,b.x,u),lerp(a.y,b.y,u),lerp(a.z,b.z,u))
export const offset=(a:Section,x:number,rise=0)=>{
 // The added fork pavement unwinds to level across the shoulder. The
 // through lane keeps its original camber all the way to the fork.
 const extra=a.flare&&x*a.flare>0?Math.max(0,Math.abs(x)-a.width/2):0
 const bank=x-Math.sign(x)*extra*1.35
 return v(a.p.x+a.right.x*x,a.p.y+a.right.y*bank+rise,a.p.z+a.right.z*x)
}
export const edgeWidth=(p:Section,side:number)=>p.width/2+Math.max(0,side*(p.flare??0))
export const lip=(p:Section,side:number)=>(p.curb??p.drive/2)+Math.max(0,side*(p.apex??0))
export const walkEdge=(p:Section,side:number)=>{
 const margin=lip(p,side)
 return lerp(margin,20,Math.max(0,side*(p.flare??0))/12)
}
function quad(d:Deck,a:V,b:V,c:V,e:V){
 if((b.z-a.z)*(c.x-a.x)<(b.x-a.x)*(c.z-a.z))d.points.push(a,c,b,c,e,b)
 else d.points.push(a,b,c,c,b,e)
}

export const curbHeight=(row:Section,side:number)=>row.rise?.[side<0?0:1]??0
function shapeCurbs(f:PlateauRoad,theme:DistrictTheme){
 const rows=f.sections
 // Keep every junction level. Taper the lip on both sides of an open
 // mouth, a bridge, a crossing, a driveway or an inside corner cut.
 for(const [i,p] of rows.entries()){
  p.rise=[0,0]
  const shared=f.type==='start'||f.type==='finish'||f.type==='out'
  if(!shared&&f.type!=='main'&&f.type!=='cross'&&!f.id.endsWith('/alley'))continue
  for(const k of [-1,1]){
   // The entire lane-change apron is shared. Its approach begins
   // well before the actual seam between the two ribbons.
   const enter=f.id.endsWith('/blue-out')?73:12
   const leave=f.id.endsWith('/blue-in')?74:12
   const remaining=rows.at(-1)!.s-p.s
   let fade=shared?Math.min(1,(f.type==='start'?remaining:f.type==='finish'?p.s:12)/9):
    Math.max(0,Math.min(1,(p.s-enter)/12,(remaining-leave)/12))
   for(let j=Math.max(0,i-8);j<=Math.min(rows.length-1,i+8);j++){
    const q=rows[j]
    if(!(k<0?q.leftWall:q.rightWall)||q.span||(!shared&&q.width>24)||q.median||(!shared&&k*(q.apex??0)>.05)||
       edgeWidth(q,k)-walkEdge(q,k)<.65)fade=Math.min(fade,Math.abs(q.s-p.s)/9)
   }
   p.rise[k<0?0:1]=(theme==='city'?.174:.132)*fade*fade*(3-2*fade)
  }
 }
}
export function bake(f:PlateauRoad,theme:DistrictTheme){
 for(const _ of bakeSteps(f,theme)){/* synchronous build */}
}
export function* bakeSteps(f:PlateauRoad,theme:DistrictTheme){
 shapeCurbs(f,theme)
 const skin=theme==='city'?'asphalt':theme
 const deck=(role:Deck['role'],color:number,visualOnly=true)=>{
  const d:Deck={role,color,surface:skin,points:[],visualOnly}
  f.decks.push(d)
  return d
 }
 const road=deck('paving',0xffffff,false)
 const walk=deck('concrete',theme==='snow'?0xcbcdd0:0xb7ab9a)
 const rim=deck('curb',0x918e89),face=deck('curb',0x676058),cap=deck('curb',0xe1d8bc)
 const paint=deck('paint',0xfffae3),stripe=deck('paint',color[f.branch])
 const divider=deck('curb',0xccb89b),amber=deck('paint',0xffc241)
 const abut=deck('wall',0x7e7873)
 const granite=deck('concrete',theme==='snow'?0xacb6bc:0x887771)
 const brick=deck('concrete',theme==='snow'?0xb4bcc0:0xaa7b62)
 const planting=deck('concrete',theme==='snow'?0xe3edfa:theme==='dirt'?0xbc935e:0x767e45)
 f.boxes=[];f.solids=[];f.lawns=[]
 const a=f.sections
 const lines=(d:Deck,i:number,x:number,y:number,w:number,t=0,u=1,h=.025)=>{
  const left=offset(a[i],x-w*.5,h),right=offset(a[i],x+w*.5,h)
  const end=offset(a[i+1],y-w*.5,h),outer=offset(a[i+1],y+w*.5,h)
  quad(d,mix(left,end,t),mix(right,outer,t),mix(left,end,u),mix(right,outer,u))
 }
 for(let i=0;i<a.length-1;i++){
  if(i%16===0)yield
  const p=a[i],q=a[i+1],w=p.width*.5,z=q.width*.5
  const left=offset(p,-w),right=offset(p,w),e=offset(q,-z),b=offset(q,z)
  // A one-span ribbon twists the surface at every diagonal in a bank.
  // Six strips limit the vertical interpolation error at tire scale.
  const island=!!(p.median||q.median)
  const strips=f.type==='main'||f.type==='out'?6:1
  if(island){
   // One continuous collision skin with an eased curb. The island
   // surface itself is paved, so climbing it affects suspension.
   const profile=(r:Section)=>{
    const h=Math.abs(r.median??0)
    return [[-r.width/2,0],[-1.13,0],[-.67,h*.89],[0,h],[.67,h*.89],[1.13,0],[r.width/2,0]]
      .map(([k,v])=>offset(r,k,v))
   }
   const a=profile(p),b=profile(q)
   for(let j=0;j<a.length-1;j++){
    quad(road,a[j],a[j+1],b[j],b[j+1])
    if(j&&j<5){
     const top=(r:V)=>({...r,y:r.y+.024})
     quad(j===1||j===4?amber:divider,top(a[j]),top(a[j+1]),top(b[j]),top(b[j+1]))
    }
   }
   // A short concrete works barrier on one shoulder. Taper the
   // approach, leave the vehicle lane and a full escape route open.
   for(const side of [-1,1]){
    lines(amber,i,1.29*side,1.29*side,.098)
    if(Math.sign(p.median??0)!==side||Math.abs(p.median??0)<.224)continue
    const k=side*(p.drive*.5-.12),l=side*(q.drive*.5-.12)
    const a=offset(p,k),b=offset(q,l),yaw=Math.atan2(a.x-b.x,a.z-b.z)
    const len=Math.hypot(b.x-a.x,b.z-a.z),pitch=Math.atan2(b.y-a.y,len)
    const center=mix(a,b,.5)
    const cy=Math.cos(yaw/2),sy=Math.sin(yaw/2),cp=Math.cos(pitch/2),sp=Math.sin(pitch/2)
    const at=(h:number)=>({...center,y:center.y+h})
    const size=v(.66,.92,Math.hypot(len,b.y-a.y)+.04)
    f.solids!.push({id:f.id+'/works/'+i,kind:'wall',family:'facade',p:at(.37),size,q:{x:cy*sp,y:sy*cp,z:-sy*sp,w:cy*cp}})
    f.boxes!.push({p:at(.25),size:v(.66,.58,size.z),color:0xb9ad9c,yaw,pitch},
      {p:at(.64),size:v(.46,.39,size.z),color:i%2?0xff6424:0xffedc2,yaw,pitch},
      {p:at(.88),size:v(.31,.116,size.z),color:0xffbc48,yaw,pitch})
   }
  }else for(let j=0;j<strips;j++){
   const k=j/strips,l=(j+1)/strips
   quad(road,mix(left,right,k),mix(left,right,l),mix(e,b,k),mix(e,b,l))
  }
  for(const side of [-1,1]){
   const w=edgeWidth(p,side),z=edgeWidth(q,side)
   const edge=offset(p,side*w),exit=offset(q,side*z)
   const closed=side===-1?p.leftWall:p.rightWall
   if(!closed)continue
   if(w>p.width/2||z>q.width/2){
    const inner=side<0?left:right,outer=side<0?e:b
    if(w===p.width/2)road.points.push(...(side<0?[inner,outer,exit]:[inner,exit,outer]))
    else quad(road,inner,edge,outer,exit)
   }
   const k=side*walkEdge(p,side),l=side*walkEdge(q,side)
   const hp=curbHeight(p,side),hq=curbHeight(q,side)
   const a0=hp||hq?hp+.018:.043,b0=hp||hq?hq+.018:.043
   // Bevel across the tire, never a vertical collider. Both the rendered
   // shoulder and the wheel contact mesh use these four profile points.
   if(hp||hq){
    const strip=(u:number,t:number,v:number,h:number)=>{
     const a=offset(p,k+side*u,t*hp),b=offset(p,k+side*v,h*hp)
     const c=offset(q,l+side*u,t*hq),d=offset(q,l+side*v,h*hq)
     quad(road,a,b,c,d)
     const skin=(p:V)=>({...p,y:p.y+.018})
     quad(u===0?face:cap,skin(a),skin(b),skin(c),skin(d))
    }
    strip(0,0,.16,.65);strip(.16,.65,.36,1)
    quad(road,offset(p,k+side*.36,hp),offset(p,side*w,hp),offset(q,l+side*.36,hq),offset(q,side*z,hq))
    quad(walk,offset(p,k+side*.36,a0),offset(p,side*w,a0),offset(q,l+side*.36,b0),offset(q,side*z,b0))
   }else{
    quad(walk,offset(p,k,.043),offset(p,side*w,.043),offset(q,l,.043),offset(q,side*z,.043))
    lines(rim,i,k,l,.31,0,1,.058)
   }
   const fork=side*(p.flare??0)>0||side*(q.flare??0)>0
   const apron=!fork&&(side*(p.apex??0)>.02||side*(q.apex??0)>.02)
   if(apron){
    const a=side*p.curb!,b=side*q.curb!
    quad(brick,offset(p,a,.032),offset(p,k,.032),offset(q,b,.032),offset(q,l,.032))
    if(i%2===0)lines(paint,i,a,b,.09,.13,.86,.048)
    lines(amber,i,k-side*.24,l-side*.24,.14,0,1,.049)
   }else lines(paint,i,k-side*.27,l-side*.27,.115)
   if(f.type==='cut'&&f.branch==='fast'&&p.leftWall&&p.rightWall&&p.drive<6){
    const bend=p.right.x*q.right.z-p.right.z*q.right.x
    if(bend*side>.026){
     // Alternating red and cream apex paint. Flush with the shoulder,
     // with no physics objects in the travel lane.
     lines(i%2?stripe:paint,i,k+side*.22,l+side*.22,.43,0,1,.073)
    }
   }
   // A narrow planting verge absorbs the surplus width at a flare.
   // Keep the continuous public walk and both sides of a cut mouth clear.
   if(!apron&&!fork&&f.type!=='cut'&&f.type!=='cross'){
    const free0=w-Math.abs(k),free1=z-Math.abs(l)
    if(Math.min(free0,free1)>3.5){
     const u=k+side*.65,t=l+side*.65
     const r=side*(w-2.05),s=side*(z-2.05)
     const material=(p.shop||q.shop||p.width<17)?granite:planting
     const bed:[V,V,V,V]=[offset(p,u,a0+.014),offset(p,r,a0+.014),offset(q,t,b0+.014),offset(q,s,b0+.014)]
     if(theme==='city'&&material===planting){
      if(i%8)f.lawns.push([...bed,i%8===1,i%8===7])
     }else quad(i%5===0?walk:material,...bed)
     quad(rim,offset(p,r-.07,a0+.024),offset(p,r+.07,a0+.024),offset(q,s-.07,b0+.024),offset(q,s+.07,b0+.024))
    }
   }
   const over=!!(p.span||q.span)
   const fascia=(k:Section)=>8-7.34*(k.span??0)
   quad(abut,edge,exit,{...edge,y:edge.y-fascia(p)},{...exit,y:exit.y-fascia(q)})
   // Outside collision faces follow the same crowned section as the paving.
   const dx=exit.x-edge.x,dz=exit.z-edge.z,dy=exit.y-edge.y
   const len=Math.hypot(dx,dz),yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(dy,len)
   // A through-truss contains a sideways launch. Its X braces divide
   // the web into openings smaller than the vehicle cross-section.
   const web=Math.max(p.arch??0,q.arch??0)
   const h=p.shop?3.55:1.15+web
   const center=mix(edge,exit,.5)
   center.x+=side*(-dz/len)*.19;center.z+=side*dx/len*.19
   center.y+=h*.5-.22
   const size=v(.48,h+.44,Math.hypot(len,dy)+.14)
   const cy=Math.cos(yaw/2),sy=Math.sin(yaw/2),cp=Math.cos(pitch/2),sp=Math.sin(pitch/2)
   // Keep the web upright on a grade: pitching a tall collider also
   // displaces its top edge along the road, exposing an end cap at the lip.
   const extent=over?v(.48,h+.44+Math.abs(dy),len+.16):size
   const rotation=over?{x:0,y:sy,z:0,w:cy}:{x:cy*sp,y:sy*cp,z:-sy*sp,w:cy*cp}
   f.solids!.push({id:f.id+'/barrier/'+i+'/'+side,kind:'wall',family:'facade',p:center,size:extent,q:rotation})
   if(over){
    // Open guardrail: parapet, two structural rails and uprights.
    const trim=(rise:number,w:number,height:number,color:number)=>{
     f.boxes!.push({p:{...center,y:center.y-h/2+.22+rise},size:v(w,height,size.z),yaw,pitch,color})
    }
    trim(.13,.48,.35,0x9c8d79)
    trim(.48,.13,.117,0x38575a)
    trim(.86,.19,.16,0xb54d30)
    trim(1.11,.22,.085,0xf9bc65)
    f.boxes!.push({p:{...edge,y:edge.y+.52},size:v(.23,1.29,.23),yaw,color:0x254755})
    continue
   }
   f.boxes!.push({p:center,size,yaw,pitch,color:p.shop?0x968478:0xb2a391})
   if(!p.shop)f.boxes!.push({p:{...center,y:center.y+h*.5+.195},size:v(.57,.135,size.z),yaw,pitch,color:i%5?0xe6dac5:color[f.branch]})
  }
  const merge=f.id.endsWith('-spur')&&p.s>f.sections.at(-1)!.s-65
  if(!island&&!merge&&(f.type==='main'||f.type==='cut'||f.type==='out')){
   if(Math.floor(p.s/5)%2===0)lines(stripe,i,0,0,.15)
   if((p.curb??p.drive/2)>=7.5)for(const sign of [-1,1])if(i%3===0)lines(paint,i,p.drive*sign*.25,q.drive*sign*.25,.1)
  }
  if(f.launch&&p.p===f.launch){
   for(let j=-2;j<=2;j++)lines(paint,i,j*1.12,j*1.12,.55,0,.20,.042)
  }
 }
 if(road.points.length)f.solids!.unshift({id:f.id+'/deck',kind:'road',family:'ribbon',p:v(0,0,0),q:{x:0,y:0,z:0,w:1},size:v(1,1,1),points:road.points,surface:skin})
 f.decks=f.decks.filter(d=>d.points.length)
}
