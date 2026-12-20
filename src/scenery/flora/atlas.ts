import * as T from 'three/webgpu'
import {generator} from '../../art/world/kit'

import type {DistrictTheme} from '../../contracts'
const n=256
const atlas:Partial<Record<DistrictTheme,HTMLCanvasElement>>={}
/** Sixteen botanical swatches. Every leaf and stipple is drawn locally
 * from a repeatable seed. The slopes and public gardens use the same UVs. */
function swatches(theme:DistrictTheme){
 const snow=theme==='snow',arid=theme==='dirt'
 const c=document.createElement('canvas')
 c.width=c.height=n*4
 const ctx=c.getContext('2d')!,r=generator(246817)
 const choose=(options:string[])=>options[Math.floor(r()*options.length)]
 const leaf=(x:number,y:number,w:number,h:number,angle:number,color:string)=>{
  ctx.beginPath()
  ctx.ellipse(x,y,w,h,angle,0,2*Math.PI)
  ctx.fillStyle=color;ctx.fill()
 }
 const stroke=(x:number,y:number,dx:number,dy:number,w:number,tint:string)=>{
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(dx,dy);ctx.lineWidth=w
  ctx.strokeStyle=tint;ctx.stroke()
 }
 const blade=(x:number,y:number,dx:number,dy:number,w:number,tint:string)=>{
  ctx.beginPath()
  ctx.moveTo(x-w,y);ctx.quadraticCurveTo(x+(dx-x)*.38,dy+6,dx,dy)
  ctx.quadraticCurveTo(x+(dx-x)*.38+w,dy+10,x+w,y)
  ctx.fillStyle=tint;ctx.fill()
 }
 const pine=snow?['#142d38','#23414c','#395965','#5d8292','#b7d5e3','#e5f5fc']:arid?['#393222','#594526','#786329','#8e843d','#b9aa56','#d6cd72']:['#122c23','#2a5134','#39643e','#5d803b','#87a34d','#b8c65c']
 const olive=snow?pine:arid?['#38311e','#614627','#946538','#ab814b','#d8ad62','#f8d689']:['#1c3526','#344e2c','#496835','#71883d','#a6b64e','#d1d875']
 const sea=snow?pine:arid?['#343722','#445436','#726a36','#8b8745','#b7985e','#ead07c']:['#162f33','#21433c','#2a5845','#437455','#699152','#99b464']
 const blooms=[['#e55724','#ff9661','#fed962'],['#b1194d','#ef3972','#ff80a5'],['#8260bb','#b284cd','#e5b6ff']]
 for(let tile=0;tile<16;tile++){
  ctx.save()
  ctx.translate((tile%4)*n,Math.floor(tile/4)*n)
  ctx.beginPath();ctx.rect(3,3,250,250);ctx.clip()
  if(snow&&(tile===2||tile===3)){
   // Attach drooping sprays outwards from a central leader. Each bough
   // catches an independent amount of powder on its exposed top side.
   stroke(128,248,129,8,4,'#4b433d')
   for(let i=0;i<41;i++){
    const t=i/41,side=i%2?1:-1,level=185-172*t
    const span=(.6+.4*r())*(114-98*t)
    const drop=(24+32*r())*(1-.69*t)
    const depth=.77+r()*.23
    for(let j=0;j<18;j++){
     const u=j/18,x=128+side*span*u,y=level+drop*(u+.07*Math.sin(u*5))-.11*drop*Math.pow(u,8)
     const size=(5+r()*11)*(1-.4*t)*(1-.35*u)
     leaf(x,y+6,size*.62,size,-side*.61,choose(['#17353a','#1b4144','#254d4b','#346255']))
     for(let k=0;k<4;k++)stroke(x,y,x+side*r()*12,y+size*r()+4,1.7,choose(['#2f5350','#54817b','#375867']))
     if(r()<depth){
      leaf(x,y-2,size*.73,size*.46,side*.37,'#8faebb')
      leaf(x,y-4,size*.8,size*.49,side*.37,choose(['#d2e4ed','#ecf6fd','#c6dce8']))
     }
    }
   }
  }else if(tile<8){
   const fir=tile===2||tile===3,brush=tile>=4
   const palette=[pine,olive,sea,pine,olive,sea,pine,olive][tile]
   // A deep branching core keeps the canopy solid in silhouette. Lighter
   // leaf sprays sweep above it with broad areas of negative space.
   if(fir)stroke(127,251,129,11,9,'#192821')
   const count=fir?96:68
   for(let j=0;j<count;j++){
    const t=j/count
    const xx=2*r()-1
    const y=(fir?217:brush?220:173)-t*(fir?188:brush?165:116)
    const d=fir?.71*Math.sin((.1+.86*t)*Math.PI)**.57:Math.sqrt(Math.max(.05,1-(2*t-1)**2))*(brush?.96:1)
    const x=128+xx*d*(fir?106:96)
    const base=Math.min(3,Math.floor(t*2.9+r()*1.07))
    const radius=(fir?13:15)+r()*17
    stroke(128+xx*34,y+49,x,y,3.3,palette[1])
    leaf(x,y,radius,radius*.64,-xx*.79,palette[Math.max(0,base-1)])
    for(let m=0;m<18;m++){
     const u=(2*r()-1),v=(2*r()-1)*Math.sqrt(1-u*u)
     const a=x+radius*u,b=y+radius*v*.8
     const tint=palette[Math.max(0,Math.min(5,base+(v<-.22?1:0)+(r()>.7?1:0)))]
     leaf(a,b,fir?2.8:3+r()*4.3,fir?10:3.6+r()*4,xx*.61+.3*(r()-.5),tint)
     if(r()<.52)leaf(a-1,b-3,1.25,3.7,r()*2,palette[Math.min(5,base+1)])
    }
   }
   if(snow)for(let j=0;j<49;j++){
    const x=r()*168-84
    const y=(brush?62:50)+x*x*.007+r()*54
    leaf(128+x,y,7+15*r(),5+r()*6,.005*x,choose(['#c3d9ec','#f6fdff','#9fbcd2']))
   }
   if(!snow&&!arid&&tile>5)for(let j=0;j<75;j++){
    const a=r()*Math.PI*2,b=r()**.5
    const x=128+Math.sin(a)*b*84,y=118+Math.cos(a)*b*73
    for(let i=0;i<7;i++)leaf(x+r()*16-8,y+r()*17-8,2+r()*2,4,r()*3,choose(blooms[tile-6]))
   }
  }else if(tile<15){
   const flowering=!snow&&!arid&&tile>=10&&tile<=12
   const coarse=tile===13,seed=tile===14
   for(let i=0;i<88;i++){
    const x=63+r()*131,h=snow?95+r()*135:23+r()**1.3*163,dx=x-61+r()*122
    blade(x,257,dx,h,coarse?7.2:2.4+r()*2.8,choose(snow?['#617179','#7a7163','#ac9779','#e7e9df']:coarse?sea:olive))
    if(seed&&i%4===0){
     stroke(x,251,dx,h,1.5,'#b69351')
     stroke(dx,h,dx+5,h-27,4.8,'#e9c880')
    }
    if(flowering&&i%4===0){
     stroke(x,251,dx,h,2.7,'#617937')
     for(let j=0;j<5;j++){
      const theta=1.256*j
      leaf(dx+Math.sin(theta)*6,h+Math.cos(theta)*6,5,6.6,-theta,choose(blooms[tile-10]))
     }
     leaf(dx,h,3.8,3.4,0,'#ffe994')
    }
   }
  }else{
   ctx.fillStyle='#73533c';ctx.fillRect(0,0,n,n)
   for(let i=0;i<149;i++){
    const x=r()*n,y=r()*n
    stroke(x,y,x+r()*17-8,y+r()*65,1+r()*6,choose(['#926747','#573b34','#845c48','#4e3b2e']))
   }
  }
  ctx.restore()
 }
 return c
}

export function foliage(theme:DistrictTheme='city'){
 const leaves=new T.MeshStandardNodeMaterial({side:T.DoubleSide,vertexColors:true,alphaTest:.43,alphaToCoverage:true,roughness:.91})
 leaves.name='Tidebreak · maritime foliage'
 if(typeof document!=='undefined'){
  const map=new T.CanvasTexture(atlas[theme]??=swatches(theme))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  map.name='Tidebreak · hand-drawn pines, scrub and wildflowers'
  leaves.map=map
 }
 return leaves
}
