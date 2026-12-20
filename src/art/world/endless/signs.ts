import * as T from 'three/webgpu'
import {dropStation,streetPoint,type EndlessPiece,type EndlessStage} from '../../../world/endless'
import {Ribbon} from '../ribbon'
import {Batch,ivory,navy,iron} from '../kit'

const purple=0xb67aff
const colors={safe:0x319eff,fast:0xff3944,stunt:0xffd22a,shared:ivory}

/** One printed sheet per ride covers both faces of each hazard pair and
 * all three destination signs. Flat signs are turned toward approaching
 * traffic, with supports behind the road's actual guardrail. */
export function signs(stage:EndlessStage,root:T.Group,metal:T.Material){
 const b=new Batch(),ink=new Ribbon(),pieces=stage.pieces
 const c=typeof document==='undefined'?undefined:document.createElement('canvas')
 if(c)c.width=c.height=1024
 const ctx=c?.getContext('2d')
 const slots=new Map<string,number>()
 function tile(text:string,tint:string){
  const key=tint+text
  if(slots.has(key))return slots.get(key)!
  const i=slots.size
  slots.set(key,i)
  if(ctx){
   ctx.save()
   ctx.translate(i%2*512,(i>>1)*128)
   ctx.fillStyle='#0e2636';ctx.fillRect(0,0,512,128)
   ctx.fillStyle=tint;ctx.fillRect(0,112,512,16)
   for(let k=0;k<3;k++){
    const x=12+k*18
    ctx.beginPath();ctx.moveTo(x,93);ctx.lineTo(x+16,22)
    ctx.lineTo(x+28,22);ctx.lineTo(x+12,93);ctx.fill()
   }
   ctx.fillStyle='#fff4d9';ctx.font='italic 900 66px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.fillText(text.toUpperCase(),288,60,408)
   ctx.restore()
  }
  return i
 }
 function panel(m:EndlessPiece,side:number,text:string,accent=colors[m.branch]){
  const k=side,entry=streetPoint(m,.5,k*(m.width*.5+.77))
  const {piece:p,at}=b.local(entry,m.h+side*.16)
  const w=5.13,h=1.33,x=-k*1.68,y=5.52
  const i=tile(text,'#'+accent.toString(16).padStart(6,'0'))
  p(0,2.93,0,.186,5.89,.203,iron)
  p(0,1.67,0,.272,1.49,.293,accent)
  p(0,2.24,0,.283,.079,.307,ivory)
  p(x,y,0,w+.18,h+.145,.196,navy)
  p(x,y+.76,0,w+.21,.084,.257,accent)
  b.beam(at(0,3.51,.02),at(x*1.66,4.87,.02),.137,iron)
  ink.grid(1,1,(u,v)=>[at(x+(u-.5)*w,y+(v-.5)*h,-.108),
   (i%2*512+3+506*u)/1024,1-((i>>1)*128+3+122*(1-v))/1024,0xffffff])
 }
 const station=(branch:EndlessPiece['branch'],s:number)=>pieces.find(m=>m.branch===branch&&!m.shortcut&&m.kind!=='launch'&&m.station===s)!
 const jumps=pieces.filter(m=>m.kind==='launch')
 for(const m of jumps){
  const first=!jumps.some(j=>j.branch===m.branch&&j.endStation===m.station)
  const last=!jumps.some(j=>j.branch===m.branch&&j.station===m.endStation)
  for(const k of [-1,1]){
   if(first){
    const skew=m.branch==='stunt'&&m.station<300
    const arrow=m.h>0?'Yaw left':'Yaw right'
    panel(m,k,skew?arrow:'Jump')
   }
   if(last){
    const p=streetPoint(m,.98,k*(m.width*.5+.44))
    const x=p.x,y=p.y,z=p.z,clr=colors[m.branch]
    b.piece({x,y:y-.7,z},.159,7.96,.186,iron)
    b.piece({x,y:y+1.63,z},.396,3.11,.46,clr)
    for(const dy of [.84,1.32,1.8,2.28])b.piece({x,y:y+dy,z},.419,.133,.48,ivory)
   }
  }
 }
 const skirt=pieces.find(m=>m.shortcut)!
 panel(station('stunt',skirt.station),skirt.leftWall?-1:1,'Grass cut',0x8de937)
 panel(station('fast',138),1,'Traffic')
 for(const route of stage.routes){
  const m=station(route.risk,dropStation)
  // A pair of staggered destination boards and a violet curb box behind
  // the stop leave the middle open for the driver's line and stop beacon.
  panel(station(route.risk,dropStation-54),-1,route.title)
  panel(m,1,route.title,purple)
  for(const k of [-1,1]){
   const {piece:p}=b.local(streetPoint(m,0,k*(m.width*.5+.44)))
   for(const f of [-9,9]){
    p(0,1.9,f,.181,3.87,.2,navy)
    p(0,3.43,f,.37,2.03,.39,purple)
    for(let i=0;i<4;i++)p(0,2.99+i*.28,f,.39,.111,.41,ivory)
   }
   p(0,1.13,0,.229,.232,17.7,purple)
  }
 }
 root.add(b.mesh('Fare / lamp posts and aprons',metal))
 const mat=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
 if(c){
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  mat.map=map
 }
 const print=ink.mesh('Fare / destination signs',mat)
 if(print)root.add(print)
}
