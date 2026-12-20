import * as T from 'three/webgpu'
import {generator} from '../../art/world/kit'
import type {Stand} from './stone'

/** Original conifer profiles for the distant windward slopes.
 * The two silhouettes in each stand cross at the trunk. */
function canopy(){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=256
 const c=canvas.getContext('2d')!,r=generator(24156)
 for(let j=0;j<4;j++){
  const mid=64+128*j,lean=3+r()*8
  c.fillStyle='#514836';c.fillRect(mid-2,37,4,215)
  for(let i=0;i<63;i++){
   const t=i/63
   const y=220-210*t
   const w=(27+24*r())*Math.pow(1-t,.63)
   const x=mid+lean*t*t
   c.beginPath()
   c.moveTo(x,y-33+14*t)
   c.lineTo(x+w,y+10*r())
   c.lineTo(x,y-4*r())
   c.lineTo(x-w*.86,y+9*r())
   c.closePath()
   c.fillStyle=r()>.42?'#355344':'#1d3838';c.fill()
   for(const s of [-1,1]){
    c.beginPath();c.moveTo(x,y-24+12*t);c.lineTo(x+w*s*.92,y+6);c.lineTo(x,y-9)
    c.fillStyle=r()>.48?'#64803b':'#486739';c.fill()
   }
  }
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return map
}

export function forest(root:T.Group,stands:Stand[]){
 if(!stands.length)return
 const pos:number[]=[],uv:number[]=[],col:number[]=[],idx:number[]=[]
 const r=generator(128178)
 for(const {x,y,z,size,angle,shade} of stands){
  for(let j=0;j<2;j++){
   const a=angle+j*Math.PI/2,w=.31*size
   const dx=w*Math.cos(a),dz=w*Math.sin(a),start=pos.length/3
   const u=Math.floor(r()*4)*.25
   const low=y-size*.21, high=y+size*.98
   pos.push(x-dx,low,z-dz,x-dx,high,z-dz,x+dx,high,z+dz,x+dx,low,z+dz)
   uv.push(u+.005,0,u+.005,1,u+.245,1,u+.245,0)
   const s=shade*(.87+.32*r()),e=.51*s
   col.push(e,e,e,s,s,s,s,s,s,e,e,e)
   idx.push(start,start+1,start+2,start,start+2,start+3)
  }
 }
 const g=new T.BufferGeometry()
 g.setIndex(idx)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 const normal=new Float32Array(pos.length)
 for(let i=1;i<normal.length;i+=3)normal[i]=1
 g.setAttribute('normal',new T.BufferAttribute(normal,3))
 g.computeBoundingSphere()
 const m=new T.MeshBasicNodeMaterial({map:canopy(),vertexColors:true,alphaTest:.34,side:T.DoubleSide})
 const mesh=new T.Mesh(g,m)
 mesh.name='Tidebreak / windward treeline'
 root.add(mesh)
}
