import type {PlateauRoad,Section} from '../geometry'
import type {V,DistrictTheme} from '../../contracts'
import {offset} from './ribbon'
const ramp=(n:number)=>{const a=Math.min(1,Math.max(0,n));return a*a*(3-2*a)}

/** Traffic includes clearance beyond the running lane. A swept inner
 * shoulder only opens on sustained bends between uninterrupted curbs. */
export function alignStreets(roads:PlateauRoad[],seed:number,index:number){
 let state=Math.imul((seed+1)^(index*2741),0x45d9f3b)
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 for(const f of roads){
  if(f.type==='start'||f.type==='finish'){
   for(const p of f.sections){
    const gap=f.type==='start'?ramp((p.s-32)/73):1-ramp(p.s/67)
    p.curb=Math.min(p.width/2-1,30*gap+8.4-2.6*gap)
   }
   continue
  }
  if(f.type!=='main'&&f.type!=='out'&&f.type!=='cross')continue
  const a=f.sections,last=a.at(-1)!.s
  const half=(f.branch==='fast'?3.33:f.branch==='safe'?3.67:3.46)+rand()*.41
  const turns=a.map((p,i)=>{
   const q=a[Math.min(a.length-1,i+1)],k=p.right,l=q.right
   const pinch=ramp((Math.min(p.s,last-p.s)-3)/14)*ramp((p.width-10)/4)
   p.curb=p.drive/2+(half+.24*Math.cos(p.s*.041+index)-p.drive/2)*pinch
   if(f.type==='out')p.curb+= (8.4-p.curb)*(1-ramp(Math.min(p.s,last-p.s)/23))
   if(f.type==='main'&&p.width>26&&Math.min(p.s,last-p.s)<14)p.curb=Math.min(p.curb,5.8)
   if(p.median)p.curb=Math.max(p.curb,4.22)
   return Math.atan2(k.x*l.z-k.z*l.x,k.x*l.x+k.z*l.z)
  })
  let start=-1,turn=0
  const finish=(end:number)=>{
   if(start<0)return
   const length=a[end].s-a[start].s,side=Math.sign(turn)
   if(length>13&&Math.abs(turn)>.40){
    const centre=a[start].s+(.44+.12*rand())*length
    const radius=Math.min(49,Math.max(17,length*(.53+.14*rand())))
    const depth=2.55+rand()*1.56
    for(const p of a){
     if(p.width>25||p.median||!p.leftWall||!p.rightWall||Math.min(p.s,last-p.s)<13)continue
     const t=1-Math.abs(p.s-centre)/radius
     if(t<=0)continue
     const delta=side*Math.max(0,Math.min(depth,p.width/2-p.curb!-1.05))*ramp(t*1.75)
     if(Math.abs(delta)>Math.abs(p.apex??0))p.apex=delta
    }
   }
   start=-1;turn=0
  }
  for(let i=0;i<a.length-1;i++){
   const p=a[i],k=turns[i]
   const stop=p.width>25||!p.leftWall||!p.rightWall||!!p.median||Math.abs(k)<.008*(a[i+1].s-p.s)
   if(stop||k*turn<0)finish(i)
   if(stop)continue
   if(start<0)start=i
   turn+=k
  }
  finish(a.length-1)
  for(const order of [a,[...a].reverse()]){
   let prior:Section|undefined
   for(const p of order){
    if(prior&&p.apex){
     const prev=p.apex*(prior.apex??0)>0?Math.abs(prior.apex!):0
     p.apex=Math.sign(p.apex)*Math.min(prev+.29*Math.abs(p.s-prior.s),Math.abs(p.apex))
    }
    prior=p
   }
  }
 }
}


/** Mountable refuge beds run out to road level at their tips.
 * Trees remain breakaway props rather than rigid collision boxes. */
export function blocks(f:PlateauRoad,seed:number,index:number,theme:DistrictTheme='city'){
 const rows=f.sections,open=f.type==='start'
 const junction=f.junction
 if(junction){
  const high=theme==='city'?.174:.132
  const split=junction.offsets.length===2
  const progress=(p:Section)=>ramp(1-(junction.start?p.s:rows.at(-1)!.s-p.s)/junction.run)
  const contact=f.decks.find(d=>d.role==='paving'&&!d.visualOnly)!
  const paving={role:'concrete' as const,visualOnly:true,color:0xc5b89c,points:[] as V[]}
  const stripe={role:'paint' as const,visualOnly:true,color:0xffd064,points:[] as V[]}
  if(split){
   for(let i=0;i<rows.length-1;i++){
    const p=rows[i],q=rows[i+1],a=progress(p),b=progress(q)
    if(Math.max(a,b)===0||Math.floor(p.s/5)%2!==0)continue
    for(const x of junction.offsets){
     if(a<.09&&b<.09&&x>0)continue
     const l=offset(p,a*x-.075,.032),r=offset(p,a*x+.075,.032)
     const u=offset(q,b*x-.075,.032),v=offset(q,b*x+.075,.032)
     stripe.points.push(l,r,u,r,v,u)
    }
   }
  }
  for(const side of (split?[0]:[-1,1])){
   const breadth=4.6+((seed+index*7+side+3)%4)*.67
   const lanePitch=junction.offsets[1]-junction.offsets[0]
   const islandHalf=lanePitch*.5-junction.half
   function edge(p:Section){
    if(split)return {x:0,w:islandHalf*ramp((progress(p)-.47)/.53),apron:0}
    const a=open?ramp((p.s-32)/73):1-ramp(p.s/67)
    return {x:side*lanePitch*.5*a,w:breadth*ramp((a-.56)/.36),apron:(islandHalf-breadth)*ramp((a-.91)/.09)}
   }
   for(let i=0;i<rows.length-1;i++){
    const p=rows[i],q=rows[i+1],a=edge(p),b=edge(q)
    if(a.w+b.w<.01)continue
    const section=(m:Section,e:ReturnType<typeof edge>,n:number,h:number)=>{
     const w=e.w+e.apron
     // Copy the child curb cross-section right up to the shared edge.
     const step=Math.abs(n),scale=Math.min(1,w/.9)
     const inset=step===1?.36:step===2?.16:0
     const height=step===1?1:step===2?.65:0
     return offset(m,e.x+Math.sign(n)*(w-scale*inset),h+height*high*ramp(w/2))
    }
    for(const [l,r] of [[-3,-2],[-2,-1],[-1,1],[1,2],[2,3]]){
     const face=(arr:V[],h:number)=>{
      const x=section(p,a,l,h),y=section(p,a,r,h),z=section(q,b,l,h),t=section(q,b,r,h)
      if(a.w>0)arr.push(x,y,z)
      if(b.w>0)arr.push(y,t,z)
     }
     face(contact.points,0)
     face(l===-1?paving.points:stripe.points,.018)
    }
    if(split&&theme==='city'&&a.w>2&&b.w>2){
     const garden=(m:Section,w:number,k:number)=>offset(m,k*(w-1.6),high+.032)
     f.lawns!.push([garden(p,a.w,-1),garden(p,a.w,1),garden(q,b.w,-1),garden(q,b.w,1),a.w<3.5||i===0,b.w<3.5||i===rows.length-2])
    }
    if(!split&&a.w>=4&&i%3===1){
     f.plantings??=[]
     f.plantings.push({p:offset(p,a.x,high+.018),side})
    }
   }
  }
  f.decks.push(paving,stripe)
 }
}
