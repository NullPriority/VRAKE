import * as T from 'three/webgpu'
import {color,mix,normalMap,texture,uv,vec2} from 'three/tsl'
import type {DistrictTheme} from '../../../contracts'
import {streetPoint,type EndlessPiece,type EndlessStage} from '../../../world/endless'
import type {ground} from '../../../surfaces'
import {span,width} from '../../../surfaces/wear'
import {basis,District,type Local,type RNG} from '../../../scenery/mesh'
import type {surfaces} from '../modules/surfacing'
import {generator} from '../kit'

/** The coast owns the chip maps for the life of the streaming environment.
 * Sample them here as well as on the verge, without creating more textures.
 * The wear atlas packs ruts, clouding and longitudinal scuff in R,G,A. */
export function configureBiome(theme:DistrictTheme,palette:ReturnType<typeof surfaces>,coast:ReturnType<typeof ground>){
 if(theme==='city')return
 const snow=theme==='snow',road=palette.asphalt
 road.name=snow?'Packed powder and ice':'Sun-baked clay and shale'
 const gravel=snow?coast.gravel:coast.dirt
 const atlas=road.roughnessMap!
 const metre=uv(),run=uv(1)
 const grain=metre.div(snow?3.84:4.08)
 const base=texture(gravel.map!,grain)
 const cloud=texture(atlas,metre.mul(vec2(.051,.014)))
 const cast=texture(atlas,vec2(run.x.div(width).add(.5),metre.y.div(span)))
 const side=run.y.smoothstep(.67,.99)
 const rut=cast.r.mul(1.45).mul(side.oneMinus()).clamp(0,.89)
 const crystals=base.r.mul(snow?.64:.91).add(snow?.88:.73)
 const weather=cloud.g.mul(.47).add(.76).mul(cast.a.mul(.34).add(.83))
 const soil=mix(color(snow?0xc1d9e8:0xc57b47),color(snow?0xeef6fc:0xd8a473),side)
 const packed=mix(soil,color(snow?0x7392ae:0x5e351f),rut)
 road.colorNode=packed.mul(weather).mul(crystals)
 road.roughnessNode=base.a.sub(rut.mul(snow?.49:.22)).clamp(.29,.98)
 road.normalNode=normalMap(texture(gravel.normalMap!,grain).rgb,vec2(rut.mul(.52).oneMinus().mul(snow?.39:1.03)))
 const verge=coast.grass
 const turf=texture(verge.map!,metre.div(5.93))
 const speck=turf.r.mul(.76).add(.83)
 const patch=cloud.g.add(turf.g.mul(.4)).smoothstep(.39,.81)
 verge.colorNode=mix(color(snow?0x9fb5cc:0x91633b),color(snow?0xf4faff:0xa9a047),patch).mul(speck)
 verge.roughnessNode=turf.a
 verge.normalNode=normalMap(texture(verge.normalMap!,metre.div(5.93)).rgb,vec2(snow?.36:.84))
 // Weather the markings while preserving the saturated route codes.
 palette.paint.colorNode=texture(atlas,metre.mul(vec2(.17,.062))).g.mul(.52).add(.57).mul(color(snow?0xcedcf2:0xffe4c1))
}

/** Paving emits two 3x3 grids per piece in avenue.ts. Corresponding rows
 * share a center sample even on flared, curved and sharply banked lanes.
 * Keep UV0 metric for aggregate. UV1 follows the moving road center. */
function wheelChannels(mesh:T.Mesh){
 const g=mesh.geometry,p=g.getAttribute('position')
 const data=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i+=18){
  for(let j=i;j<i+9;j+=3){
   const center=p.getX(j+2)
   for(let k=0;k<6;k++){
    const at=j+(k<3?k:k+6)
    data[at*2]=p.getX(at)-center
    data[at*2+1]=Math.abs(k%3*.5+(k<3?-1:0))
   }
  }
 }
 g.setAttribute('uv1',new T.BufferAttribute(data,2))
}

function outcrop(d:District,frame:Local,r:RNG,snow:boolean,size:number){
 const tone=snow?0x57657a:r()<.5?0x8c5341:0xb27a52
 const h=size*(.56+r()*.73)
 const angles=Array.from({length:6},(_,i)=>Math.PI/3*(i+r()*.34))
 const ring=(y:number,radius:number)=>angles.map(a=>{
  const length=radius*size*(.8+.2*r())
  return frame(Math.cos(a)*length,h*(y+r()*.15),Math.sin(a)*length*.74)
 })
 const foot=ring(-.83,1),shoulder=ring(.5,.86),crown=ring(.79,.53)
 const top=frame(0,h,0)
 for(let i=0;i<6;i++){
  const k=(i+1)%6
  d.quad(foot[i],shoulder[i],shoulder[k],foot[k],tone,15,.47)
  d.quad(shoulder[i],crown[i],crown[k],shoulder[k],snow?0xd2e2ef:tone,15,.71)
  d.tri(crown[i],top,crown[k],snow?0xffffff:0xd5976c)
 }
}

