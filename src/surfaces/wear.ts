import {ease,octave,random,type MapData} from './aggregate'

/** A continuous 14 × 68 m cast of track wear. Every channel is linear.
 * R old rubber / ruts, G mottling, B sealant and repairs, A dust and rubber crumbs. */
export const width=14,span=68
export function wear():MapData{
 const w=512,h=2048, count=w*h
 const rgba=new Uint8ClampedArray(count*4)
 const noise=random(76434)
 const mottling=new Float32Array(count),streaks=new Float32Array(count)
 octave(mottling,w,4,16,.7,noise)
 octave(mottling,w,16,64,.41,noise)
 octave(mottling,w,64,256,.26,noise)
 octave(mottling,w,128,512,.18,noise)
 octave(streaks,w,32,8,.61,noise)
 octave(streaks,w,64,16,.39,noise)
 octave(streaks,w,128,32,.24,noise)
 octave(streaks,w,256,64,.13,noise)
 const sx=w/width,sy=h/span
 for(let y=0;y<h;y++){
  const phase=y/h*2*Math.PI
  const sweep=Math.sin(phase)*1.36+Math.sin(phase*3-.29)*.47
  for(let x=0;x<w;x++){
   const id=y*w+x,k=id*4,u=x/sx-width/2
   const f=mottling[id],scratch=streaks[id],grain=noise()-.5
   const lane=Math.abs(u-sweep)
   const twin=1-ease(Math.abs(lane-.794)/.67)
   const ribbon=(1-ease((lane-.59)/1.94))*.115
   rgba[k]=255*(ribbon+twin*.24)*(.8+scratch*.72+f*.42+grain*.27)
   rgba[k+1]=128+f*81+scratch*25+grain*35
   rgba[k+3]=128+scratch*75+grain*45+f*32
  }
 }
 // Paired curved paths with unloading tails and narrower channels cut by tread.
 // Y wraps at the slab boundary. No coordinates come from a live driving line.
 function slide(start:number,meters:number,x0:number,x1:number,bow:number,weight:number,track:number){
  const length=Math.round(meters*sy)
  const offset=weight*.026
  const grooves=[-.065,-.014,.053]
  for(let j=0;j<length;j++){
   const t=j/length,center=x0+(x1-x0)*t+Math.sin(Math.PI*t)*bow
   const y=(Math.floor(start*sy)+j)&(h-1)
   const pressure=ease(t*8)*ease((1-t)*6)*weight
   for(const side of [-1,1]){
    const drift=side*(.78+Math.sin(t*4)*.052)+track
    const wheel=(center+drift+width/2)*sx
    const radius=.089+offset+.016*Math.sin(t*10)
    for(let x=(wheel|0)-6;x<=(wheel|0)+6;x++){
     if(x<0||x>=w)continue
     const id=y*w+x,k=id*4,u=(x-wheel)/sx
     const lateral=ease((radius+.028-Math.abs(u))/.062)
     if(lateral<=0)continue
     const tread=grooves.some(g=>Math.abs(g-u)<.011)?.59:1
     const broken=.84+streaks[id]*.28+mottling[id]*.25+(noise()-.5)*.28
     const strength=pressure*lateral*broken*tread
     rgba[k]+=strength*(255-rgba[k])
    }
   }
  }
 }
 slide(61,19,-3.74,.94,1.16,.84,.18)
 slide(63,15,-3.62,1.15,.75,.62,.04)
 slide(10,28,3.15,1.17,-1.22,.43,.1)
 slide(18,12,-.87,-2.46,-.47,.52,.25)
 slide(35,20,-2.11,2.57,-.68,.78,-.06)
 slide(36,18,-2.06,2.32,-.59,.44,.07)
 slide(41,9,-.74,3.7,-.43,.65,.42)
 slide(45,14,3.04,2.59,.87,.29,.07)
 // Bitumen crack repairs, slightly rounded and branched. Subtle broad patch
 // boundaries and saw cuts keep the track legible through distance filtering.
 function seam(startX:number,startY:number,angle:number,len:number,strength:number){
  let cx=startX,cy=startY,theta=angle
  for(let j=0;j<len;j++){
   const u=j/len
   const local=strength*ease(u*15)*ease((1-u)*11)
   theta=.88*theta+.12*angle+(noise()-.5)*.54
   cx+=Math.cos(theta)*.59;cy+=Math.sin(theta)*.59
   const x=Math.round(cx),y=Math.round(cy)
   if(x<2||x>=w-2)continue
   for(let k=-1;k<=1;k++)for(let p=-1;p<=1;p++){
    const i=4*(((y+k)&(h-1))*w+x+p)+2
    const d=(x+p-cx)**2+(y+k-cy)**2
    rgba[i]=Math.max(rgba[i],255*local*(1-ease(d*.53)))
   }
  }
 }
 for(let i=0;i<14;i++){
  const x=noise()*w,y=noise()*h,theta=noise()*Math.PI
  seam(x,y,theta,110+noise()*240,.54+noise()*.4)
  seam(x+Math.cos(theta)*15,y+Math.sin(theta)*15,theta-.88,60,.4)
 }
 for(let j=0;j<8;j++){
  const x0=10+Math.floor(noise()*(w-140)),y0=Math.floor(noise()*h)
  const dx=31+Math.floor(noise()*84),dy=41+Math.floor(noise()*150)
  for(let y=0;y<dy;y++)for(let x=0;x<dx;x++){
   const id=((y+y0)&(h-1))*w+x0+x
   const margin=Math.min(x,y,dx-x-1,dy-y-1)
   const k=id*4+2
   rgba[k]=Math.max(rgba[k],margin===0?96:29+mottling[id]*12+noise()*15)
  }
 }
 // Marble-sized remnants collect in small packs beyond the swept racing line.
 for(let i=0;i<12400;i++){
  const side=noise()<.5?1:-1
  const x=Math.round(w/2+side*(.39+.61*Math.sqrt(noise()))*(w/2-3)),y=Math.floor(noise()*h)
  const k=(y*w+x)*4
  rgba[k]+=127*noise()+29
  if(noise()<.25)rgba[k+4]+=72
  rgba[k+3]+=noise()*85
 }
 return {w,h,rgba:new Uint8Array(rgba.buffer)}
}
