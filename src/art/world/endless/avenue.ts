import {walkDepth,streetPoint,spacing,type EndlessPiece,type EndlessStage} from '../../../world/endless'
import {mix,point,v} from '../../../world/streets'
import {dark,lerp,Ribbon} from '../ribbon'
import {batches,grouped} from '../modules/piece'
import type {Streetscape} from '../modules/surfacing'
import {Batch,iron,amber,navy,teal,ivory} from '../kit'
import {local} from '../../../trackside/mesh'
import {coastWidth} from '../../../scenery/endless'
import {launchSupports} from '../../../trackside/launch'
import * as T from 'three/webgpu'
import {joins,type Profile} from './joins'
import {District} from '../../../scenery/mesh'
import {crossPaint,crossWall} from './crossings'
import {alleyIsland,alleyPaving} from './alley'
import {shopHouse,sidewalk} from './blocks'

const tint={safe:0x319eff,fast:0xff3944,stunt:0xffd22a,shared:0xcbb782}
const white=0xede3d1
const bias=.002
type Layers=ReturnType<typeof batches>

/** Four affine triangles share each W/S hinge with the collisions.
 * Fractional width is necessary where one street fans into three. */
export function project(m:EndlessPiece){
 const cuts=[-.5,0,.5].map(u=>[streetPoint(m,0,u*m.widthA),streetPoint(m,1,u*m.widthB)])
 return (u:number,f:number,y=0)=>{
  const j=u<.5?0:1,a=u*2-j
  const [p,q]=cuts[j],[r,s]=cuts[j+1]
  const A=1-Math.max(a,f),B=Math.max(f-a,0),C=Math.max(a-f,0),D=Math.min(a,f)
  return v(p.x*A+q.x*B+r.x*C+s.x*D,p.y*A+q.y*B+r.y*C+s.y*D+y,p.z*A+q.z*B+r.z*C+s.z*D)
 }
}

function paving(m:EndlessPiece,b:Layers,soil:Ribbon,profile:Profile,normals:number[],lip?:EndlessPiece,detour=false,shops?:Set<string>){
 const sample=project(m)
 const isJump=m.kind==='launch'
 const ribbon=m.shortcut?soil:b.asphalt
 const tone=m.branch==='stunt'?0xe8d5bc:m.branch==='fast'?0xfce3cd:0xffffff
 const len=m.endStation-m.station
 for(const k of [0,1]){
  ribbon.grid(2,2,(u,f)=>{
   const a=(k+u)/2,p=sample(a,f,bias)
   if(!m.shortcut)profile.normal(a,f,normals)
   return [p,p.x,-p.z,tone]
  })
 }
 const stripe=(x:number,width:number,a:number,c:number,color:number,dy=.016,skew=0)=>{
  const steps=Math.ceil((c-a)*(Math.abs(m.bankB-m.bankA)>.008?6:4))
  b.paint.grid(1,steps,(u,w)=>{
   const f=lerp(a,c,w)
   const p=profile.trim(x,f,width*(u-.5)+skew*(w-.5),dy)
   return [p,p.x,-p.z,color]
  })
 }
 if(m.crossing)return
 if(m.plaza){
  if(m.alley)alleyPaving(b,m,m.alley)
  if(!m.leftWall&&!m.rightWall)return
  const side=m.plaza
  const narrow=Math.min(m.widthA,m.widthB)
  // A line traces the actual gutter even when a corner fans out.
  if(narrow-walkDepth(narrow)>.72){
   const line=(a:number,c:number,offset:number,width:number,color:number)=>{
    b.paint.grid(1,4,(u,f)=>{
     const t=lerp(a,c,f),w=lerp(m.widthA,m.widthB,t)
     const p=streetPoint(m,t,side*(w*.5-walkDepth(w)-offset-width*u),.025)
     return [p,p.x,-p.z,color]
    })
   }
   line(.033,.967,.24,.09,white)
   if(detour&&m.station%18===0)line(.38,.59,.44,.18,0xd6b481)
  }
  return
 }
 for(const side of [-1,1]){
  const edge=side<0?.0:1
  const sign=-side
  const wall=side<0?m.leftWall:m.rightWall
  if(wall&&!isJump){
   b.concrete.grid(1,1,(u,f)=>{
    const p=sample(edge,f,.001-u*1.37)
    return [p,f*len,u,0x67584d]
   })
  }
  if(m.shortcut){
   if(wall&&m.width>.68)stripe(edge+.08*sign,.13,.11,.54,0xeab65b,.024)
   continue
  }
  // Broken curbside lines continue up the crest. Only a short run
  // of amber thermoplastic marks the exposed edges of the high street.
  const flanked=shops?.has(m.branch+'/'+side+'/'+m.station)
  if(isJump||flanked||!wall){
   stripe(edge+.045*sign,.13,.09,.53,white,.023)
   if(isJump)stripe(edge+.19*sign/m.width,.16,.04,.95,0xe0a24b,.022)
  }else stripe(edge+.045*sign,.14,0,1,white,.023)
  if(m.branch==='fast'&&wall)stripe(.5+side/6,.117,.095,.598,0xe8ddc8)
  if(m.branch==='stunt'&&m.station>=90)stripe(.5+side*.187,.119,.062,.497,0xede1cb)
  if(m.branch==='safe'&&m.station>=90)stripe(.5+side*.228,.124,.095,.598,0xded5c0)
  if(m.branch==='shared'&&m.station>=12&&m.station<30)stripe(.5+side*.1667,.112,.11,.64,white)
 }
 if(lip){
  // A panelled retaining wall closes the cut, capped with a shallow
  // coping and a tar joint at the last strip of pavement.
  const face=(u:number,t:number,z:number)=>{
   const low=streetPoint(lip,1,(u-.5)*lip.widthB,-.18)
   const high=streetPoint(m,1,(u-.5)*m.widthB,bias)
   const p=mix(low,high,t)
   p.z-=z
   return p
  }
  b.concrete.grid(1,1,(u,t)=>[face(u,t,0),u,t,0x645949])
  const n=Math.ceil(m.widthB/2.55)
  for(let j=0;j<n;j++){
   b.concrete.grid(1,1,(u,t)=>[face((j+.006+u*.988)/n,t*.94,.012),u,t,j%2?0xad9880:0xb6a48e])
  }
  b.concrete.grid(1,1,(u,t)=>[face(u,.94+t*.06,.019),u,t,0xdbcab3])
  stripe(.5,m.widthB-.24,.953,.976,0x514940,.015)
  for(const side of [-1,1])for(const x of [.49,.421,.352]){
   stripe(.5+side*x,.139,.862,.91,0xffc557,.024)
  }
 }
 if(m.branch==='shared'){
  if(m.station===12)for(let i=0;i<18;i++){
   stripe(.099+i*.047,.386,.21,.38,white,.012)
  }
  if(m.station===0)for(const s of [-1,1]){
   for(let i=0;i<7;i++)stripe(.5+s*.393,.172,.043*i,.043*i+.031,0xba904e,.02,s*.312)
  }
 }
}

