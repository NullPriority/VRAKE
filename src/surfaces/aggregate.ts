/** Deterministic texture authoring. Distances on the source patches are in metres.
 * No DOM canvas, asset fetch, clock or simulation PRNG is involved. */
export type Surface='asphalt'|'gravel'|'dirt'|'grass'|'paint'
export type MapData={w:number;h:number;rgba:Uint8Array}
export type Patch={size:number;color:MapData;normal:MapData}
export function random(seed:number){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
}
export function ease(x:number){
 return x<=0?0:x>=1?1:x*x*(3-2*x)
}
// Add a periodic octave into an existing scalar field. All dimensions are powers of two.
export function octave(field:Float32Array,w:number,nx:number,ny:number,amount:number,r:()=>number){
 const h=field.length/w
 const g=new Float32Array(nx*ny), ix=new Int32Array(w),tx=new Float32Array(w)
 for(let i=0;i<g.length;i++)g[i]=(r()*2-1)*amount
 for(let x=0;x<w;x++){const u=x*nx/w;ix[x]=u|0;tx[x]=ease(u-ix[x])}
 for(let y=0;y<h;y++){
  const v=y*ny/h,b0=(v|0)*nx,b1=(b0+nx)&(g.length-1),t=ease(v-(v|0))
  for(let x=0;x<w;x++){
   const i=ix[x],j=(i+1)&(nx-1)
   const a=g[b0+i]+tx[x]*(g[b0+j]-g[b0+i])
   const b=g[b1+i]+tx[x]*(g[b1+j]-g[b1+i])
   field[y*w+x]+=a+t*(b-a)
  }
 }
}
const specs={
 // sRGB mids, height gain, roughness, seed, repeat distance, texels per side
 asphalt:[77,81,87, .58,.72, 18252, 2.56,512],
 gravel:[134,116,96, .84,.91, 75739, 3.84,512],
 dirt:[154,95,61, .69,.88, 10976, 4.08,512],
 grass:[126,121,65, .6,.95, 8087, 5.93,512],
 paint:[236,234,224, .33,.75, 882, 1.53,256]
} as const

/** Shallow, faceted chips. A shoulder highlight and a small contact-darkening
 * fringe keep grain visible after mip filtering at chase camera distance. */
function chipField(n:number,r:()=>number,luma:Float32Array,height:Float32Array,kind:Surface){
 const asphalt=kind==='asphalt',grass=kind==='grass',gravel=kind==='gravel',paint=kind==='paint'
 const count=asphalt?9400:gravel?14200:grass?9800:paint?1800:4110
 for(let i=0;i<count;i++){
  const cx=r()*n,cy=r()*n,angle=r()*Math.PI,dx=Math.cos(angle),dy=Math.sin(angle)
  const scale=r()**3, b=grass?.37+r()*.66:.7+scale*(gravel?3.4:asphalt?1.68:1.98)
  const a=grass?1.7+r()*6:b*(1+r()*.85),m=Math.ceil(a*1.18)
  const shade=paint?-r()*95:grass?46*r()-13:asphalt?75*r()-31:96*r()-44
  const rise=paint?-.19:grass?.18:gravel?.39+scale*.82:.14+scale*.42
  for(let j=-m;j<=m;j++){
   const y=(cy|0)+j,row=(y&(n-1))*n
   for(let k=-m;k<=m;k++){
    const x=(cx|0)+k
    const u=((x-cx)*dx+(y-cy)*dy)/a,v=((x-cx)*dy-(y-cy)*dx)/b
    const d=Math.max(.71*(u*u+v*v),Math.abs(u+.32*v),Math.abs(v-.17*u))
    if(d>1.16)continue
    const id=row+(x&(n-1))
    if(d>.96){
     luma[id]-=grass?1:11
    }else{
     const face=.89-.25*d+.23*u-.09*v
     height[id]=height[id]*.44+rise*face
     luma[id]=luma[id]*.36+shade+face*22-13
    }
   }
  }
 }
}

export function aggregate(kind:Surface):Patch{
 const [red,green,blue,strength,roughness,seed,size,n]=specs[kind]
 const asphalt=kind==='asphalt',grass=kind==='grass',paint=kind==='paint',dirt=kind==='dirt'
 const r=random(seed)
 const count=n*n,mask=n-1
 const color=new Uint8ClampedArray(count*4),normals=new Uint8ClampedArray(count*4)
 const albedo=new Float32Array(count),height=new Float32Array(count)
 const tint=new Float32Array(count)
 octave(tint,n,4,4,1,r)
 octave(tint,n,16,16,.55,r)
 octave(tint,n,64,64,.38,r)
 octave(albedo,n,8,8,asphalt?4:13,r)
 octave(albedo,n,32,dirt?4:32,asphalt?7:12,r)
 octave(albedo,n,128,dirt?36:128,asphalt?12:18,r)
 octave(height,n,64,dirt?16:64,.26,r)
 octave(height,n,128,128,.21,r)
 for(let i=0;i<count;i++){
  const grit=(r()+r()+r()-1.5)
  height[i]+=grit*.29
  albedo[i]+=grit*(asphalt?36:paint?24:27)
  if(paint)albedo[i]-=Math.max(0,tint[i]-.42)**2*156
 }
 chipField(n,r,albedo,height,kind)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,base=i*4,grain=albedo[i],warm=tint[i]*(asphalt?3:grass?26:12)
  color[base]=red+grain+warm
  color[base+1]=green+grain+warm*(grass?.32:.4)
  color[base+2]=blue+grain*(dirt||grass?.64:.96)-warm*.18
  color[base+3]=255*roughness-18*tint[i]-grain*.35
  const dx=(height[y*n+((x-1)&mask)]-height[y*n+((x+1)&mask)])*strength
  const dy=(height[((y-1)&mask)*n+x]-height[((y+1)&mask)*n+x])*strength
  const inv=127/Math.sqrt(1+dx*dx+dy*dy)
  normals[base]=128+inv*dx;normals[base+1]=128+inv*dy;normals[base+2]=128+inv;normals[base+3]=255
 }
 return {size,color:{w:n,h:n,rgba:new Uint8Array(color.buffer)},normal:{w:n,h:n,rgba:new Uint8Array(normals.buffer)}}
}
