import type {StreetModule} from '../../../world/kit'
import {point,direction,distance} from '../../../world/streets'
import type {V} from '../../../contracts'
import {Batch} from '../kit'
import {Ribbon,lerp} from '../ribbon'
import type {Streetscape} from './surfacing'
import * as T from 'three/webgpu'

export const routeTint={safe:0x1f8887,fast:0xcf772c,stunt:0xbd4820}
const offwhite=0xe7deca
const edge=0x1c3038
const brass=0xc49551
const copper=0xf47631
export const zoneTint={market:0x9f3e31,canal:0x255465,harbor:0x317781}

export function batches(){
 return {asphalt:new Ribbon(),setts:new Ribbon(),plate:new Ribbon(),paint:new Ribbon(),concrete:new Ribbon(),fixtures:new Batch()}
}
type Rolls=ReturnType<typeof batches>
export function grouped(m:Rolls,material:Streetscape,name:string){
 const g=new T.Group()
 g.name=name
 for(const k of ['asphalt','setts','plate','concrete','paint'] as const){
  const mesh=m[k].mesh(name+'/'+k,material[k])
  if(mesh)g.add(mesh)
 }
 const details=m.fixtures.mesh(name+'/iron',material.fixtures)
 if(details.geometry.attributes.position.count)g.add(details)
 else details.geometry.dispose()
 return g
}

function frame(m:StreetModule){
 const h=direction(m.a,m.b),len=distance(m.a,m.b)
 const rise=m.b.y-m.a.y,half=m.width/2
 const sample=(x:number,d:number,lift=0)=>point(m.a,h,x,d,rise*d/len+lift)
 return {sample,len,h,half,grade:Math.atan2(rise,len)}
}

/** A cover panel ends in the connector frame, independent of its neighbor.
 * The three variants use the same physical end coordinates and datum. */
export function deck(m:StreetModule,out:Rolls){
 const {sample,len,half}=frame(m)
 const lifted=m.kind==='launch'||m.kind==='receiver'
 const stream=lifted?out.plate:m.risk==='fast'?out.setts:out.asphalt
 const coat=lifted?0xf3e6da:m.risk==='fast'?0xdfdcd5:0xffffff
 const bias=lifted?.016:.002
 stream.grid(Math.ceil(m.width/3.5),Math.ceil(len/3.5),(u,w)=>{
  const x=lerp(-half,half,u),d=len*w,p=sample(x,d,bias)
  return [p,lifted?x:p.x,lifted?d:-p.z,coat]
 })
 // Connector edges stay open, side faces conceal the interior of the slab.
 for(const s of [-1,1]){
  out.concrete.grid(1,1,(u,f)=>{
   const p=sample(s*half,len*f,bias)
   p.y-=u*(lifted?.211:1.08)
   return [p,u,len*f,u?0x333739:0x7c7670]
  })
 }
 for(const s of [0,len]){
  out.concrete.grid(1,1,(u,f)=>[sample(lerp(-half,half,u),s,bias-f*(lifted?.21:1.08)),u,f,0x675e52])
 }
}

type Position=(x:number,d:number,h?:number)=>V
function stripe(b:Ribbon,p:Position,x:number,d:number,w:number,depth:number,rgb:number,lift=.013,lean=0){
 b.grid(1,1,(u,f)=>[p(x+(u-.5)*w+lean*(f-.5),d+depth*f,lift),u*w,f*depth,rgb])
}
function hatch(b:Ribbon,p:Position,x:number,d:number,span:number,color:number){
 const n=Math.max(1,Math.floor(span/1.38))
 for(let i=0;i<n;i++)stripe(b,p,x+((i+.5)/n-.5)*span,d,.59,1.62,color)
}

function intersection(m:StreetModule,b:Rolls,detail:boolean){
 const {sample:p,len,half,h}=frame(m)
 for(const port of m.ports){
  const span=port.width
  const at=(x:number,d:number,lift=0)=>point(port.p,port.heading+Math.PI,x,d,lift)
  if(!detail){
   stripe(b.paint,at,0,.58,span*.81,.17,offwhite)
   hatch(b.paint,at,0,1.285,span*.782,0xc9c2af)
   // Low corner fans retain a flush approach on every outgoing side.
   for(const side of [-1,1]){
    const x=side*(span*.5-.64)
    stripe(b.paint,at,x,.49,.32,1.92,zoneTint[m.zone])
    stripe(b.paint,at,x,2.41,.32,.26,brass)
   }
  }else{
   for(const side of [-1,1]){
    const x=side*(span*.382)
    stripe(b.paint,at,x,3.41,.45,1.25,0x26292b)
    for(let k=0;k<8;k++)stripe(b.paint,at,x,3.425+.154*k,.412,.052,0x81766b,.024)
   }
  }
 }
 if(!detail){
  const span=Math.max(1.9,Math.min(len,m.width)*.15)
  for(const side of [-1,1])for(const flank of [-1,1]){
   const dx=side*(half*.41), dz=len/2+flank*len*.205
   const radius=Math.min(span,len*.12,half*.24)
   b.paint.grid(16,1,(u,v)=>{
    const a=u*Math.PI*.5,r=radius+.108*v
    return [p(dx-side*r*Math.cos(a),dz-flank*r*Math.sin(a),.014),u,v,0xa28a63]
   },flank*side>0)
  }
 }else{
  // Six radial ribs cut into each flush cast-iron cover.
  for(const side of [-1,1]){
   const center=p(side*half*.31,len*(side>0?.29:.692),-.013)
   b.fixtures.piece(center,.91,.061,.91,edge,h,0,0,'barrel')
   b.fixtures.piece(point(center,h,0,0,.026),.745,.022,.745,0x5d5547,h,0,0,'barrel')
   for(let k=0;k<6;k++)b.fixtures.piece(point(center,h,0,0,.041),.72,.011,.026,edge,h+k*Math.PI/6)
  }
 }
}

