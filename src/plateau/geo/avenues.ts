import type {PlateauRoad,Section} from '../geometry'
import type {V} from '../../contracts'
import {offset,lip} from './ribbon'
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


/** Planting beds break up the former 90 m expanses of asphalt. The
 * turn-in ends stay rounded and flush so a driver can clip the nose. */
export function blocks(f:PlateauRoad,seed:number,index:number,city:boolean){
 const rows=f.sections,open=f.type==='start',plaza=open||f.type==='finish'
 function bed(i:number,side:number,k:number,w:number,d:number,tree:boolean){
  const p=rows[i],lane=offset(p,k),yaw=Math.atan2(p.right.z,p.right.x)
  const at=(y:number,x=0):V=>({x:lane.x+x*Math.cos(yaw),y:lane.y+y,z:lane.z+x*Math.sin(yaw)})
  const solid=(tag:string,center:V,width:number,height:number,depth:number)=>{
   f.solids!.push({id:f.id+'/block/'+i+'/'+side+'/'+tag,kind:'wall',family:'facade',p:center,size:{x:width,y:height,z:depth},q:{x:0,y:-Math.sin(.5*yaw),z:0,w:Math.cos(.5*yaw)}})
  }
  const box=(h:number,width:number,height:number,depth:number,color:number,x=0,angle=0)=>{
   f.boxes!.push({p:at(h,x),size:{x:width,y:height,z:depth},color,yaw:yaw+angle})
  }
  solid('bed',at(.29),w,.79,d)
  box(.215,w,.58,d,0x9b8776)
  box(.54,w+.046,.115,d+.046,0xf6ddac)
  box(.82,w-.21,.49,d-.28,0x47764c)
  box(1.025,w-.33,.13,d-.42,0x73984e)
  if(!tree)return
  solid('trunk',at(2.03),.31,3.1,.31)
  box(2,.32,3.55,.31,0x63513a)
  // Canopies and branches are built with the streetscape material.
  ;(f.plantings??=[]).push({p:lane,yaw,side})
 }
 if(plaza){
  const paving={role:'concrete' as const,visualOnly:true,color:0xc5b89c,points:[] as V[]}
  const stripe={role:'paint' as const,visualOnly:true,color:0xffd064,points:[] as V[]}
  for(const side of [-1,1]){
   const breadth=4.6+((seed+index*7+side+3)%4)*.67
   function edge(p:Section){
    const a=open?ramp((p.s-32)/73):1-ramp(p.s/67)
    return {x:side*15*a,w:breadth*ramp((a-.56)/.36),apron:(9.2-breadth)*ramp((a-.91)/.09)}
   }
   for(let i=0;i<rows.length-1;i++){
    const p=rows[i],q=rows[i+1],a=edge(p),b=edge(q)
    if(a.w+b.w<.01)continue
    const panel=(arr:V[],l:number,r:number,h:number)=>{
     const x=offset(p,a.x+(a.w+a.apron)*l,h),y=offset(p,a.x+(a.w+a.apron)*r,h),z=offset(q,b.x+(b.w+b.apron)*l,h),t=offset(q,b.x+(b.w+b.apron)*r,h)
     arr.push(x,y,z,y,t,z)
    }
    panel(paving.points,-1,1,.082);panel(stripe.points,-1,-.95,.092);panel(stripe.points,.95,1,.092)
    if(a.w>=4&&i%3===1)bed(i,side,a.x,Math.min(6.8,a.w*1.25),6.1,true)
   }
  }
  f.decks.push(paving,stripe)
 }
 // Keep recovery room for braking and wider slides on loose surfaces.
 if(!city||(f.type!=='main'&&f.type!=='out'))return
 for(const side of [-1,1]){
  let until=0
  for(let i=3;i<rows.length-3;i++){
   const p=rows[i]
   // Both blue streets use the wide apron to change lanes at speed.
   // Keep a full return curve beyond each fork free of planter noses.
   if((f.id.endsWith('/blue-out')&&p.s<72)||(f.id.endsWith('/blue-in')&&rows.at(-1)!.s-p.s<72))continue
   if(p.s<until||p.s<22||rows.at(-1)!.s-p.s<20||p.width>22||p.width<14)continue
   if(rows.slice(i-3,i+4).some(a=>a.median||!a.leftWall||!a.rightWall||side*(a.apex??0)>.08))continue
   if(p.width/2-lip(p,side)<3.65)continue
   const n=Math.floor((seed*13+index*27+i*71+side*31+p.s)*.73)
   if(n%4!==0)continue
   bed(i,side,side*(p.width/2-.99),1.36,2.8,n%12===0)
   until=p.s+20+(n%17)
  }
 }
}
