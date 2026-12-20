import {streetPoint,spacing,type EndlessPiece,type EndlessStage} from '../../../world/endless'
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
 const receiving=m.branch==='stunt'&&Math.abs(m.bankA)>.07&&
  ((m.station>=246&&m.station<292)||(m.station>=498&&m.station<544))
 const ribbon=m.shortcut?soil:isJump?b.plate:b.asphalt
 const tone=m.branch==='stunt'?0xe8d5bc:m.branch==='fast'?0xfce3cd:0xffffff
 const len=m.endStation-m.station
 for(const k of [0,1]){
  ribbon.grid(2,2,(u,f)=>{
   const a=(k+u)/2,p=sample(a,f,isJump?.017:bias)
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
  const side=m.plaza,edge=side<0?0:1
  const narrow=Math.min(m.widthA,m.widthB)
  if(narrow>2){
   stripe(edge-side*Math.min(.34,2.05/m.width),.094,.04,.96,white,.029)
   if(detour&&narrow>4){
    const center=.5-side*.073
    for(const k of [-1,1])stripe(center+k*.49/m.width,.31,.28,.59,0xfff6de,.034,-k*.98)
    stripe(center,.33,.03,.34,0xfff6de,.033)
   }
  }
  return
 }
 for(const side of [-1,1]){
  const edge=side<0?.0:1
  const sign=-side
  const wall=side<0?m.leftWall:m.rightWall
  if(wall||isJump){
   b.concrete.grid(1,1,(u,f)=>{
    // Continuous outside returns close the raised lane down past the
    // adjacent pavement even at the highest take-off lip.
    const p=sample(edge,f,(isJump?.017:.001)-u*(isJump?6:1.37))
    return [p,f*len,u,0x67584d]
   })
  }
  if(m.shortcut){
   // Amber dotted shoulders outline the drivable grass skirt. Restrained
   // flush diamonds distinguish the unguarded cut from the main path.
   if(wall&&m.width>.68)stripe(edge+.08*sign,.22,.13,.64,0xb7ef49,.024)
   if(m.width>2.7&&!wall){
    const track=edge+sign*(1-2.5/m.width)
    for(const k of [-1,1])stripe(track+k*.34/m.width,.27,.34,.65,0xb7ef49,.024,-k*.68)
    stripe(track,.18,.08,.34,white,.022)
   }
  }else if(isJump){
   const count=Math.max(1,Math.round(len*.64))
   for(let i=0;i<count;i++){
    stripe(edge+.031*sign,.83,i/count,(i+1)/count,i%2?0x1a2735:tint[m.branch],.025)
   }
   b.paint.grid(8,1,(u,w)=>{
    const p=sample(.5+side*.377*u,.701-.31*u+.136*w,.057)
    return [p,p.x,-p.z,tint[m.branch]]
   })
  }else{
   if(!receiving&&shops?.has(m.branch+'/'+side+'/'+m.station)){
    // Treat a paved wing as a curb lane. Alternating broken strips
    // leave a legible merge instead of outlining a continuous barrier.
    stripe(edge+.045*sign,.13,.09,.53,white,.023)
    stripe(edge+.045*sign,.166,.58,.79,tint[m.branch],.023)
    continue
   }
   stripe(edge+.045*sign,.157,0,1,wall?white:tint[m.branch],.023)
   if(m.branch!=='shared')stripe(edge+.071*sign,.135,0,1,tint[m.branch],.024)
   if(m.branch==='fast'&&wall)stripe(.5+side/6,.117,.095,.598,0xe8ddc8)
   if(m.branch==='safe'&&wall)stripe(.5+side*.249,.117,.095,.598,0xe8ddc8)
   if(receiving){
    // Pairs of flared touchdown marks converge towards the apex. Keep
    // the centre strip clear for the route projected over the pavement.
    stripe(.5+side*.241,.35,.13,.76,tint.stunt,.025,-side*1.94)
    stripe(.5+side*.271,.13,.13,.76,white,.027,-side*1.94)
    if(side===Math.sign(m.bankA)){
     for(let i=0;i<3;i++)stripe(edge+sign*.106,.76,i/3,(i+1)/3,i%2?navy:tint.stunt,.021)
    }
   }
   if(m.branch==='shared'&&m.station>=12&&m.station<30)stripe(.5+side*.1667,.112,.11,.64,white)
  }
 }
 if(lip){
  // A launch is the upper driving face, with a vertical headwall down
  // to the through road. The air beyond the leading edge stays open.
  const h=m.b.y-lip.b.y
  const face=(u:number,y:number,z:number)=>v(m.b.x+(u-.5)*m.widthB,y,m.b.z-z)
  b.concrete.grid(1,1,(u,t)=>[face(u,lip.b.y-.12+t*(h+.134),0),u,t,0x273948])
  const n=Math.ceil(m.widthB/1.09)
  for(let j=0;j<n;j++){
   b.concrete.grid(1,1,(u,t)=>[face((j+u)/n,m.b.y-.24+t*.25,.016),u,t,j%2?white:tint[m.branch]])
   b.concrete.grid(1,1,(u,t)=>[face((j+.08+u*.84)/n,lip.b.y+.16+t*(h-.62),.009),u,t,0x465768])
  }
  stripe(.5,m.widthB-.26,.964,1,white,.027)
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

function landforms(stage:EndlessStage,soil:Ribbon){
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
   soil.grid(5,2,(u,f)=>{
    const p=mix(side(a,f,1),side(b,f,-1),u)
    p.y-=.09*Math.sin(Math.PI*u)
    return [p,p.x,-p.z,dark(.87+.11*Math.sin(Math.PI*u))]
   })
  }
  for(const k of [-1,1]){
   const m=k<0?pieces[0]:pieces[pieces.length-1]
   soil.grid(10,2,(u,f)=>{
    const from=side(m,f,k)
    const d=(coastWidth-k*(from.x-stage.pickup.x))*u*u
    const p=point(from,0,k*d)
    const crest=Math.min(1,d/10)
    p.y+=crest*(.69+.42*Math.cos(.136*p.z+d*.24)+.21*Math.sin(.35*p.z))
    p.y-=Math.min(32,Math.max(0,d-38)*.113)
    return [p,p.x,-p.z,dark(.87+.1*crest)]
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
 const band=m.branch==='shared'?ivory:tint[m.branch]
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
 launchSupports(fixtures,{...stage,pieces:stage.pieces.filter(m=>!m.plaza&&!m.crossing)})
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
 const profiles=joins(stage)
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
  const b=batches(),soil=new Ribbon(),fronts=new District()
  const asphalt:number[]=[],plate:number[]=[]
  for(let i=0;i<pieces.length;i+=30)jobs.push(()=>{
   for(const m of pieces.slice(i,i+30)){
    const raised=replaced.has(m.branch+'/'+m.station)
    if(m.kind!=='launch'&&!m.plaza&&raised)continue
    const detour=!!m.plaza&&jumps.some(j=>m.branch===j.branch&&j.station-m.station>=-18&&j.station-m.station<=30)
    paving(m,b,soil,profiles.get(m)!,m.kind==='launch'?plate:asphalt,lip.get(m),detour,stage.theme==='city'?shops:undefined)
   }
  })
  for(let i=0;i<pieces.length;i+=20)jobs.push(()=>{
   for(const m of pieces.slice(i,i+20)){
    if(m.plaza){
     const wall=blocks.get(m.id+'/facade')
     if(wall){
      const first=!shops.has(key(m,m.station-(m.endStation-m.station)))
      const last=!shops.has(key(m,m.endStation))
      shopHouse(fronts,wall,m,stage.index,stage.theme,first?1:last?-1:0)
      sidewalk(fronts,m,stage.theme)
     }
     continue
    }
    if(m.crossing)crossPaint(b,m,stage.crossings.find(c=>c.branch===m.crossing)!)
    if(m.leftWall)rail(b,m,-1,profiles.get(m)!)
    if(m.rightWall)rail(b,m,1,profiles.get(m)!)
   }
  })
  jobs.push(()=>hardware(b,section),()=>landforms(section,soil),()=>{
   for(const s of solids)if(s.kind==='wall'&&s.family!=='rail'&&s.family!=='waiting'&&s.family!=='facade'){
    if(s.family==='island'){alleyIsland(b,s);continue}
    if(s.family==='cross-wall'){crossWall(b,s);continue}
    const at=local(s)
    b.fixtures.beam(at(0,-s.size.y/2,0),at(0,s.size.y/2,0),s.size.x,0xe87a26,s.size.z)
   }
   const group=grouped(b,palette,'Terrace '+stage.index+' / '+start)
   fronts.add(group,buildings,'street frontage / '+start,true)
   for(const o of group.children)if(o instanceof T.Mesh){
    if(o.material===palette.asphalt)o.geometry.attributes.normal.array.set(asphalt)
    if(o.material===palette.plate)o.geometry.attributes.normal.array.set(plate)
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