/** A conservative 4 m height field keeps the soil beneath the lowest
 * infrastructure deck, even where two streets pass at different heights.
 * The visual surface is independent of Rapier and has no traction effect. */
export function terrainCut(stage:EndlessStage){
 const heights=new Map<number,number>()
 const {pickup}=stage
 const cell=4
 const X=(x:number)=>Math.floor((x-pickup.x)/cell)
 const Z=(z:number)=>Math.floor((z-pickup.z)/cell)
 const key=(x:number,z:number)=>z*1024+x
 for(const feature of stage.features??[])for(const deck of feature.decks){
  if(deck.visualOnly||deck.role==='wall'||deck.role==='paint')continue
  const points=deck.points
  for(let i=0;i+2<points.length;i+=3){
   const a=points[i],b=points[i+1],c=points[i+2]
   const left=X(Math.min(a.x,b.x,c.x)),right=X(Math.max(a.x,b.x,c.x))
   const low=Z(Math.min(a.z,b.z,c.z)),high=Z(Math.max(a.z,b.z,c.z))
   const y=Math.min(a.y,b.y,c.y)-.28
   // One vertex halo covers an interpolated 3 m cell on the straight.
   // Two cells laterally also cover the skew at winding corners.
   for(let j=low-1;j<=high+1;j++)for(let k=left-2;k<=right+2;k++){
    const id=key(k,j)
    if((heights.get(id)??Infinity)>y)heights.set(id,y)
   }
  }
 }
 return (p:ReturnType<typeof v>)=>{
  const cut=heights.get(key(X(p.x),Z(p.z)))
  if(cut!==undefined)p.y=Math.min(p.y,cut)
  return p
 }
}
function landforms(stage:EndlessStage,soil:Ribbon,cut:ReturnType<typeof terrainCut>,masonry:Ribbon){
 const first=soil.index.length
 const rows=new Map<number,EndlessPiece[]>()
 for(const m of stage.pieces)if(m.kind!=='launch'){
  if(!rows.has(m.station))rows.set(m.station,[])
  rows.get(m.station)!.push(m)
 }
 for(const pieces of rows.values()){
  pieces.sort((a,b)=>a.a.x-b.a.x)
  const side=(m:EndlessPiece,f:number,k:number)=>streetPoint(m,f,k*lerp(m.widthA,m.widthB,f)*.5,-.165)
  for(let j=1;j<pieces.length;j++){
   const a=pieces[j-1],b=pieces[j]
   if(a.a.x+a.widthA*.5>=b.a.x-b.widthA*.5-.001&&a.b.x+a.widthB*.5>=b.b.x-b.widthB*.5-.001)continue
   // Snap both ends of neighboring rows to the same X lattice. Variable
   // span counts otherwise leave daylight cracks at deep retaining cuts.
   const x0=3*Math.floor(Math.min(side(a,0,1).x,side(a,1,1).x)/3)
   const count=Math.max(1,Math.ceil((Math.max(side(b,0,-1).x,side(b,1,-1).x)-x0)/3))
   soil.grid(count,2,(u,f)=>{
    const left=side(a,f,1),right=side(b,f,-1)
    const x=Math.min(right.x,Math.max(left.x,x0+3*Math.round(count*u)))
    const phase=(x-left.x)/(right.x-left.x||1)
    const p=mix(left,right,phase)
    p.x=x;p.y-=.09*Math.sin(Math.PI*phase)
    return [cut(p),p.x,-p.z,dark(.87+.11*Math.sin(Math.PI*phase))]
   })
  }
  for(const k of [-1,1]){
   const m=k<0?pieces[0]:pieces[pieces.length-1]
   const far=stage.pickup.x+k*coastWidth
   const count=Math.max(1,Math.ceil(Math.max(k*(far-side(m,0,k).x),k*(far-side(m,1,k).x))/3))
   soil.grid(count,2,(u,f)=>{
    const from=side(m,f,k)
    const d=Math.max(0,k*(far-from.x)-3*Math.round(count*(1-u)))
    const p=point(from,0,k*d)
    const crest=Math.min(1,d/10)
    p.y+=crest*(.69+.42*Math.cos(.136*p.z+d*.24)+.21*Math.sin(.35*p.z))
    p.y-=Math.min(32,Math.max(0,d-38)*.113)
    return [cut(p),p.x,-p.z,dark(.87+.1*crest)]
   },k===-1)
   soil.grid(4,2,(u,f)=>{
    const from=side(m,f,k)
    const d=coastWidth-k*(from.x-stage.pickup.x)
    const p=point(from,0,k*(d+u*1.74))
    const rise=.69+.42*Math.cos(.136*p.z+d*.24)+.21*Math.sin(.35*p.z)
    p.y+=rise-Math.min(32,Math.max(0,d-38)*.113)-u*85
    return [p,p.z,p.y,[0x957b58,0x795747,0x6e5441,0x725548,0x444242][Math.round(4*u)]]
   },k===-1)
  }
 }
 // A deep channel cut exposes a retaining wall. Project its texture
 // vertically rather than stretching the grass across a cliff face.
 let write=first
 const xyz=soil.pos
 const pointAt=(i:number)=>v(xyz[i],xyz[i+1],xyz[i+2])
 for(let n=first;n<soil.index.length;n+=3){
  const i=soil.index[n]*3,j=soil.index[n+1]*3,k=soil.index[n+2]*3
  const lo=Math.min(xyz[i+1],xyz[j+1],xyz[k+1]),hi=Math.max(xyz[i+1],xyz[j+1],xyz[k+1])
  if(hi-lo>1.75){
   const dx=xyz[j]-xyz[i],dy=xyz[j+1]-xyz[i+1],dz=xyz[j+2]-xyz[i+2]
   const ox=xyz[k]-xyz[i],oy=xyz[k+1]-xyz[i+1],oz=xyz[k+2]-xyz[i+2]
   if(Math.hypot(dy*oz-dz*oy,dx*oy-dy*ox)>Math.abs(dx*oz-dz*ox)*.72){
    const tone=(j:number)=>xyz[j+1]>lo+(hi-lo)*.58?0xaf9b83:0x706253
    masonry.tri(pointAt(i),pointAt(j),pointAt(k),tone(i),tone(j),tone(k))
    continue
   }
  }
  soil.index[write++]=i/3;soil.index[write++]=j/3;soil.index[write++]=k/3
 }
 soil.index.length=write
}