function bunchGrass(d:District,at:Local,r:RNG){
 for(let i=0;i<13;i++){
  const a=i*2.4,x=Math.cos(a),z=Math.sin(a)
  const reach=.24+r()*.4
  const foot=(u:number)=>at(.19*x+u*z,-.28,.19*z-u*x)
  const tip=at(x*reach,.61+r()*.79,z*reach)
  d.tri(foot(-.09),tip,foot(.09),i%3===1?0xdbb65a:0x988534,15,.29)
 }
}

function fir(d:District,at:Local,r:RNG){
 const h=4+r()*4
 d.cylinder(at,0,-.76,0,.19,.08,h*.91,0x684a42,6)
 for(let i=0;i<5;i++){
  const y=h*(.13+i*.145),w=h*(.226-i*.035)
  const peak=at(0,y+h*.303,0)
  // Alternating long and short tips give the boughs a ragged edge.
  // Each lower skirt stays green beneath a varying thickness of powder.
  const tips=Array.from({length:14},(_,k)=>{
   const a=(k+r()*.32)*Math.PI/7+i*1.3
   const length=w*(k%2?.6+r()*.18:.91+r()*.15)
   const x=Math.sin(a)*length,z=Math.cos(a)*length
   const branch=y+(k%2?.071:r()*.036)*h,cap=.034+r()*.053
   return {twig:at(x,branch,z),ice:at(x*.87,branch+h*cap,z*.87)}
  })
  for(let k=0;k<tips.length;k++){
   const a=tips[k],b=tips[(k+1)%tips.length]
   d.quad(a.twig,a.ice,b.ice,b.twig,k%3?0x244b45:0x346457,15,.53)
   d.tri(a.ice,peak,b.ice,0xe8f5ff,15,.72)
  }
 }
}
/** Restrict details to the two outside boundaries of each station.
 * Interpolate the full road edge, so the bank follows every width change
 * without ever occupying the pavement or a playable inter-road opening. */
export function dressBiome(leg:EndlessStage,district:T.Group){
 if(leg.theme==='city')return
 district.traverse(o=>{
  if(o instanceof T.Mesh&&o.name.endsWith('/asphalt'))wheelChannels(o)
 })
 const d=new District(),r=generator(54771+leg.index*139)
 const snow=leg.theme==='snow'
 const rows=new Map<number,EndlessPiece[]>()
 for(const p of leg.pieces){
  if(p.kind==='launch')continue
  if(!rows.has(p.station))rows.set(p.station,[])
  rows.get(p.station)!.push(p)
 }
 for(const row of rows.values())for(const side of [-1,1]){
  const edge=(p:EndlessPiece,b:boolean)=>side*(b?p.b.x:p.a.x)+(b?p.widthB:p.widthA)*.5
  const m=row.reduce((a,b)=>edge(a,false)>edge(b,false)?a:b)
  if(m.plaza||m.crossing||row.some(p=>edge(p,true)>edge(m,true)+.001))continue
  // Stop the bank short of a new square where the next cut starts
  // with a wider paved cross-section than the previous one finished.
  const wider=(station:number,b:boolean)=>rows.get(station)?.some(p=>edge(p,!b)>edge(m,b)+.001)
  if(wider(m.station-(m.endStation-m.station),false)||wider(m.endStation,true))continue
  const sample=(t:number,x:number,y:number)=>{
   const w=m.widthA+t*(m.widthB-m.widthA)
   const p=streetPoint(m,t,side*w*.5,y)
   p.x+=x*side
   return p
  }
  const at=(t:number,x:number):Local=>{
   const frame=basis(sample(t,x,0),0)
   return (u,y,z)=>{
    const p=frame(u,y,z)
    // A flaring edge may move several metres along a single cut.
    // Clamp the inward tips of branches and stone to its local boundary.
    const f=(p.z-m.a.z)/(m.b.z-m.a.z)
    const limit=sample(f,.08,0).x
    p.x=side*Math.max(side*p.x,side*limit)
    return p
   }
  }
  const bank=(t:number)=>{
   const fall=Math.sin(Math.PI*t),height=(snow?.89:.58)*fall
   return [sample(t,.08,-.25),sample(t,.49,height*.61-.13),
    sample(t,1.16,height-.09),sample(t,2.38,-.19)]
  }
  let prev=bank(0)
  for(let j=1;j<=4;j++){
   const next=bank(j*.25)
   for(let i=0;i<3;i++)d.quad(prev[i],prev[i+1],next[i+1],next[i],
    snow?(i===0?0xc5d8e8:0xeaf5ff):i===1?0xcb905c:0xa07348,15,.74)
   prev=next
  }
  if(r()<.74)outcrop(d,at(.5,1.84),r,snow,.62+r()*(snow?.62:1.07))
  if(snow){
   if(r()<.51&&(side<0||Math.abs(m.station)>6))fir(d,at(.5,3.6),r)
  }else{
   for(let j=0;j<4;j++)bunchGrass(d,at(.21+j*.18,1.28+r()*.65),r)
  }
  if(m.station%24===0){
   const f=at(.5,.83)
   d.cylinder(f,0,-.34,0,.072,.061,2.18,0x3b3f42,6)
   d.cylinder(f,0,1.84,0,.076,.076,.39,snow?0xfb531c:0xffd348,6)
   d.cylinder(f,0,2.23,0,.076,.076,.143,0xffffff,6)
  }
 }
 d.add(district,new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide}),
  snow?'plowed banks and firs':'ochre cuts and bunchgrass',true)
}
