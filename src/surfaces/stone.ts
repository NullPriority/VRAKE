import {ease,octave,random,type Patch} from './aggregate'

/** Fractured sandstone. Local mineral beds erode at different rates. Crevices
 * use the same displacement as the baked normal and occlusion. */
export function sandstone():Patch{
 const n=512,mask=n-1,r=random(8425)
 const shift=new Float32Array(n*n),cuts=new Float32Array(n*n)
 const rough=new Float32Array(n*n),elevation=new Float32Array(n*n)
 const tint=new Uint8ClampedArray(n*n*4),relief=new Uint8ClampedArray(n*n*4)
 octave(shift,n,4,2,13,r)
 octave(shift,n,16,8,3.4,r)
 octave(shift,n,32,32,1.2,r)
 octave(cuts,n,8,4,.78,r)
 octave(cuts,n,16,16,.44,r)
 octave(cuts,n,64,32,.11,r)
 octave(rough,n,8,32,.59,r)
 octave(rough,n,32,128,.36,r)
 octave(rough,n,128,128,.26,r)
 const layers=[0,26,62,71,96,137,149,224,237,261,293,306,372,419,451,473,495,n]
 const stone=layers.map(()=>r()*46-23)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,k=i*4
  const h=(y+shift[i]+n+rough[i]*2)%n
  let a=0
  while(h>layers[a+1])a++
  const lip=1-ease(Math.min(h-layers[a],layers[a+1]-h)/4)
  const vein=1-ease(Math.abs(cuts[i]+.01)/.053)
  const seam=lip*.74+vein*.98
  const grit=r()+r()-1
  const patina=ease((cuts[i]-.06)*2)
  const tone=stone[a]-seam*59+grit*24+rough[i]*31
  tint[k]=219+tone-patina*7
  tint[k+1]=203+tone-patina*22
  tint[k+2]=183+tone-patina*30
  tint[k+3]=224+rough[i]*29
  elevation[i]=stone[a]*.041-seam*.85+rough[i]+grit*.37
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=(y*n+x)*4
  const dx=elevation[y*n+((x-1)&mask)]-elevation[y*n+((x+1)&mask)]
  const dy=elevation[((y-1)&mask)*n+x]-elevation[((y+1)&mask)*n+x]
  const nf=127/Math.sqrt(1+dx*dx+dy*dy)
  relief[k]=128+nf*dx;relief[k+1]=128+nf*dy;relief[k+2]=128+nf;relief[k+3]=255
 }
 return {size:10.56,color:{w:n,h:n,rgba:new Uint8Array(tint.buffer)},normal:{w:n,h:n,rgba:new Uint8Array(relief.buffer)}}
}
