import * as T from 'three/webgpu'
import {bays,point,v} from '../../world/streets'
import {Batch,generator,iron,teal} from './kit'
import {Ribbon} from './ribbon'


/** The market's painted road legends share a single locally drawn atlas.
 * The shadows, drainage channels and paint never create physical barriers. */
function paintMarkings(root:T.Group){
 if(typeof document==='undefined')return
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d')!
 const r=generator(87010)
 for(const [i,word] of ['TAXI','BUS','SLOW','30'].entries()){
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
 bays.forEach((p,i)=>{
  const h=i*Math.PI/2
  const location=point(p,h,0,5.56)
  mark(location.x,location.z,p.y,h,0,7.68,2.34)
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

export function court(root:T.Group,fixtures:Batch){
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
