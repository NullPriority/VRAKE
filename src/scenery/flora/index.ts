import * as T from 'three/webgpu'
import {height,v} from '../../world/streets'
import {generator} from '../../art/world/kit'
import {Ribbon} from '../../art/world/ribbon'
import type {Track,V} from '../../contracts'
import {foliage} from './atlas'
import {coastWidth} from '../endless'
import {isReserved} from '../../urban/art/parcels'
import {spacing,streetPoint,type EndlessStage,type EndlessPiece} from '../../world/endless'
import {cypress,pine,bunch,undergrowth,spruce} from './plant'
export {foliage} from './atlas'

/** Same grid cuts and interpolation as the streaming road owner. The
 * translated shoreline has ten graded spans and each link has a centre row. */
export function stagePlant(m:EndlessPiece,k:number,f:number,offset:number,originX=0){
 const anchor=(i:number,t:number)=>{
  const a=streetPoint(m,t,k*(m.widthA+(m.widthB-m.widthA)*t)*.5,-.165)
  const d=(coastWidth-k*(a.x-originX))*(i*.1)**2
  a.x+=k*d
  a.y+=Math.min(1,d/10)*(.69+.42*Math.cos(.136*a.z+d*.24)+.21*Math.sin(.35*a.z))
  a.y-=Math.max(0,d-38)*.113
  return a
 }
 const row=f<.5?0:.5,t=(f-row)*2
 const start=anchor(0,row),end=anchor(0,row+.5)
 const width=coastWidth-k*(start.x+(end.x-start.x)*t-originX)
 const i=Math.min(9,Math.floor(Math.sqrt(offset/width)*10))
 const a=anchor(i,row),b=anchor(i+1,row),c=anchor(i+1,row+.5),d=anchor(i,row+.5)
 const u=(100*offset/width-i*i)/(2*i+1)
 const cc=k<0?Math.max(0,u+t-1):Math.min(u,t)
 const bb=u-cc,dd=t-cc,aa=1-dd-u
 const sum=(name:keyof V)=>aa*a[name]+bb*b[name]+cc*c[name]+dd*d[name]
 return v(sum('x'),sum('y'),sum('z'))
}

/** Created per stage so old vegetation is released with its geometry. */
export function gardenJobs(stage:EndlessStage,root:T.Group){
 const plants=new Ribbon()
 const r=generator(0x6f41+stage.index*12489)
 const centres=new Map(stage.pieces.filter(m=>m.branch==='fast').map(m=>[m.station,m.a.x]))
 const courts=new Set<string>()
 for(const m of stage.pieces)if(m.plaza)for(const ds of [-6,0,6])courts.add(m.branch+'/'+(m.station+ds))
 const jobs:(()=>void)[]=[]
 for(let i=0;i<stage.pieces.length;i+=48)jobs.push(()=>{
  for(const m of stage.pieces.slice(i,i+48)){
   if(m.kind==='launch'||m.shortcut||m.plaza||m.branch==='fast'||courts.has(m.branch+'/'+m.station))continue
   if(m.station<12||m.endStation>spacing-38)continue
   // The valley centre is no longer the road centre. A whole fork can
   // start on the same side, with only its two outside verges plantable.
   const axis=centres.get(m.station)
   const sides=axis===undefined?[-1,1]:[Math.sign(m.a.x-axis)]
   for(const k of sides){
    const plant=(u:number,offset:number)=>stagePlant(m,k,u,offset,stage.pickup.x)
    const centre=plant(.5,4.7)
    if(isReserved(stage,centre.x,centre.z,5.5))continue
    if(r()<.19){
     const p=plant(.5,7.42)
     if(stage.theme==='snow')spruce(plants,p,r,4.8+4.3*r())
     else if(r()<.48)cypress(plants,p,r,3.8+3.67*r())
     else pine(plants,p,r,4.34+r()*1.95)
    }
    for(let i=0;i<2;i++)undergrowth(plants,plant((i+r())/2,3.96+.58*r()),r,1.07+.65*r(),i%2===0)
    for(let i=0;i<3;i++)bunch(plants,plant(r(),2.11+.72*r()),r,.54+.696*r(),8+Math.floor(r()*7))
   }
  }
 })
 jobs.push(()=>{
  const spray=plants.mesh('Stage '+stage.index+' · maritime windbreak',foliage(stage.theme),true)
  if(spray)root.add(spray)
 })
 return jobs
}
export function corridorGardens(stage:EndlessStage,root:T.Group){
 for(const job of gardenJobs(stage,root))job()
}
export function fareGardens(track:Track,root:T.Group){
 if(track.mode!=='fare')return
 const beds=new Ribbon(),leaves=new Ribbon(),r=generator(391681)
 function garden(p:V,facing:number,length:number,width:number,maxHeight:number){
  const horizontal=Math.abs(facing)===1
  const pos=(x:number,d:number,y=0)=>{
   const pt=horizontal?v(p.x+x,p.y,p.z+facing*d):v(p.x+facing*.5*d,p.y,p.z+x)
   pt.y=height(pt.z)+.216+y
   return pt
  }
  // The top follows the same Lowerworks grades as the adjoining street.
  // Retaining foundations run below the low-tide datum at the water side.
  const n=Math.ceil(length*.52)
  const at=(u:number)=>(u-.5)*length
  beds.grid(n,2,(u,w)=>[pos(at(u),width*w),u,w,w===.5?0x72783b:0x57482e])
  for(const d of [0,width])beds.grid(n,2,(u,w)=>{
   const q=pos(at(u),d)
   q.y=w===0?-1:w===.5?q.y-.27:q.y+.094
   return [q,u,w,[0x4b5960,0xb77d56,0xe3c498][2*w]]
  })
  for(const k of [-1,1])beds.grid(1,1,(u,w)=>{
   const q=pos(.5*k*length,u*width)
   q.y=w?q.y+.094:-1
   return [q,u,w,w?0xb68d66:0x494d4f]
  })
  for(let j=0;j<n;j++){
   const x=at((j+.5)/n)
   if((j===1||j%4===3)&&maxHeight>3){
    const pt=pos(x,width*(horizontal?.78:.953))
    const h=maxHeight*(.71+r()*.29)
    if(!horizontal&&maxHeight>6&&r()<.43)pine(leaves,pt,r,h*.83)
    else cypress(leaves,pt,r,h)
   }
   undergrowth(leaves,pos(x,.69*width),r,1.22+.52*r(),j%3!==0)
   for(let i=0;i<4;i++)bunch(leaves,pos(x+.83*(r()-.5),.92+r()*.54),r,.69+.44*r(),10+(i+j)%5)
  }
 }
 for(const side of [-1,1]){
  const x=side<0?-23.48:187.48
  for(const [z,length] of [[.5,39],[-41,33.8],[-71,25.8],[-101,33.8],[-141,43]])garden(v(x,height(z),z),side*2,length,2.66,side>0?7.47:6.2)
 }
 for(const [x,w] of [[-10,18],[56,34],[99,36],[172,19]])garden(v(x,12,23.44),1,w,2.27,5.4)
 for(const [x,w] of [[32,20],[78,26],[113,15],[176,14]])garden(v(x,4,-165.45),-1,w,1.89,2.2)
 const a=beds.mesh('Lowerworks · terraced beds',new T.MeshStandardNodeMaterial({side:T.DoubleSide,vertexColors:true,roughness:.87}),true)
 const b=leaves.mesh('Lowerworks · cypress walks',foliage(),true)
 if(a&&b)root.add(a,b)
}
