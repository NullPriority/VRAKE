import * as T from 'three/webgpu'
import {generator} from '../art/world/kit'

/** One traction cassette. The index stripes, expansion joints, countersunk
 * screws, tyre polish and wire tread share a metre scale across the panels. */
export function tractionPlate(){
 const w=1536,h=768
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d',{willReadFrequently:true})!
 const r=generator(91337)
 const charcoal='#16232d',orange='#ff681d',cream='#fff1ce'
 const rect=(x:number,y:number,a:number,b:number,color:string)=>{
  c.fillStyle=color;c.fillRect(x,y,a,b)
 }
 const poly=(color:string,...coords:number[])=>{
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
  c.closePath();c.fill()
 }
 // Six plates across with a leading toe strip and a pair of recessed
 // drains. A narrow section of dark steel stays clear of spray paint.
 rect(0,0,w,h,'#53646e')
 for(let i=0;i<6;i++){
  const x=i*256
  const shade=c.createLinearGradient(x,0,x+256,0)
  shade.addColorStop(0,'#12212e47');shade.addColorStop(.03,'#e0eff508')
  shade.addColorStop(.92,'#08152313');shade.addColorStop(1,'#07121a48')
  c.fillStyle=shade;c.fillRect(x,0,256,h)
  for(let k=0;k<135;k++)rect(x+r()*256,r()*h,r()*3,r()*200,'#e7f2ff09')
 }
 for(let side=0;side<2;side++){
  c.save()
  if(side){c.translate(w,0);c.scale(-1,1)}
  rect(0,0,16,h,'#ced1be');rect(16,0,97,h,orange)
  rect(113,0,63,h,'#1a282c')
  rect(176,0,12,h,cream)
  rect(199,0,6,h,orange)
  for(let i=-1;i<6;i++){
   const y=i*154
   poly(charcoal,16,y,113,y-69,113,y-2,16,y+67)
   for(let j=0;j<14;j++){
    rect(120,y+j*11,48,4,'#060f14')
    rect(120,y+j*11+4,48,1,'#8b9590')
   }
   rect(142,y,5,154,'#606e6e')
   rect(180,y+25,25,5,cream)
  }
  // Flared elbows narrow to a broken point. A worn central lane gives
  // the driver a reference even in the last metres before the lip.
  poly(orange,281,559,729,224,764,224,764,323,281,685)
  poly(cream,281,510,731,175,764,175,764,197,732,197,281,534)
  poly(cream,320,408,469,296,469,321,320,433)
  for(let i=0;i<5;i++)rect(222,493+i*29,25,12,cream)
  for(let i=0;i<118;i++){
   const x=655+(r()+r()-1)*91
   rect(x,r()*h,1+r()*3,69+r()*520,'#131b2440')
   rect(x,-r()*h,1+r()*2,273,'#131b241a')
  }
  for(let i=0;i<2450;i++){
   const x=r()*w/2
   rect(x,r()*h,1+r()*3,.5+r()**4*31,r()>.55?'#18242e54':'#cdcebc36')
  }
  c.restore()
 }
 const bolt=(x:number,y:number)=>{
  c.fillStyle='#19222d';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill()
  c.fillStyle='#afb2a9';c.beginPath();c.arc(x,y+1,3,0,Math.PI*2);c.fill()
  rect(x-1,y,2,2,'#2a3437')
 }
 for(let j=0;j<=6;j++){
  const x=j*256
  rect(x-2,0,4,h,charcoal);rect(x+2,0,1,h,'#99a7a8')
  for(let y=42;y<h;y+=137)for(const dir of [-1,1])bolt(x+dir*10,y)
 }
 rect(0,0,w,14,charcoal);rect(0,14,w,7,'#849394')
 rect(0,h-9,w,9,'#26343c')
 for(let x=42;x<w;x+=81){
  rect(x,0,41,10,'#7b8985');rect(x+40,0,3,10,'#afbbb6')
  bolt(x+22,16)
 }
 // Keep fine material response out of the geometry. Each raised steel
 // lozenge has opposite highlight/shadow faces in the tangent map.
 const image=c.getImageData(0,0,w,h),pixels=image.data
 const bump=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x),sx=x%16-8,sy=y%16-8
  const cross=((x>>4)+(y>>4))%2?1:-1
  const tread=Math.abs(sx-cross*sy)<3&&Math.abs(sx+cross*sy)<11
  const normal=tread?Math.sign(sx-cross*sy)*34:0
  const grit=(r()+r()-1)*24
  for(let k=0;k<3;k++)pixels[i+k]+=grit+normal*.37
  bump[i]=128+normal+grit*.35;bump[i+1]=128+normal*cross+grit*.24
  bump[i+2]=249;bump[i+3]=255
 }
 c.putImageData(image,0,0)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const relief=new T.DataTexture(bump,w,h)
 relief.flipY=true
 for(const t of [map,relief]){
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter
  t.generateMipmaps=true;t.needsUpdate=true;t.anisotropy=8
 }
 const m=new T.MeshStandardNodeMaterial({map,normalMap:relief,metalness:.33,roughness:.54})
 m.name='Tidebreak / gritted chequer plate'
 return m
}
