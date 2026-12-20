import * as T from 'three/webgpu'
import {generator} from '../art/world/kit'

/** Hand-painted in code. One atlas serves all elevations, foliage and tiled
 * roofs, with a gutter round each motif for oblique and distant mipmaps. */
let atlas:HTMLCanvasElement|undefined
export function tidebreakAtlas(){
 const texture=new T.CanvasTexture(atlas??=paint())
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=4
 return texture
}
function paint(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=2048
 const c=canvas.getContext('2d',{willReadFrequently:true})!,r=generator(2034188)
 function tile(id:number,draw:()=>void){
  c.save();c.translate((id%4)*512,Math.floor(id/4)*512)
  c.beginPath();c.rect(0,0,512,512);c.clip()
  draw()
  c.restore()
 }
 const rect=(x:number,y:number,w:number,h:number,fill:string|CanvasGradient)=>{
  c.fillStyle=fill;c.fillRect(x,y,w,h)
 }
 function wash(y:number,h:number,a:string,b:string){
  const g=c.createLinearGradient(0,y,0,y+h)
  g.addColorStop(0,a);g.addColorStop(1,b)
  return g
 }
 const spot=(x:number,y:number,w:number,h:number,angle:number,color:string)=>{
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill()
 }
 // Three-storey shop walls. Cornice shadows, textured stucco, timber
 // mullions and partially open shutters survive into the middle distance.
 const walls=['#f5deac','#cc714d','#f7efd2','#afc5ad','#f4b454','#9c5740','#f4c680','#dde2c8']
 const accents=['#0e5a59','#552d23','#39676c','#465363','#c44722','#612e2b','#1c5466','#28626a']
 for(let i=0;i<8;i++)tile(i,()=>{
  const wood=accents[i],cream='#fae7be'
  rect(0,0,512,512,walls[i])
  if(i===5||i===3)for(let y=1;y<512;y+=9){
   rect(0,y,512,2,'rgba(60,28,19,.16)');rect(0,y+2,512,1,'rgba(255,224,159,.28)')
  }
  for(let j=0;j<1250;j++)rect(512*r(),512*r(),1+r()*17,1+r()*4,r()<.6?'#483a2210':'#fff6db28')
  const window=(x:number,y:number,w:number,h:number,shutter:boolean,arched:boolean)=>{
   rect(x-6,y-6,w+12,h+18,'#603f2a46')
   rect(x-5,y-5,w+10,h+10,i%3===0?wood:cream)
   rect(x-3,y-3,w+6,h+6,'#583928')
   c.save()
   if(arched){
    c.beginPath()
    c.moveTo(x,y+h);c.lineTo(x,y+w*.46);c.bezierCurveTo(x,y-w*.12,x+w,y-w*.12,x+w,y+w*.46)
    c.lineTo(x+w,y+h);c.closePath();c.clip()
   }
   rect(x,y,w,h,r()>.86?wash(y,h,'#d17c36','#ffeec2'):wash(y,h,'#192b38',r()>.65?'#619597':'#345367'))
   rect(x+4,y+3,w-8,h*.15,'#b1ecff2b')
   rect(x,y+h*.47,w,h*.45,'#190f2228')
   rect(x+1,y,w-1,h*.21,wash(y,h*.21,'#111124a6','#080b1300'))
   if(r()<.75){
    c.fillStyle=r()>.4?'#f6daac8f':'#f8e7ca56'
    c.beginPath();c.moveTo(x,y);c.lineTo(x+w*.31,y);c.lineTo(x+w*.17,y+h*.69);c.lineTo(x+w*.23,y+h);c.lineTo(x,y+h);c.fill()
   }
   rect(x+w*.5-2,y,4,h,wood);rect(x,y+h*.35,w,3.2,wood)
   rect(x+w*.5-2,y,1,h,'#ffd593');rect(x,y+h*.35+2,w,1,cream)
   c.restore()
   rect(x-11,y+h+4,w+22,5,cream);rect(x-12,y+h+9,w+24,5,'#4a251a75')
   if(shutter){
    for(const sx of [x-24,x+w+5]){
     rect(sx,y-2,19,h+5,wood)
     for(let j=y+4;j<y+h-1;j+=6){
      rect(sx+2,j,15,2,'#e7d1a358');rect(sx+2,j+2,15,2,'#241e2966')
     }
    }
   }
  }
  for(let j=0;j<2;j++){
   const n=i===2||i===6?4:3
   for(let k=0;k<n;k++){
    const w=n===3?82:68
    window(31+(k+.5)*450/n-w/2,57+154*j,w,90,i%2===0,i===2||i===6)
   }
   const y=22+j*154
   rect(0,y,512,28,wash(y,28,'#331f1ca8','#35281600'))
   rect(0,y-7,512,7,cream);rect(0,y-2,512,3,wood)
  }
  rect(0,335,512,177,wood);rect(0,341,512,143,'#2e2323')
  for(let k=0;k<5;k++)window(47+k*86,361,68,109,false,false)
  rect(0,318,512,100,wash(318,100,'#271924be','#190f1c00'))
  rect(0,481,512,31,'#604c3f')
  for(const x of [23,468]){
   rect(x,15,19,467,cream);rect(x+2,15,4,467,'#653a2f47')
   rect(x+12,15,7,467,'#2d1f2347')
  }
  rect(0,0,512,88,wash(0,88,'#482922b0','#2c192200'))
  rect(0,420,512,92,wash(420,92,'#31242900','#271627a1'))
 })
 for(const id of [8,9])tile(id,()=>{
  rect(0,0,512,512,id===8?'#873521':'#244853')
  for(let j=0;j<22;j++)for(let i=-1;i<22;i++){
   const x=i*25+(j%2)*12,y=j*24
   const g=c.createLinearGradient(x,y,x+24,y)
   g.addColorStop(0,id===8?'#8b3927':'#183241')
   g.addColorStop(.34,id===8?'#f5985c':'#58999a')
   g.addColorStop(.85,id===8?'#b8502d':'#315c60')
   rect(x,y,24,21,g);rect(x,y,24,21,'rgba(63,33,23,'+(r()*.28)+')')
   rect(x,y+18,24,2,'#ffffff2b')
  }
 })
 tile(10,()=>{
  rect(0,0,512,512,'#433739')
  for(let j=0;j<14;j++){
   let x=-r()*56
   while(x<512){
    const w=41+r()*66, y=38*j
    rect(x,y,w-2,36,wash(y,36,'#f4ddbf','#a8988b'))
    rect(x,y,w-2,36,'rgba(62,46,52,'+r()*.43+')')
    rect(x,y,w-2,3,'#ffffff6c');x+=w
   }
  }
  for(let i=0;i<4700;i++)rect(r()*512,r()*512,1+r()*6,1+r()*3,'#3f313419')
 })
 tile(11,()=>{
  rect(0,0,512,512,'#ddd3c4')
  for(let i=0;i<1320;i++){
   const x=r()*512,y=r()*512,w=4+r()**3*74
   spot(x,y,w,w*(.18+r()*.41),r()*.99-.22,r()<.54?'#836e5226':'#3538491f')
  }
  for(let i=0;i<2100;i++)rect(r()*512,r()*512,1+r()*6,1+r()*12,'#44313415')
 })
 // Lobed, cut-out foliage silhouettes. A different profile for flowers and conifers.
 for(const id of [12,13,14])tile(id,()=>{
  const green=['#213c2b','#335536','#426936','#6f903a','#849d40','#a4b44c','#c5cf70']
  const pink=['#7e2e63','#a73672','#d5467b','#dc427f','#f66b90','#ffaba3','#ffdcce']
  const colors=id===13?pink:green
  for(let j=0;j<70;j++){
   const a=r()*Math.PI*2,length=Math.sqrt(r())
   const x=256+Math.sin(a)*length*(id===14?100:155)
   const y=256+Math.cos(a)*length*163
   const size=42+r()*38
   spot(x,y,size*.89,size*.9,a,colors[0])
   for(let i=0;i<80;i++){
    const t=r()*Math.PI*2,h=r()*size
    const u=x+Math.cos(t)*h,v=y+Math.sin(t)*h
    const k=Math.min(6,Math.max(0,Math.floor(2+(y-v)*.037+(256-v)*.008+r()*2)))
    spot(u,v,5+r()*9,3+r()*6,t,colors[k])
   }
  }
 })
 tile(15,()=>rect(0,0,512,512,'#fff'))
 return canvas
}
