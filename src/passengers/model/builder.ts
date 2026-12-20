import * as T from 'three/webgpu'
export type P=[number,number,number]
export type Part=T.Group
export type Row=[y:number,rx:number,rz:number,z?:number,x?:number]
export const TAU=Math.PI*2
export type Tint=number
export const mix=(a:number,b:number,t:number)=>a+t*(b-a)
const pow=(x:number,g:number)=>Math.sign(x)*Math.abs(x)**g
const origin:P=[0,0,0]
const colors=new Map<number,T.Color>()
function linear(rgb:number){
 if(!colors.has(rgb))colors.set(rgb,new T.Color(rgb))
 return colors.get(rgb)!
}
export const arc=<T>(n:number,fn:(t:number)=>T)=>Array.from({length:n+1},(_,i)=>fn(i/n))
export type Binding=number|[number,number,number]

/** Bone transforms follow the public articulation groups. Every surface is
 * built in the same rest space and remains indexed during locomotion. */
export class Builder{
 pos:number[]=[]
 color:number[]=[]
 index:number[]=[]
 joints:number[]=[]
 weights:number[]=[]
 finishes:number[]=[]
 private spec:P=[.71,0,0]
 finish(roughness=.71,metalness=0,gloss=0){
  this.spec=[roughness,metalness,gloss]
 }
 offset:P=origin
 target:Binding=0
 joint(binding:Binding,p:P){
  this.target=binding;this.offset=p
 }
 vertex(c:Tint,p:P,gain=1,bind=this.target){
  const col=linear(c)
  this.pos.push(p[0]+this.offset[0],p[1]+this.offset[1],p[2]+this.offset[2])
  this.color.push(col.r*gain,col.g*gain,col.b*gain)
  this.finishes.push(...this.spec)
  if(typeof bind==='number'){
   this.joints.push(bind,0,0,0);this.weights.push(1,0,0,0)
  }else {
   this.joints.push(bind[0],bind[1],0,0);this.weights.push(1-bind[2],bind[2],0,0)
  }
 }
 grid(c:Tint,n:number,m:number,fn:(u:number,v:number)=>P,shade?:(u:number,v:number)=>number,skin?:(u:number,v:number)=>Binding,loop=false){
  const base=this.pos.length/3,span=loop?n:n+1
  for(let j=0;j<=m;j++)for(let i=0;i<span;i++){
   const a=i/n,b=j/m
   this.vertex(c,fn(a,b),shade?.(a,b)??1,skin?.(a,b))
   if(j===0||i===n)continue
   const x=base+(j-1)*span+i,y=base+(j-1)*span+(i+1)%span
   this.index.push(x,y,y+span,x,y+span,x+span)
  }
 }
 oval(c:Tint,rows:Row[],n=16,exp=1,bones?:Binding[]){
  const m=rows.length-1
  this.grid(c,n,m,(t,b)=>{
   const [y,w,h,z=0,x=0]=rows[Math.round(b*m)]
   return [x+pow(Math.sin(TAU*t),exp)*w,y,z-pow(Math.cos(TAU*t),exp)*h]
  },(_,v)=>.82+.18*Math.sin(Math.PI*(.18+.67*v)),(_,v)=>bones?.[Math.round(v*m)]??this.target,true)
 }
 ball(c:Tint,[x,y,z]:P,[w,h,d]:P,n=10,m=6,tilt=0){
  const ct=Math.cos(tilt),st=Math.sin(tilt)
  this.grid(c,n,m,(a,v)=>{
   const phi=Math.PI*(v-.5),r=Math.cos(phi)
   const px=w*r*Math.sin(a*TAU),py=h*Math.sin(phi)
   return [x+px*ct-py*st,y+px*st+py*ct,z-d*r*Math.cos(a*TAU)]
  },(_,v)=>.68+.37*v,undefined,true)
 }
 tube(c:Tint,path:P[],radius:number|number[],n=6){
  const v=path.map(p=>new T.Vector3(...p))
  let binormal=new T.Vector3(0,0,1)
  const sets=v.map((p,i)=>{
   const d=v[Math.min(i+1,v.length-1)].clone().sub(v[Math.max(i-1,0)]).normalize()
   if(Math.abs(d.dot(binormal))>.94)binormal.set(0,1,0)
   const normal=new T.Vector3().crossVectors(d,binormal).normalize()
   binormal=new T.Vector3().crossVectors(normal,d)
   const r=typeof radius==='number'?radius:radius[i]
   return arc(n,t=>p.clone().addScaledVector(normal,r*Math.cos(TAU*t)).addScaledVector(binormal,r*Math.sin(TAU*t)).toArray() as P)
  })
  this.grid(c,n,v.length-1,(u,w)=>sets[Math.round(w*(v.length-1))][Math.round(u*n)],undefined,undefined,true)
 }
 patch(c:Tint,ps:P[]){
  const start=this.pos.length/3
  for(const p of ps)this.vertex(c,p)
  for(let i=2;i<ps.length;i++)this.index.push(start,start+i-1,start+i)
 }
 geom(skinned=true){
  const g=new T.BufferGeometry()
  const uv:number[]=[]
  for(let i=0;i<this.pos.length;i+=3){
   const x=this.pos[i],y=this.pos[i+1],z=this.pos[i+2]
   uv.push((x*.97+z*.54)*2.95,(y+.13*z-.16*x)*2.95)
  }
  g.setIndex(this.index)
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(this.finishes,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(skinned){
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4))
   g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4))
  }
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
  return g
 }
}
