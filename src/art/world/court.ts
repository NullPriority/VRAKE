import * as T from 'three/webgpu'
import {bays,stops,point,ribbonPoint,type Streets,v} from '../../world/streets'
import {Batch,generator,navy,iron,teal} from './kit'
import {Ribbon} from './ribbon'
import {city} from '../../surfaces'

/** The market's painted road legends share a single locally drawn atlas.
 * The shadows, drainage channels and paint never create physical barriers. */
function paintMarkings(root:T.Group){
 if(typeof document==='undefined')return
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d')!
 const r=generator(87010)
 for(const [i,word] of ['TAXI','DROP','SLOW','30'].entries()){
  ctx.fillStyle=['#ffbe42','#5af6c0','#fff6dd','#fff6dd'][i]
  ctx.font='900 196px Arial'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(word,512,256*i+137)
 }
 ctx.globalCompositeOperation='destination-out'
 for(let i=0;i<16500;i++){
  ctx.fillStyle='rgba(0,0,0,'+r()+')'
  ctx.fillRect(r()*1024,r()*1024,r()*6+1,r()*3+1)
 }
 const marks=new Ribbon()
 function mark(x:number,z:number,y:number,h:number,kind:number,w:number,d:number){
  marks.grid(1,1,(u,f)=>[point(v(x,y+.017,z),h,(u-.5)*w,(f-.5)*d),u,1-(kind+1-f)*.25])
 }
 ;[...bays,...stops].forEach((p,i)=>{
  const h=i<4?i*Math.PI/2:[-Math.PI/2,0,Math.PI/2][i-4]
  const location=point(p,h,0,5.56)
  mark(location.x,location.z,p.y,h,i<4?0:1,7.68,2.34)
 })
 for(const x of [0,82,164]){
  mark(x+4.55,-12,12,0,2,6.7,2.73)
  mark(x-3.96,-132,4,Math.PI,3,6.3,2.81)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8
 const material=new T.MeshStandardNodeMaterial({map,alphaTest:.29,roughness:.82})
 const mesh=marks.mesh('Thermoplastic lettering',material)
 if(mesh)root.add(mesh)
}

export function court(t:Streets,root:T.Group,fixtures:Batch){
 const pavement=new Ribbon()
 const r=generator(146235)
 for(const l of t.links){
  if(l.id.startsWith('leap'))continue
  const n=Math.ceil(l.width/5), m=Math.ceil(l.length/4)
  pavement.grid(n,m,(u,f)=>{
   const p=ribbonPoint(l,f,(u-.5)*l.width,.002)
   return [p,p.x,-p.z,0xffffff]
  })
  if(l.id.startsWith('plaza')){
   const {piece:x}=fixtures.local(l.a,l.h)
   for(let j=-93;j<=94;j+=13.5){
    const depth=4+r()*(l.length-8)
    // Cast drain covers inset into the broad paved courts.
    x(j,.001,depth,.89,.026,.89,navy,0,0,0,'barrel')
    x(j,.012,depth,.764,.017,.764,0x514841,0,0,0,'barrel')
    for(let k=-2;k<=2;k++)x(j+.098*k,.022,depth,.044,.008,.49,0x252625)
   }
   for(const lane of [-82,0,82]){
    for(const side of [-1,1]){
     const u=lane+side*14.92
     x(u,.009,l.length*.5,.127,.011,l.length-.06,0xb49660)
     for(let i=0;i<l.length-3;i+=6)x(lane+side*10.59,.011,i+1.72,.16,.009,2.68,0xeddabc)
    }
   }
  }
  if(l.id.startsWith('avenue')){
   const {piece:x}=fixtures.local(l.a,l.h,l.grade)
   for(const side of [-1,1]){
    const u=(l.width*.5-1.71)*side,d=l.length/Math.cos(l.grade)
    x(u,.011,d*.5,.43,.017,d,0x27282a)
    for(let i=0;i<d-3;i+=3.6){
     x(u,.021,i+1.72,.397,.011,3.42,0x696361)
     for(let j=0;j<14;j++)x(u,.03,i+.22+j*.232,.321,.012,.085,0x343333)
    }
   }
  }
 }
 const mesh=pavement.mesh('Lowerworks · repaired asphalt',city())
 if(mesh)root.add(mesh)
 paintMarkings(root)
 // Folding-sheet steel awnings with braces and sponsor red accents.
 for(const [i,p] of bays.entries()){
  const h=i*Math.PI/2
  const {piece:x}=fixtures.local(p,h)
  for(const d of [-2.9,2.9]){
   x(-7.58,2.86,d,3.41,.11,.106,iron)
   x(-6.7,2.87,d,.12,.929,.113,teal,0,0,1.02)
   x(-8.4,2.87,d,.12,.929,.113,teal,0,0,-1.02)
  }
  for(let j=-8;j<=8;j++)x(-7.6,3.561,j*.361,3.14,.043,.092,j%3?iron:0xe2b06d)
 }
}