function shelter(b:Batch,stage:EndlessStage){
 const {curb}=stage
 const {piece:x}=b.local(curb)
 const accent=[0x146878,0xc75528,0x6b4265,0xc08c26][stage.index%4]
 // Curb plane is the intended waiting pose. Keep the path to the bay clear
 // by placing the bollards, spine and awning on the far side only.
 x(0,-.109,0,1.34,.218,1.79,0xcbb59c)
 for(let j=-2;j<=2;j++)x(-.612,-.061,j*.352,.12,.138,.343,j%2?ivory:amber)
 x(.533,1.3,0,.09,2.695,1.64,iron)
 for(const k of [-1,1]){
  x(.511,1.391,k*.823,.126,2.78,.118,navy)
  x(.118,2.488,k*.746,.095,.99,.082,iron,0,0,-.891)
  x(-.649,2.665,k*.744,.102,.101,.137,amber)
 }
 x(-.032,2.827,0,1.694,.194,2.181,accent)
 x(-.099,2.691,0,1.417,.056,1.814,navy)
 x(-.77,2.666,0,.06,.078,1.443,0xffbe52)
 x(.471,1.715,0,.13,1.026,.921,accent)
 x(.396,1.78,0,.035,.112,.512,ivory)
 x(.396,1.62,0,.035,.055,.573,teal)
}

