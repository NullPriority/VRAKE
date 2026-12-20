import * as T from 'three/webgpu'
import {generator} from '../art/world/kit'
import type {V} from '../contracts'

/** One mipmapped sheet for asphalt markings, crush modules and track branding.
 * Local axes run right and up across the print, including inclined ramp faces. */
export class Stencils {
 private positions:number[]=[]
 private texels:number[]=[]
 private indices:number[]=[]
 private tiles=new Map<string,number>()
 private c:CanvasRenderingContext2D
 private random=generator(784312)
 constructor(){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=2048
  this.c=sheet.getContext('2d')!
 }
 private paint(name:string){
  const c=this.c
  const type=name[0],text=name.slice(1)
  const orange='#fc641b',light='#fff5da',dark='#10212a'
  const ink=type==='!'?orange:light
  const poly=(tint:string,...p:number[])=>{
   c.beginPath()
   for(let j=0;j<p.length;j+=2)c.lineTo(p[j],p[j+1])
   c.closePath();c.fillStyle=tint;c.fill()
  }
  const lettering=(value:string,y:number,size:number,col:string,w=460)=>{
   c.fillStyle=col;c.textAlign='center';c.textBaseline='middle'
   c.font='italic 1000 '+size+'px Arial'
   c.fillText(value,256,y,w)
  }
  const stripe=(y:number,h:number)=>{
   c.save();c.beginPath();c.rect(0,y,512,h);c.clip()
   c.fillStyle=orange;c.fillRect(0,y,512,h)
   for(let j=-2;j<7;j++)poly(dark,106*j,y,106*j+54,y,106*j+54-h,y+h,106*j-h,y+h)
   c.restore()
  }
  if(type==='#'){
   c.fillStyle=dark;c.fillRect(0,0,512,256)
   c.fillStyle=orange;c.fillRect(0,242,512,14)
   for(let k=0;k<3;k++)poly(orange,14+k*18,192,31+k*18,56,44+k*18,56,28+k*18,192)
   c.save();c.translate(36,0)
   lettering(text,136,170,light,376)
   c.restore()
  }else if(name==='target'){
   // Four quadrants give a high-contrast photogrammetry target after an impact.
   c.fillStyle=dark;c.fillRect(0,0,512,256)
   stripe(0,45);stripe(211,45)
   for(let i=0;i<4;i++){
    c.fillStyle=i%2?dark:light
    c.beginPath();c.moveTo(256,128);c.ellipse(256,128,160,76,0,i*Math.PI/2,(i+1)*Math.PI/2)
    c.fill()
   }
   c.strokeStyle=light;c.lineWidth=4;c.beginPath();c.ellipse(256,128,160,76,0,0,2*Math.PI);c.stroke()
   c.fillStyle=orange;c.fillRect(17,124,63,8);c.fillRect(432,124,63,8)
  }else if(name==='stripe')stripe(0,256)
  else if(name==='light'||name==='orange'){
   c.fillStyle=name==='light'?light:orange;c.fillRect(0,0,512,256)
  }else if(text==='arrow'){
   poly(ink,10,241,10,132,256,10,502,132,502,241,256,119)
  }else lettering(text,132,243,ink)
  const sign=type==='#'||name==='target'
  const r=this.random
  c.globalCompositeOperation='destination-out'
  for(let j=0;j<(sign?1200:3600);j++){
   c.fillStyle='rgba(0,0,0,'+(r()*(sign?.32:1))+')'
   c.fillRect(r()*512,r()*256,r()*5,r()*2)
  }
 }
 face(name:string,at:(u:number,v:number)=>V){
  let i=this.tiles.get(name)
  if(i===undefined){
   i=this.tiles.size
   if(i>=32)throw Error('Proving-ground print atlas exhausted')
   this.tiles.set(name,i)
   this.c.save()
   this.c.translate(i%4*512,Math.floor(i/4)*256)
   this.c.beginPath();this.c.rect(0,0,512,256);this.c.clip()
   this.paint(name);this.c.restore()
  }
  const index=this.positions.length/3
  for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
   const {x:u,y:v,z:w}=at(x-.5,y-.5)
   this.positions.push(u,v,w)
   this.texels.push((i%4*512+5+x*502)/2048,1-(Math.floor(i/4)*256+5+(1-y)*246)/2048)
  }
  this.indices.push(index,index+1,index+2,index,index+2,index+3)
 }
 road(name:string,x:number,z:number,w:number,d:number,h=.008,angle=0){
  const c=Math.cos(angle),s=Math.sin(angle)
  this.face(name,(u,v)=>({x:x+w*u*c+d*v*s,y:h,z:z+w*u*s-d*v*c}))
 }
 wall(name:string,x:number,y:number,z:number,w:number,h:number,angle=0){
  this.face(name,(u,v)=>({x:x+w*u*Math.cos(angle),y:y+h*v,z:z-w*u*Math.sin(angle)}))
 }
 add(root:T.Group){
  const map=new T.CanvasTexture(this.c.canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.texels,2))
  g.setIndex(this.indices);g.computeVertexNormals()
  const mat=new T.MeshStandardNodeMaterial({map,side:T.DoubleSide,alphaTest:.4,roughness:.73,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const mesh=new T.Mesh(g,mat)
  mesh.receiveShadow=true;mesh.name='Tidebreak / test cell stencils'
  root.add(mesh)
 }
}