function span(m:StreetModule,b:Rolls,detail:boolean){
 const {sample:p,len,half}=frame(m)
 const risk=m.risk==='fast'
 const width=half*2
 const n=Math.max(1,Math.round(len/5))
 for(const side of [-1,1]){
  const x=side*(half-.75)
  if(!detail){
   stripe(b.paint,p,x,0,.145,len,risk?brass:offwhite)
   stripe(b.paint,p,side*(half-.99),0,.067,len,zoneTint[m.zone])
   for(let lane=1;lane<=Math.max(1,Math.floor(width/14));lane++){
    const sep=side*(half-1.27)*lane/(1+Math.floor(width/14))
    for(let i=0;i<n;i++)stripe(b.paint,p,sep,i*len/n,.107,.49*len/n,0xd2cbb8)
   }
   if(risk){
    // Embedded paired iron grooves give the old freight street a different surface.
    for(const k of [-1,1]){
     const rail=side*half*.46+k*.722
     stripe(b.paint,p,rail,0,.158,len,0x322f2d)
     stripe(b.paint,p,rail+.03,0,.061,len,0x8e8982,.016)
    }
   }
  }else{
   for(let i=0;i<n;i++){
    const d=i*len/n
    stripe(b.paint,p,side*(half-.27),d,.44,len/n-.03,0x675e56,.018)
    stripe(b.paint,p,side*(half-.27),d+.044,.37,.72,0x293431,.022)
    for(let j=0;j<6;j++)stripe(b.paint,p,side*(half-.27),d+.076+j*.114,.346,.05,0x887e74,.027)
    if(risk)for(let j=0;j<3;j++)stripe(b.paint,p,side*(half-1.63),d+.29+.78*j,.204,.51,brass,.019,.316*side)
   }
  }
 }
 if(!detail)for(const s of [-1,1])stripe(b.paint,p,s*.119,0,.093,len,0xc39f5a)
}

/** A copper-painted steel ramp has a distinct grated strip, shear seams
 * and double edge arrows. Airspace and approaches stay free of fixtures. */
function stunt(m:StreetModule,b:Rolls,detail:boolean){
 const {sample:p,len,half}=frame(m)
 const n=Math.max(1,Math.round(len/1.36)),tone=m.kind==='receiver'?0x44a6a1:copper
 for(const s of [-1,1]){
  const x=s*(half-.293)
  if(!detail){
   stripe(b.paint,p,x,0,.532,len,edge,.021)
   for(let j=0;j<n;j++)stripe(b.paint,p,x,j*len/n,.384,.611*len/n,tone,.036,s*.138)
   stripe(b.paint,p,s*(half-.591),0,.076,len,offwhite,.028)
   const bars=Math.max(1,Math.round(len/3))
   for(let j=0;j<bars;j++){
    const length=len/bars
    b.paint.grid(3,1,(u,f)=>[p(s*u*half*.66,(j+.56+.104*f-.32*u)*length,.041),u,f,tone],s<0)
   }
  }else{
   // A folded web runs down the outer face of the existing deck. These
   // fittings remain within its footprint, including on uphill approaches.
   const u=s*(half-.045)
   b.fixtures.beam(p(u,0,-.128),p(u,len,-.128),.083,edge,.134)
   b.fixtures.beam(p(u,0,-.035),p(u,len,-.035),.093,0xc25622,.047)
   for(let j=0;j<n;j++){
    if(s===1)stripe(b.paint,p,0,(j+.12)*len/n,m.width-.232,.043,0x1b242a,.026)
    const z=(j+.444)*len/n
    b.fixtures.piece(p(u,z,.012),.086,.017,.086,0xb9aa8f,0,0,0,'barrel')
    b.fixtures.beam(p(u,z-.09,-.178),p(u,z+.08,-.024),.091,0x8d7457,.047)
   }
  }
 }
}

export function markings(m:StreetModule,b:Rolls,detail=false){
 switch(m.kind){
  case 'junction':return intersection(m,b,detail)
  case 'straight':
  case 'grade':return span(m,b,detail)
  case 'launch':
  case 'receiver':return stunt(m,b,detail)
 }
}
