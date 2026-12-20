import {v,location,point,type Streets} from '../world/streets'
import {grove,villa} from './architecture'
import {basis,District,choose,type RNG} from './mesh'
import type {V} from '../contracts'

const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(a:number,b:number,x:number)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const relief=(x:number,z:number)=>.55*Math.sin(x*.091+z*.061)+.21*Math.sin(x*.32-z*.181)+.12*Math.cos(x*.62+z*.71)+.06*Math.sin(x*1.12+z*.98)
export function uplands(t:Streets,d:District,r:RNG){
 const fare=t.mode==='fare'
 function terrain(x:number,z:number){
  const loc=location(t,v(x,0,z))
  const base=loc.l.a.y+(loc.l.b.y-loc.l.a.y)*loc.along/loc.l.length
  const range=Math.sqrt(loc.residual)
  const bank=relief(x,z)
  const coast=fare?62:48+base*.77+16*Math.cos(x*.019+z*.031)+8*bank
  const crest=smooth(13,39,range)
  const ridge=fare?16*smooth(3,54,z):Math.max(0,-x)*.6
  let y=base+(ridge+bank*6)*crest-1.65
  y-=smooth(coast*.39,coast,range)*(base+ridge+16)
  // The road's own skirt and retaining walls own the first 19 metres.
  // Drop the inner edge to keep the terrain out of both sight and collision.
  y-=fare?5*(1-smooth(0,14,range)):15*(1-smooth(11,24,range))
  if(fare&&z< -167)y-=12
  if(!fare&&z>18)y-=45*smooth(18,70,z)
  return {p:v(x,y,z),range}
 }
 const minX=-155,maxX=fare?286:797,minZ=fare?-270:-658,maxZ=fare?137:146
 const step=7.2
 let last:V[]=[]
 for(let z=minZ;z<maxZ;z+=step){
  const row:V[]=[]
  for(let x=minX;x<maxX;x+=step){
   const p=terrain(x+(r()-.5)*3.8,z+(r()-.5)*3.8).p
   row.push(p)
   const prev=row.length-2
   if(prev<0||!last.length)continue
   const a=last[prev],b=last[prev+1],c=row[prev]
   if(Math.max(a.y,b.y,c.y,p.y)<-.65)continue
   const grade=Math.max(a.y,b.y,c.y,p.y)-Math.min(a.y,b.y,c.y,p.y)
   const rock=grade>4.6
   const color=rock?choose(r,[0xa9a797,0xc9bea8,0xe0c4ab,0xc0b49a,0xaca9a0]):choose(r,[0x778d45,0x75884a,0x637b42,0x839759,0x89a053])
   d.quad(a,b,p,c,color,11,.75)
   if(!rock&&p.y>2&&r()<.58){
    const w=3+r()*6
    d.fronds(p,w,w*1.14,r()*5,choose(r,[0x91b948,0x7a9c54,0xb5b946]),12,2)
   }
  }
  last=row
 }
 // Small plaster settlements cluster on the intervening terraces,
 // preserving the water sight lines between neighborhoods.
 for(let x=minX+13;x<maxX;x+=17)for(let z=minZ;z<maxZ;z+=15.4){
  const f=terrain(x+r()*3,z+r()*3)
  if(f.range<35||f.p.y<5||r()<.32||(!fare&&x>42&&z> -103))continue
  const h=.13*Math.sin(x*.031+z*.028)
  const p=f.p
  p.y-=1.9
  if(r()<.28){
   grove(d,p,r,1.48,true)
   continue
  }
  const w=9+r()*4.5,k=7+r()*4
  d.block(basis(p,h),0,-7,0,w+1,14,k+1,0xbeaa96,10)
  villa(d,p,h,r,w,k,1+Math.floor(r()*3))
 }
}

