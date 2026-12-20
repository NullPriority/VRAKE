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
 const sheetHeight=128*10
 if(c){c.width=1024;c.height=sheetHeight}
 const ctx=c?.getContext('2d')
 const slots=new Map<string,number>()
 function tile(text:string,tint:string,crest=false){
  const key=tint+text
  if(slots.has(key))return slots.get(key)!
  const i=slots.size
  slots.set(key,i)
  if(ctx){
   ctx.save()
   ctx.translate(i%2*512,(i>>1)*128)
   const warning=text==='Steep grade'
   if(crest){
    ctx.fillStyle=warning?'#ffc349':'#12604c';ctx.fillRect(0,0,512,128)
    ctx.fillStyle=ctx.strokeStyle=warning?'#352d21':'#fffde3'
    ctx.lineWidth=5
    ctx.strokeRect(10,10,492,108)
    ctx.font='700 72px Arial'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(warning?'STEEP GRADE':text,256,66,446)
    ctx.restore()
    return i
   }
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
  const flank=pieces.find(p=>p.branch===m.branch&&p.station===m.station&&p.plaza===side)
  if(flank&&!(side<0?flank.leftWall:flank.rightWall))return
  const k=side,entry=flank?streetPoint(flank,.5,k*(flank.width*.5-.31)):streetPoint(m,.5,k*(m.width*.5+.77))
  const {piece:p,at}=b.local(entry,m.h+side*.16)
  const crest=m.kind==='launch'
  const w=crest?4.18:flank?6.1:5.13,h=crest?1.06:flank?1.69:1.33
  const x=-k*(crest?3.27:flank?3.24:1.68),y=flank?7.04:5.52
  const i=tile(text,'#'+accent.toString(16).padStart(6,'0'),crest)
  if(!flank){
   p(0,2.93,0,.186,5.89,.203,iron)
   p(0,1.67,0,.272,1.49,.293,accent)
   p(0,2.24,0,.283,.079,.307,ivory)
  }
  p(x,y,0,w+.18,h+.145,.196,navy)
  p(x,y+h*.5+.098,0,w+.21,.084,.257,accent)
  b.beam(at(flank?k*.65:0,y-2.01,.02),at(x*1.66,y-h*.5,.02),.137,iron)
  ink.grid(1,1,(u,v)=>[at(x+(u-.5)*w,y+(v-.5)*h,-.108),
   (i%2*512+3+506*u)/1024,1-((i>>1)*128+3+122*(1-v))/sheetHeight,0xffffff])
 }
 const station=(branch:EndlessPiece['branch'],s:number)=>pieces.find(m=>m.branch===branch&&!m.shortcut&&!m.plaza&&m.kind!=='launch'&&m.station===s)!
 const jumps=pieces.filter(m=>m.kind==='launch')
 const streets=['Mason St','Pacific Ave','Grant St','Jones St','Filbert St','Larkin St']
 for(const m of jumps){
  const first=!jumps.some(j=>j.branch===m.branch&&j.endStation===m.station)
  const last=!jumps.some(j=>j.branch===m.branch&&j.station===m.endStation)
  for(const k of [-1,1]){
   if(first){
    const at=(stage.index+Math.floor(m.station/72)+(m.branch==='safe'?1:0))%streets.length
    panel(m,k,k===1?'Steep grade':streets[at],k===1?0xe4a52e:0x458176)
   }
   if(last){
    // Reflectors hang below the lip. Nothing stands in the bypass.
    for(let j=0;j<4;j++){
     const p=streetPoint(m,.95-j*.22,k*m.width*.5,-.14)
     b.piece(p,.041,.185,.72,j%2?ivory:colors[m.branch],m.h,Math.atan2(m.b.y-m.a.y,Math.hypot(m.b.x-m.a.x,m.b.z-m.a.z)))
    }
   }
  }
 }
 const skirt=pieces.find(m=>m.shortcut)!
 // Cantilever the grass marker from the last shop before the chord.
 // A pole on the inside corner would sit in the drivable grass.
 panel(station('stunt',skirt.station-6),skirt.leftWall?-1:1,'Grass cut',0x8de937)
 panel(station('fast',126),1,'Cross traffic',0xe4a52e)
 for(const route of stage.routes){
  const m=station(route.risk,dropStation)
  // A pair of staggered destination boards and a violet curb box behind
  // the stop leave the middle open for the driver's line and stop beacon.
  panel(station(route.risk,dropStation-54),-1,route.title)
  panel(m,1,route.title,purple)
  const turn=pieces.find(p=>p.branch===route.risk&&p.alley)
  if(turn?.alley){
   const side=turn.alley
   const approach=station(route.risk,turn.station+12)
   panel(approach,side,side<0?'← Sharp alley':'Sharp alley →',0xffad32)
   panel(approach,-side,side<0?'Wide bend →':'← Wide bend',0x42d7c0)
  }
  for(const k of [-1,1]){
   // When the wing continues through the stop, carry the violet cue
   // on the curb. Upright fence posts would occupy playable pavement.
   const wings=pieces.filter(p=>p.branch===m.branch&&p.plaza===k&&p.station>=dropStation-12&&p.station<dropStation+12)
   if(wings.length){
    for(const wing of wings){
     if(!(k<0?wing.leftWall:wing.rightWall))continue
     const edge=(f:number)=>{
      const w=wing.widthA+f*(wing.widthB-wing.widthA)
      return streetPoint(wing,f,k*(w*.5-Math.min(.31*w,1.85)),.12)
     }
     b.beam(edge(.03),edge(.97),.098,purple,.19)
    }
    continue
   }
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
