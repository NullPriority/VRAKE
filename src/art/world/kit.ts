import * as T from 'three/webgpu'
import type {V} from '../../contracts'
import {point,v} from '../../world/streets'

export const navy=0x16334a,iron=0x205259,teal=0x168997,red=0xe44f27,amber=0xff9b1f,lemon=0xffc346,
  ivory=0xf9e5c8,white=0xfff4db,asphalt=0x474d5b,gutter=0x323947,concrete=0xbfae96,sea=0x2088a2
export const palette=[0xf5cd8f,0xd57850,0xe9dac1,0xffdbaf,0xe2a136,0x92c7bb,0xd5b687,0xed7950]
export function generator(seed:number){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
}
const box=new T.BoxGeometry()
const barrel=new T.CylinderGeometry(.5,.5,1,10)
const cone=new T.CylinderGeometry(.1,.55,1,8)
const cap=new T.CylinderGeometry(.36,.52,1,8)
const geo=new T.IcosahedronGeometry(.55,0)
const lamp=new T.SphereGeometry(.5,10,7)
export const shapes={box,barrel,cone,cap,geo,lamp}
const colorCache=new Map<number,T.Color>()
const rot=new T.Quaternion(), pt=new T.Vector3(), dim=new T.Vector3(), mx=new T.Matrix4(), nn=new T.Matrix3(), euler=new T.Euler()
const up=new T.Vector3(0,1,0)
const paint=(color:number)=>{
  if(!colorCache.has(color))colorCache.set(color,new T.Color(color))
  return colorCache.get(color)!
}

/** One indexed opaque batch per spatial cell, actor, or persistent prop parent.
 * Geometry recipes remain in metric local frames. Nothing below feeds collision. */
export class Batch {
  private p:number[]=[]
  private n:number[]=[]
  private c:number[]=[]
  private i:number[]=[]
  private insert(geometry:T.BufferGeometry,color:number){
    const pos=geometry.getAttribute('position'), norm=geometry.getAttribute('normal')
    const offset=this.p.length/3, col=paint(color)
    nn.getNormalMatrix(mx)
    for(let j=0;j<pos.count;j++){
      pt.fromBufferAttribute(pos,j).applyMatrix4(mx)
      this.p.push(pt.x,pt.y,pt.z)
      pt.fromBufferAttribute(norm,j).applyMatrix3(nn).normalize()
      this.n.push(pt.x,pt.y,pt.z)
      this.c.push(col.r,col.g,col.b)
    }
    if(geometry.index)for(const idx of geometry.index.array)this.i.push(offset+idx)
    else for(let j=0;j<pos.count;j++)this.i.push(offset+j)
  }
  piece(p:V,w:number,h:number,d:number,color:number,yaw=0,pitch=0,roll=0,shape:keyof typeof shapes='box'){
    mx.compose(pt.set(p.x,p.y,p.z),rot.setFromEuler(euler.set(pitch,-yaw,roll,'YXZ')),dim.set(w,h,d))
    this.insert(shapes[shape],color)
  }
  beam(a:V,b:V,r:number,color:number,depth=r){
    const dir=dim.set(b.x-a.x,b.y-a.y,b.z-a.z)
    const len=dir.length()
    rot.setFromUnitVectors(up,dir.normalize())
    mx.compose(pt.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2),rot,dim.set(r,len,depth))
    this.insert(box,color)
  }
  local(p:V,yaw=0,grade=0) {
    const at=(x:number,y:number,z:number)=>point(p,yaw,x,z*Math.cos(grade)-y*Math.sin(grade),y*Math.cos(grade)+z*Math.sin(grade))
    const piece=(x:number,y:number,z:number,w:number,h:number,d:number,col:number,angle=0,tilt=0,roll=0,shape:keyof typeof shapes='box')=>
      this.piece(at(x,y,z),w,h,d,col,yaw+angle,grade+tilt,roll,shape)
    return {at,piece}
  }
  mesh(name:string,material:T.Material,cast=true){
    const g=new T.BufferGeometry()
    g.setIndex(this.i)
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    if((material as T.MeshStandardNodeMaterial).map){
      const uv=new Float32Array(this.p.length*2/3)
      for(let i=0,j=0;i<this.p.length;i+=3,j+=2){
        const x=Math.abs(this.n[i]),y=Math.abs(this.n[i+1]),z=Math.abs(this.n[i+2])
        uv[j]=(x>z&&x>y?this.p[i+2]:this.p[i])*.12
        uv[j+1]=(y>z&&y>x?this.p[i+2]:this.p[i+1])*.12
      }
      g.setAttribute('uv',new T.BufferAttribute(uv,2))
    }
    g.computeBoundingSphere()
    const m=new T.Mesh(g,material)
    m.name=name
    m.receiveShadow=true
    m.castShadow=cast
    return m
  }
}

/** Seeded aggregate and patch wear. Multiscale value noise is evaluated once,
 * then filtered at distance by the GPU instead of recalculating per frame. */