// Irregular strata: the barren rock sections of a cliff are steep and
// vertically striated, while shallower slopes catch vegetation.
export function islet(d:District,x:number,z:number,w:number,h:number,depth:number,r:RNG,detail=false){
 const phases=Array.from({length:6},()=>r()*6.28)
 const n=detail?44:23
 const rings=[[-.048,1.1],[.046,1],[.13,.94],[.22,.86],[.29,.83],[.39,.7],[.48,.64],[.61,.6],[.67,.57],[.75,.43],[.88,.32],[.932,.18],[1,.029]]
 let last:V[]=[]
 for(let j=0;j<rings.length;j++){
  const [f,scale]=rings[j]
  const row:V[]=[]
  for(let i=0;i<n;i++){
   const a=Math.PI*2*i/n
   const ridges=Math.sin(a*4+phases[0])*.11+Math.cos(a*8+phases[2])*.076+Math.cos(a*13+phases[1])*.08
   const radius=scale*(1+ridges+.125*(r()-.5))
   const level=f<=0?f:f+(.065*(r()-.5)+.2*Math.sin(2*a+phases[3])+.128*Math.sin(a*5+phases[4]))*Math.sin(Math.PI*f)
   row.push(v(x+w*(Math.sin(a)*radius+.26*Math.sin(phases[0])*f),h*level,z+depth*(Math.cos(a)*radius+.28*Math.cos(phases[3])*f)))
  }
  for(let i=0;i<n;i++){
   const k=(i+1)%n
   if(j===0)continue
   const low=last[i],high=row[i]
   const cliff=j===2||j===3||j===6||j===7||j===10
   const stone=choose(r,[0xaa9688,0x677783,0x748381,0x8b7f76,0x938a7a,0x627586])
   const tint=cliff?stone:choose(r,[0x69793c,0x375340,0x4d613c,0x678444,0x395246])
   d.quad(low,high,row[k],last[k],tint,11,.68)
   if(j===1){
    d.quad(v(x+1.046*(low.x-x),.12,z+1.046*(low.z-z)),v(low.x,.12,low.z),v(last[k].x,.12,last[k].z),v(x+1.046*(last[k].x-x),.12,z+1.046*(last[k].z-z)),0xbbf2df)
   }
   if(j===rings.length-1)d.tri(high,row[k],v(x+w*.26*Math.sin(phases[0]),h,z+depth*.28*Math.cos(phases[3])),0x8c9b51)
   if(!cliff&&j>1&&r()<.48){
    const size=detail?6+r()*12:10+r()*16
    d.fronds(high,size,size*.8,r()*Math.PI,choose(r,[0x779950,0xabce76,0xd7dbac]),12,2)
    if(detail&&j<6&&r()<.28){
     const perch=point(high,0,0,0,-2.1),angle=-aAngle(x,z,high)
     const support=basis(perch,angle)
     d.block(support,0,-perch.y*.5,0,8.4,perch.y+.1,7.42,0xa89f89,11,.6)
     villa(d,perch,angle,r,8,7,1+r())
    }
   }
  }
  last=row
 }
}
function aAngle(x:number,z:number,p:V){return Math.atan2(p.x-x,p.z-z)}

export function mountains(d:District,t:Streets,r:RNG){
 const fare=t.mode==='fare'
 const ox=fare?70:350,oz=fare?-71:-228
 for(let i=0;i<16;i++){
  const a=(i+.14)*Math.PI/8
  islet(d,ox+Math.cos(a)*(fare?645:932),oz+Math.sin(a)*(fare?572:720),101+r()*142,(fare?.37:.65)*(135+r()*197),115+r()*107,r)
 }
 const coastline=fare?
  [[-226,-246,114,87,94],[243,-430,136,88,84],[378,-118,113,71,109],[145,226,95,104,100],[-122,70,73,79,98]]:
  [[-238,-232,123,185,180],[-128,-535,160,180,118],[225,-674,123,159,121],[296,245,165,190,140],
   [502,-73,95,110,63],[697,27,122,143,138],[926,-235,100,138,112],[595,-686,178,151,81],
   [89,228,126,222,91],[866,-572,101,104,113],[383,-529,83,117,87]]
 for(const [x,z,w,h,k] of coastline)islet(d,x,z,w,h*(fare?.86:x>405?.46:.81),k,r,true)
}