/** Sweep the curb and two rail tubes in the same cut frame. Unlike
 * independent boxes, both halves of a joint end at the same X/Y/Z. */
function rail(b:Layers,m:EndlessPiece,side:number,profile:Profile){
 const {steps,points}=profile.edge(side)
 const cuts=Array.from({length:steps+1},(_,i)=>points(i/steps))
 const band=m.branch==='shared'?ivory:0xcbbba3
 const shell=(row:number[][],colors:number[])=>{
  for(let i=0;i<row.length-1;i++)b.concrete.grid(1,steps,(u,f)=>{
   const [x,y]=row[i+u],p=cuts[Math.round(f*steps)](x,y)
   return [p,u,f,colors[i]]
  })
 }
 shell([[-.17,-.29],[-.17,.36],[-.136,.6],[-.104,.71],[.104,.71],[.136,.6],[.17,.36],[.17,-.29]],
  [0xada08f,band,0xada08f,ivory,0xada08f,band,0xada08f])
 for(const [w,y,tone] of [[.052,.85,navy],[.068,1.146,iron]]){
  shell([[-w,y-w],[-w,y+w],[w,y+w],[w,y-w],[-w,y-w]],[tone,tone,tone,navy])
 }
 for(const f of [.25,.75]){
  const at=points(f)
  b.fixtures.beam(at(0,.69),at(0,1.21),.138,0x778282)
 }
 b.fixtures.beam(points(.444)(0,1.153),points(.556)(0,1.153),.15,band)
}

function hardware(b:Layers,stage:EndlessStage){
 const fixtures=b.fixtures
 if(stage.pieces[0]?.station<0)shelter(fixtures,stage)
 launchSupports(fixtures,{...stage,pieces:stage.pieces.filter(m=>!m.plaza&&!m.crossing)},b.concrete)
 for(const m of stage.pieces){
  if(m.kind==='launch'||m.shortcut||m.plaza||!m.leftWall||!m.rightWall)continue
  if(Math.abs(m.bankA)>.065&&m.station%12===0){
   const k=Math.sign(m.bankA)
   const {piece:x,at}=fixtures.local(streetPoint(m,.5,k*(m.width*.5+1.2)),m.h+k*.48)
   x(0,1.32,0,.127,2.71,.141,iron)
   x(0,2.37,0,1.58,1.72,.13,navy)
   x(0,2.37,-.072,1.43,1.57,.025,tint[m.branch])
   for(const sign of [-1,1])fixtures.beam(at(k*.353,2.37+sign*.59,-.106),at(-k*.324,2.37,-.106),.27,ivory,.055)
  }
  if(m.station<90||m.station%36!==0)continue
  const side=m.station%72===0?-1:1
  const p=streetPoint(m,.5,side*(m.width*.5+.48))
  const {piece:x}=fixtures.local(p,m.h)
  x(0,3.245,0,.116,6.538,.116,iron)
  x(-side*.678,6.51,0,1.461,.095,.102,navy)
  x(-side*1.36,6.444,0,.417,.145,.755,navy)
  x(-side*1.36,6.35,0,.369,.05,.605,ivory)
  x(0,4.25,0,.14,1.79,1.156,tint[m.branch])
  for(const k of [-1,0,1])x(0,4.25+k*.31,0,.15,.097,.922,white,0,.31)
 }
}

