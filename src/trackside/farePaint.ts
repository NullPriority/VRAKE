import * as T from 'three/webgpu'
import type {RouteOption} from '../contracts'

export type Kind=RouteOption['risk']|'goal'|'pickup'
export const inks={safe:'#27E7BE',fast:'#FF6526',stunt:'#FFD22A',goal:'#B67AFF',pickup:'#FFAE29'} as const
export const downhillInks={...inks,safe:'#319EFF',fast:'#FF3944'} as const
const navy='#0b202d'
/** One small canvas per sign, redrawn on dispatch only. */
export function badge(downhill=false){
 const board=new T.PlaneGeometry(1,1)
 const mat=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
 const mesh=new T.Mesh(board,mat)
 mesh.visible=false
 mesh.renderOrder=12
 let g:CanvasRenderingContext2D|undefined
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas')
  c.width=576;c.height=192
  g=c.getContext('2d')!
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  mat.map=map
 }
 const set=(kind:Kind,body:string)=>{
  const ink=(downhill?downhillInks:inks)[kind]
  const text=body.toUpperCase()
  mesh.name='route/'+kind+'/'+body
  if(!g)return
  const c=g
  c.clearRect(0,0,576,192)
  const poly=(tint:string,...coords:number[])=>{
   c.fillStyle=tint
   c.beginPath()
   for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
   c.closePath();c.fill()
  }
  c.save()
  c.shadowColor='#0c101cb8';c.shadowBlur=9;c.shadowOffsetY=5
  poly(navy,14,115,37,18,562,18,539,115,320,115,288,151,256,115)
  c.restore()
  poly(ink,15,115,38,18,153,18,130,115)
  poly(ink,129,115,132,109,540,109,539,115,320,115,288,151,256,115)
  poly(navy,268,114,308,114,288,136)
  poly('#fff9ed',277,154,288,165,299,154,299,165,288,176,277,165)
  c.fillStyle='#fff8eb';c.textAlign='center';c.textBaseline='middle'
  c.font='italic 900 67px Arial'
  c.fillText(text,342,68,365)
  switch(kind){
   case 'pickup':
    c.fillStyle=navy;c.beginPath();c.arc(82,49,13,0,2*Math.PI);c.fill()
    poly(navy,54,97,57,79,74,68,91,68,106,80,109,97)
    break
   case 'safe':
    if(downhill){
     poly(navy,47,76,69,76,92,53,76,53,76,40,116,40,116,80,103,80,103,63,76,90,47,90)
     break
    }
    poly(navy,57,45,85,35,113,45,110,74,101,87,85,97,67,84,60,72)
    poly(ink,68,63,74,57,81,65,96,50,103,56,81,79)
    break
   case 'fast':
    for(let x=53;x<=81;x+=28)poly(navy,x,41,x+18,41,x+42,66,x+18,91,x,91,x+23,66)
    break
   case 'stunt':
    if(downhill){
     c.lineWidth=13;c.strokeStyle=navy;c.lineJoin='round'
     c.beginPath();c.moveTo(70,96);c.bezierCurveTo(70,71,114,82,103,66)
     c.bezierCurveTo(91,51,46,65,74,41);c.stroke()
     poly(navy,64,29,98,35,75,56)
     break
    }
    poly(navy,47,76,69,76,92,53,76,53,76,40,116,40,116,80,103,80,103,63,76,90,47,90)
    break
   case 'goal':
    poly(navy,54,98,64,36,75,36,65,98)
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
     const x=74-j*2+12*i,y=36+j*12
     poly((i+j)%2?navy:'#fff',x,y,x+12,y,x+10,y+12,x-2,y+12)
    }
  }
  mat.map!.needsUpdate=true
 }
 return {mesh,set}
}
