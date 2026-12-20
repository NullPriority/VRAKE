import {streetPoint,type EndlessPiece,type EndlessStage} from '../../../world/endless'
import {mix,point,v} from '../../../world/streets'
import {dark,lerp,Ribbon} from '../ribbon'
import {batches,grouped} from '../modules/piece'
import type {Streetscape} from '../modules/surfacing'
import {Batch,iron,amber,navy,teal,ivory} from '../kit'
import {barrier} from '../roads'
import {launchSupports} from '../../../trackside/launch'
import type * as T from 'three/webgpu'
import type {V} from '../../../contracts'

const tint={safe:0x24ccb0,fast:0xdb622f,stunt:0xffc936,shared:0xcbb782}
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

function paving(m:EndlessPiece,b:Layers){
 const sample=project(m)
 const isJump=m.kind==='launch'
 const receiving=m.branch==='stunt'&&Math.abs(m.bankA)>.07
 const ribbon=isJump?b.plate:b.asphalt
 const tone=receiving?0xdadce8:m.branch==='stunt'?0xe8d5bc:m.branch==='fast'?0xfce3cd:0xffffff
 const len=m.endStation-m.station
 for(const k of [0,1]){
  ribbon.grid(2,2,(u,f)=>{
   const a=(k+u)/2,p=sample(a,f,isJump?.017:bias)
   return [p,p.x,-p.z,tone]
  })
 }
 const stripe=(x:number,width:number,a:number,c:number,color:number,dy=.016,skew=0)=>{
  b.paint.grid(1,2,(u,w)=>{
   const f=lerp(a,c,w)
   const t=x+(width*(u-.5)+skew*(w-.5))/lerp(m.widthA,m.widthB,f)
   const p=sample(t,f,dy)
   return [p,p.x,-p.z,color]
  })
 }
 for(const side of [-1,1]){
  const edge=side<0?.0:1
  const sign=-side
  const wall=side<0?m.leftWall:m.rightWall
  if(wall||isJump){
   b.concrete.grid(1,1,(u,f)=>{
    const p=sample(edge,f,.001-u*(isJump?.25:1.37))
    return [p,f*len,u,0x67584d]
   })
  }
  if(isJump){
   const count=Math.max(1,Math.round(len*.64))
   for(let i=0;i<count;i++){
    stripe(edge+.031*sign,.83,i/count,(i+1)/count,i%2?0x1a2735:tint.stunt,.025)
   }
   b.paint.grid(8,1,(u,w)=>{
    const p=sample(.5+side*.377*u,.701-.31*u+.136*w,.057)
    return [p,p.x,-p.z,tint.stunt]
   })
  }else{
   stripe(edge+.045*sign,.157,0,1,wall?white:tint[m.branch])
   if(m.branch!=='shared')stripe(edge+.071*sign,.11,.09,.77,tint[m.branch])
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
   if(m.branch==='shared'&&m.station>=12&&m.station<276)stripe(.5+side*.1667,.112,.11,.64,white)
  }
 }
 if(m.branch==='shared'){
  if(m.station===12||m.station===266)for(let i=0;i<18;i++){
   stripe(.099+i*.047,.386,.21,.38,white,.012)
  }
  if(m.station===0||m.station===288)for(const s of [-1,1]){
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
   if(!a.rightWall||!b.leftWall)continue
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
    const d=(96-k*from.x)*u*u
    const p=point(from,0,k*d)
    const crest=Math.min(1,d/10)
    p.y+=crest*(.69+.42*Math.cos(.136*p.z+d*.24)+.21*Math.sin(.35*p.z))
    p.y-=Math.max(0,d-38)*.113
    return [p,p.x,-p.z,dark(.87+.1*crest)]
   },k===-1)
   soil.grid(4,2,(u,f)=>{
    const from=side(m,f,k)
    const d=96-k*from.x
    const p=point(from,0,k*(d+u*1.74))
    const rise=.69+.42*Math.cos(.136*p.z+d*.24)+.21*Math.sin(.35*p.z)
    p.y+=rise-Math.max(0,d-38)*.113-u*56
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

function hardware(b:Batch,stage:EndlessStage){
 shelter(b,stage)
 launchSupports(b,stage)
 for(const s of stage.solids){
  if(s.family==='rail')barrier(b,s)
  else if(s.kind==='wall'&&s.family!=='waiting'){
   b.piece(s.p,s.size.x,s.size.y,s.size.z,0xe87a26)
  }
 }
 const lamps=stage.pieces.filter(m=>m.kind!=='launch'&&m.leftWall&&m.rightWall&&m.station>=66&&m.station<=216)
 // High-contrast advance boards visible from the flight path. The
 // outside rail is the high side of the banking in either orientation.
 for(const m of lamps){
  if(m.branch!=='stunt'||m.station<174||m.station>204||(m.station-174)%12)continue
  const k=Math.sign(m.bankA)
  const {piece:x,at}=b.local(streetPoint(m,.5,k*(m.width*.5+.8)),m.h+k*.48)
  x(0,1.32,0,.127,2.71,.141,iron)
  x(0,2.37,0,1.58,1.72,.13,navy)
  x(0,2.37,-.072,1.43,1.57,.025,tint.stunt)
  for(const sign of [-1,1])b.beam(at(k*.353,2.37+sign*.59,-.106),at(-k*.324,2.37,-.106),.27,navy,.055)
 }
 for(let i=0;i<lamps.length;i+=4){
  const m=lamps[i],side=i%8===0?-1:1
  if(m.branch==='stunt'&&m.station>=156)continue
  const p=streetPoint(m,.5,side*(m.width*.5+.11))
  const {piece:x}=b.local(p,m.h)
  x(0,3.245,0,.116,6.538,.116,iron,0,0,0,'barrel')
  x(-side*.678,6.51,0,1.461,.095,.102,navy)
  x(-side*1.36,6.444,0,.417,.145,.755,navy)
  x(-side*1.36,6.35,0,.369,.05,.605,ivory)
  x(0,4.25,0,.14,1.79,1.156,tint[m.branch])
  for(const k of [-1,0,1])x(0,4.25+k*.31,0,.15,.097,.922,white,0,.31)
 }
}

export function avenue(stage:EndlessStage,root:T.Group,palette:Streetscape,grass:T.MeshStandardNodeMaterial){
 const b=batches(),soil=new Ribbon()
 for(const m of stage.pieces)paving(m,b)
 hardware(b.fixtures,stage)
 landforms(stage,soil)
 root.add(grouped(b,palette,'Terrace '+stage.index))
 const mesh=soil.mesh('Verge '+stage.index,grass)
 if(mesh)root.add(mesh)
}