export function avenueJobs(stage:EndlessStage,root:T.Group,palette:Streetscape,grass:T.MeshStandardNodeMaterial,buildings:T.Material){
 const profiles=joins(stage),cut=terrainCut(stage)
 const blocks=new Map(stage.solids.filter(s=>s.family==='facade').map(s=>[s.id,s]))
 const key=(m:EndlessPiece,s:number)=>m.branch+'/'+m.plaza+'/'+s
 const shops=new Set(stage.pieces.filter(m=>m.plaza&&blocks.has(m.id+'/facade')).map(m=>key(m,m.station)))
 const jumps=stage.pieces.filter(m=>m.kind==='launch')
 const replaced=new Set(jumps.map(m=>m.branch+'/'+m.station))
 const lip=new Map<EndlessPiece,EndlessPiece>()
 for(const m of jumps){
  if(!replaced.has(m.branch+'/'+m.endStation)){
   const under=stage.pieces.find(p=>p.branch===m.branch&&!p.plaza&&p.station===m.station&&p.kind!=='launch')!
   lip.set(m,under)
  }
 }
 const jobs:(()=>void)[]=[]
 for(let start=-24;start<spacing-24;start+=156){
  const inside=(s:number)=>s>=start&&s<start+156
  const pieces=stage.pieces.filter(m=>inside(m.station))
  const solids=stage.solids.filter(s=>inside(stage.pickup.z-s.p.z))
  const section={...stage,pieces,solids}
  const b=batches(),soil=new Ribbon()
  // Spatial batches have independent frusta. Only the near pass
  // contributes fine ironwork, recessed doors and gutter gratings.
  const rows=new Map<string,{shell:District,detail:District}>()
  const asphalt:number[]=[]
  for(let i=0;i<pieces.length;i+=30)jobs.push(()=>{
   for(const m of pieces.slice(i,i+30)){
    const raised=replaced.has(m.branch+'/'+m.station)
    if(m.kind!=='launch'&&!m.plaza&&raised)continue
    const detour=!!m.plaza&&jumps.some(j=>m.branch===j.branch&&j.station-m.station>=-18&&j.station-m.station<=30)
    paving(m,b,soil,profiles.get(m)!,asphalt,lip.get(m),detour,stage.theme==='city'?shops:undefined)
   }
  })
  for(let i=0;i<pieces.length;i+=20)jobs.push(()=>{
   for(const m of pieces.slice(i,i+20)){
    if(m.plaza){
     const wall=blocks.get(m.id+'/facade')
     if(wall){
      const first=!shops.has(key(m,m.station-(m.endStation-m.station)))
      const last=!shops.has(key(m,m.endStation))
      const id=m.branch+'/'+(m.station<start+78?start:start+78)
      if(!rows.has(id))rows.set(id,{shell:new District(),detail:new District()})
      const {shell,detail}=rows.get(id)!
      shopHouse(shell,wall,m,stage.index,stage.theme,first?1:last?-1:0,detail)
      sidewalk(shell,m,stage.theme,detail,first,last)
     }
     continue
    }
    if(m.crossing)crossPaint(b,m,stage.crossings.find(c=>c.branch===m.crossing)!)
    if(m.leftWall)rail(b,m,-1,profiles.get(m)!)
    if(m.rightWall)rail(b,m,1,profiles.get(m)!)
   }
  })
  jobs.push(()=>hardware(b,section),()=>landforms(section,soil,cut,b.concrete),()=>{
   for(const s of solids)if(s.kind==='wall'&&s.family!=='rail'&&s.family!=='waiting'&&s.family!=='facade'&&s.family!=='terrace'){
    if(s.family==='island'){alleyIsland(b,s);continue}
    if(s.family==='cross-wall'){crossWall(b,s);continue}
    const at=local(s)
    b.fixtures.beam(at(0,-s.size.y/2,0),at(0,s.size.y/2,0),s.size.x,0xe87a26,s.size.z)
   }
   const group=grouped(b,palette,'Terrace '+stage.index+' / '+start)
   for(const [id,{shell,detail}] of rows){
    shell.add(group,buildings,'street frontage / '+id,true)
    if(!detail.indices.length)continue
    const near=new T.Group(),lod=new T.LOD()
    detail.add(near,buildings,'street details / '+id)
    const mesh=near.children[0] as T.Mesh
    lod.position.copy(mesh.geometry.boundingSphere!.center)
    near.position.copy(lod.position).negate()
    lod.addLevel(near,0)
    lod.addLevel(new T.Group(),121,.09)
    group.add(lod)
   }
   for(const o of group.children)if(o instanceof T.Mesh){
    if(o.material===palette.asphalt)o.geometry.attributes.normal.array.set(asphalt)
   }
   group.userData.station=start
   group.userData.length=156
   const mesh=soil.mesh('Verge '+stage.index,grass)
   if(mesh)group.add(mesh)
   root.add(group)
  })
 }
 return jobs
}