export function paving(){
  const n=512, r=generator(224149)
  const bytes=new Uint8Array(n*n*4)
  const values=new Float32Array(n*n)
  const curve=(a:number)=>a*a*(3-2*a)
  for(const grid of [4,16,64,256,512]){
    const cells=Float32Array.from({length:grid*grid},()=>r()-.5)
    for(let j=0;j<n;j++){
      const y=j*grid/n, row=Math.floor(y), f=curve(y-row)
      const a=row*grid,b=(row+1)%grid*grid
      for(let i=0;i<n;i++){
        const x=i*grid/n,col=Math.floor(x),next=(col+1)%grid,h=curve(x-col)
        const u=cells[a+col]*(1-h)+cells[a+next]*h
        const w=cells[b+col]*(1-h)+cells[b+next]*h
        values[j*n+i]+=(u*(1-f)+w*f)*(grid===512?87:grid===4?27:36)
      }
    }
  }
  for(let i=0;i<n*n;i++){
    const gray=Math.round(Math.max(72,Math.min(255,226+values[i]-(r()<.021?74:0))))
    bytes[i*4]=gray;bytes[i*4+1]=gray;bytes[i*4+2]=gray;bytes[i*4+3]=255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function label(root:T.Group,text:string,p:V,yaw:number,w:number,h:number,bg='#153443',ink='#fff3d6'){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=Math.round(1024*h/w)
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle=bg
  ctx.fillRect(0,0,1024,canvas.height)
  ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.strokeRect(9,9,1006,canvas.height-18)
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink
  ctx.font='italic 900 '+Math.round(canvas.height*.68)+'px Arial'
  ctx.fillText(text.toUpperCase(),512,canvas.height*.53,940)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicNodeMaterial({map,side:T.DoubleSide}))
  mesh.name='sign/'+text
  mesh.position.copy(p)
  mesh.rotation.y=-yaw
  root.add(mesh)
  return mesh
}

export function actor(b:Batch,index:number){
  const w=[1.86,2.05,1.74][index],h=[1.56,2.15,1.45][index],d=[4.1,5.2,3.8][index]
  const paint=[0xffca45,0xf1e5cf,0xd24a35][index],glass=0x244759
  const {piece:x}=b.local(v(0,-h/2-.05,0))
  x(0,.26,0,w*.88,.22,d*.91,navy)
  x(0,.63,0,w,.6,d*.96,paint)
  if(index===1){
    x(0,1.41,-.64,w*.99,1.46,d*.73,iron)
    for(let i=0;i<11;i++)x(0,1.43,.91-i*.34,w,.97,.04,teal)
    x(0,1.4,1.73,w*.95,.78,1.51,glass)
    x(0,1.89,1.7,w,.19,1.63,ivory)
    x(0,1.39,-d*.49,w*.91,1.23,.07,ivory)
    x(0,1.59,-d*.5,w*.56,.2,.065,teal)
  }else{
    x(0,1.09,-.24,w*.86,.61,2.04,glass)
    x(0,h-.13,-.23,w*.85,.16,2.09,paint)
    x(0,1.07,.84,w*.84,.75,.38,glass,0,.55)
    x(0,1.06,-1.31,w*.84,.69,.4,glass,0,-.51)
    x(0,1.07,-.3,w*.9,.68,.1,navy)
  }
  for(const side of [-1,1]){
    for(const axle of [-1,1]){
      x(side*w*.44,.34,axle*d*.31,.68,.25,.68,0x141c27,0,0,1.57,'barrel')
      x(side*w*.506,.34,axle*d*.31,.39,.04,.39,concrete,0,0,1.57,'barrel')
    }
    x(side*w*.31,.71,-d*.49,.52,.19,.075,0xff2f1a)
    x(side*w*.31,.7,d*.49,.46,.18,.075,0xfff1a2)
  }
  x(0,.53,-d*.49,.4,.16,.086,white)
  x(0,.36,-d*.49,w*.97,.11,.13,navy)
}

export function breakable(b:Batch,crate:boolean){
  const {piece:x}=b.local(v(0,0,0))
  if(crate){
    x(0,-.09,0,1,.74,.85,0x8d4826)
    for(let i=0;i<4;i++)x(0,-.35+i*.196,0,1.055,.14,.91,i%2?0xeaa451:0xd68e46)
    for(const side of [-1,1])x(side*.47,-.03,0,.13,.9,.98,0xffd083)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)x(i*.26,.33,j*.26,.29,.27,.29,i===j?lemon:0xfc781c,0,0,0,'geo')
  }else{
    for(const side of [-1,1]){
      x(side*.58,-.48,0,.3,.14,.59,iron)
      x(side*.58,-.07,0,.13,.96,.13,amber)
    }
    x(0,.19,0,1.57,.5,.11,red)
    for(let j=-2;j<=2;j++)x(j*.29,.19,0,.13,.51,.13,white,0,0,-.37)
  }
}

export function passenger(b:Batch,index:number){
  const coat=[0xed7131,0x3b9ab3,0xa4436c,0xd69b3a][index],skin=0xdf9d70
  const {piece:x}=b.local(v(0,0,0))
  for(const s of [-1,1]){
    x(s*.13,.48,0,.18,.8,.21,navy,0,0,.025*s,'barrel')
    x(s*.13,.11,-.045,.2,.17,.35,0x241f29)
  }
  x(0,1,0,.58,.69,.39,coat,0,0,0,'cap')
  x(0,1.51,0,.44,.49,.43,skin,0,0,0,'lamp')
  x(0,1.69,.02,.53,.29,.5,navy,0,0,0,'lamp')
  x(0,1.76,0,.54,.21,.52,coat,0,0,0,'cap')
  x(0,1.71,-.18,.53,.06,.31,ivory)
  for(const s of [-1,1])x(s*.09,1.54,-.197,.035,.052,.035,navy)
  x(-.34,1.07,0,.17,.46,.17,coat,0,0,-.28,'barrel')
  x(-.4,.78,0,.14,.19,.14,skin,0,0,0,'lamp')
  x(-.39,.52,0,.28,.41,.38,amber)
  x(.39,1.4,0,.17,.5,.17,coat,0,0,-.65,'barrel')
  x(.51,1.74,0,.11,.33,.11,skin,0,0,.16,'barrel')
  x(.47,1.95,0,.16,.21,.13,skin,0,0,0,'lamp')
  x(0,1.1,.22,.52,.56,.24,iron)
}
