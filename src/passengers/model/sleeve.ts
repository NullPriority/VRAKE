import {arc,mix,TAU,type Binding,type Builder,type P,type Row} from './builder'
import {brass,build,ink,ivory,marina,palette} from './style'
import type {Side} from './index'
import type {Group} from 'three/webgpu'

/** Clothing sections are irregular ovals, with the fourth component
 * offset in depth and the fifth shifting the axis toward the outer limb. */
export function cut(b:Builder,k:number,rows:Row[],fold:number){
 return (h:number,a:number,lift=0):P=>{
  let i=1
  while(i<rows.length-1&&h<rows[i][0])i++
  const p=rows[i-1],q=rows[i]
  const t=Math.min(1,Math.max(0,(p[0]-h)/(p[0]-q[0])))
  const value=(j:number)=>mix(p[j]??0,q[j]??0,t)
  const inset=fold*(.003*Math.sin(a*3+h*38)+.002*Math.sin(a*7-h*28))
  return [k*((value(1)+lift+inset)*Math.sin(a)+value(4)),h,value(3)-(value(2)+lift+inset)*Math.cos(a)]
 }
}
export type Surface=ReturnType<typeof cut>
export function dress(b:Builder,cloth:Surface,c:number,rows:Row[],n=20,skin?:(y:number)=>Binding){
 const y=(v:number)=>rows[Math.round(v*(rows.length-1))][0]
 b.grid(c,n,rows.length-1,(u,v)=>cloth(y(v),u*TAU),
  (u,v)=>.93+.054*Math.sin(TAU*u*4-v*4)+.038*Math.sin(7*TAU*u+v*9),skin?(_,v)=>skin(y(v)):undefined,true)
}
export function ribbon(b:Builder,c:number,map:Surface,top:number,bottom:number,offset=.002){
 b.grid(c,24,2,(u,v)=>map(mix(top,bottom,v),u*TAU,offset+.0008*Math.sin(v*Math.PI)),undefined,undefined,true)
}
/** Loft the set-in sleeve from the coat's actual boundary. Each successive
 * section rotates from vertical to transverse while the shoulder takes over
 * from the ribcage. Reusing the boundary indices keeps the normals continuous. */
function setIn(b:Builder,i:number,k:number,s:Side,hole:number[],rows:Row[],elbow:(y:number)=>Binding){
 const size=hole.length,arm=s.arm.userData.joint
 const spine=b.joints[hole[0]*4],r=build[i].upper
 const cloth=cut(b,k,rows,1.12)
 const color=i===3?0xffe2b6:palette[i].coat
 const cap=(a:number,t:number,lift=0):P=>{
  const j=((a/TAU)%1+1)%1*size,n=Math.floor(j)
  const edge=(axis:number)=>mix(b.pos[3*hole[n%size]+axis],b.pos[3*hole[(n+1)%size]+axis],j-n)-b.offset[axis]
  const [x,y,z]=cloth(rows[0][0],a)
  const outer=Math.sin(a)
  const ridge=.004*Math.sin(5*a+3*t)*Math.sin(t*Math.PI)
  const cubic=(axis:number,p:number,q:number,end:number)=>
   edge(axis)*(1-t)**3+3*t*(1-t)*((1-t)*p+t*q)+end*t**3
  return [
   cubic(0,k*(r*.47*outer-.008),k*(r*outer*1.12+.007),x)+k*(lift+ridge)*outer,
   cubic(1,-.046+.074*outer,-.094+.043*outer,y)+lift*Math.max(0,outer)*(1-t),
   cubic(2,.006-r*1.211*Math.cos(a),.008-r*1.166*Math.cos(a),z)-(lift+ridge)*Math.cos(a)
  ]
 }
 const bind=(t:number):Binding=>[spine,arm,t*t*(3-2*t)]
 let previous=hole
 const count=9
 for(let j=1;j<count+rows.length;j++){
  const current:number[]=[],t=Math.min(1,j/count)
  const y=rows[Math.max(0,j-count)][0]
  for(let n=0;n<size;n++){
   const a=n/size*TAU,inner=Math.max(0,-Math.sin(a))
   const gain=(.982+.066*Math.sin(a*5+t*3))*(1-.37*inner*inner)
   current.push(b.pos.length/3)
   b.vertex(color,j<count?cap(a,t):cloth(y,a),gain,j<count?bind(t):elbow(y))
  }
  for(let n=0;n<size;n++){
   const m=(n+1)%size
   const a=previous[n],z=previous[m],c=current[m],d=current[n]
   if(k>0)b.index.push(a,c,z,a,d,c)
   else b.index.push(a,z,c,a,c,d)
  }
  previous=current
 }
 const surface:Surface=(y,a,d=0)=>y<=rows[0][0]?cloth(y,a,d):cap(a,1-(y-rows[0][0])/.188,d)
 // Keep trim and embroidery at the same deformation as the cloth underneath.
 const accent=[0x793f2a,0x133b49,0xc58b64,0xdbad77][i]
 const heights=[...arc(count-1,t=>.032-.153*t),...rows.map(r=>r[0])]
 const at=(v:number)=>heights[Math.round(v*(heights.length-1))]
 b.grid(accent,1,heights.length-1,(u,v)=>surface(at(v),1.929+.038*u,.002),undefined,(_,v)=>
  at(v)<=rows[0][0]?elbow(at(v)):bind(1-(at(v)-rows[0][0])/.188))
 emblem(b,i,(y,a,lift=0)=>{
  const t=Math.max(0,Math.min(1,(y-.046)/-.189))
  b.target=bind(t)
  return cap(a,t,lift+.0015)
 })
 b.target=arm
}
export function arms(b:Builder,i:number,s:Side,k:number,bind:(g:Group)=>void,hole:number[]){
 const {skin,coat,cuff,trim}=palette[i],{upper:r,wrist:w}=build[i]
 const arm=s.arm.userData.joint,fore=s.forearm.userData.joint
 const broad=i===1,chef=i===2,varsity=i===3
 const hem=[-.19,-.17,-.24,-.485][i]
 bind(s.arm)
 const anatomy:Row[]=[
  [.037,.016,.024],[.003,r*.81,r],[-.053,r*.925,r,.009],[-.092,r*.914,r*.93,.01],
  [-.127,r*.828,r*.899,.003],[-.16,r*.79,r*.95,-.005],[-.194,r*.8,r*.925,-.006],
  [-.231,r*.752,r*.84,-.004],[-.267,r*.675,r*.768,.001],[-.293,r*.662,r*.67,.003],
  [-.306,r*.65,r*.68,.006],[-.33,r*.679,r*.75,.005,.003],[-.351,r*.733,r*.801,.002,.003],
  [-.383,r*.755,r*.79,-.002,.002],[-.416,r*.712,r*.717,-.001],[-.453,r*.595,r*.625,.002],
  [-.49,w*1.204,w*1.33,.003,-.002],[-.532,w*1.012,w*1.11,.004,-.003],[-.557,w,w*1.124,.004,-.002],[-.583,w*.848,w*.941,.006]
 ]
 const elbow=(y:number):Binding=>y>-.266?arm:y<-.344?fore:[arm,fore,(-y-.266)/.078]
 const surface=cut(b,k,anatomy,0)
 b.finish(.55)
 const bare=anatomy.filter(row=>row[0]<=hem+.032)
 dress(b,surface,skin,bare,16,elbow)
 // A shaped shoulder head narrows into a pleated sleeve.
 const sleeve:Row[]=[
  [-.142,r*1.022,r*1.055,.007,.005],[-.15,r*.987,r*1.033,.009,.003]
 ]
 if(!broad)sleeve.push([-.161,r*.95,r,.01,.002],[-.175,r*1.031,r*1.061,.008,.005])
 if(chef||varsity)sleeve.push([-.19,r*.96,r*.975],[-.208,r*.943,r*1.025],[-.222,r*.983,r*1.084,.003,.005])
 if(varsity)sleeve.push([-.24,.067,.074,.01],[-.261,.061,.07,.012],[-.278,.069,.074,.011],[-.286,.063,.068,.01],
   [-.309,.064,.073,.012],[-.327,.076,.076,.005],[-.345,.073,.074,.003],[-.358,.064,.068,.006],
   [-.391,.071,.073,.001],[-.419,.063,.066,.001],[-.428,.068,.068,-.004],
   [-.45,.062,.061,-.001],[-.458,.058,.052],[-.468,.063,.055])
 sleeve.push([hem,r*.823,r*.892])
 b.finish(.735)
 setIn(b,i,k,s,hole,sleeve,elbow)
 const cuffColor=varsity?coat:broad?0x8da5ab:chef?0xf2d6b4:0xca4b19
 const cuffHeight=varsity?.056:.054,top=hem+.018,rad=varsity?.046:r*1.062
 const roll:Row[]=[[top+.01,rad*.82,rad*.901],[top+.003,rad*.99,rad*1.02],
  [top-.007,rad*1.025,rad*1.064],[top-.026,rad,rad*1.025],
  [top-cuffHeight+.006,rad,rad*1.044],[top-cuffHeight,rad*.915,rad*.928],
  [top-cuffHeight+.002,rad*.712,rad*.738],[top-cuffHeight+.009,rad*.414,rad*.44]]
 const cuffSkin=cut(b,k,roll,.61)
 if(varsity)b.target=fore
 dress(b,cuffSkin,cuffColor,roll,18)
 ribbon(b,varsity?trim:chef?cuff:0x684337,cuffSkin,top-.006,top-(varsity?.016:.01))
 if(varsity)ribbon(b,trim,cuffSkin,top-.028,top-.039)
 if(chef){
  ribbon(b,cuff,cuffSkin,top-.038,top-.044)
  b.ball(brass,cuffSkin(top-.021,1.39,.004),[.007,.007,.007],7,5)
 }
 b.target=arm
 // Kei's asymmetric marine forearm sleeve consists of fitted ink bands,
 // scallops and interlocked diagonal lines, all attached to the arm.
 if(broad&&k===1){
  const tattoo=0x413535
  b.finish(.62)
  for(const [a,z] of [[-.217,-.232],[-.241,-.249],[-.256,-.262],[-.273,-.285]])ribbon(b,tattoo,surface,a,z,.001)
  b.target=fore
  for(const [a,z] of [[-.347,-.361],[-.373,-.378],[-.428,-.448],[-.457,-.463]])ribbon(b,tattoo,surface,a,z,.001)
  for(const sign of [-1,1]){
   b.grid(tattoo,56,1,(u,v)=>surface(-.406+.021*Math.cos(u*TAU*7)*sign+.007*v,u*TAU,.002))
  }
 }
 bind(s.forearm)
 if(k===(broad?1:-1)||broad||i===0){
  const band=-(varsity?.227:.214),radius=w+.012
  b.finish(.417,.16)
  const f=(y:number,r:number):Row=>[y,r,r*1.07,.004]
  b.oval(i===0?ink:0x422c28,[f(band,radius-.004),f(band-.004,radius),f(band-.031,radius),f(band-.033,radius-.004)],15)
  if(i===0||k===1||varsity){
   b.finish(.312,.5,.17)
   b.ball(i===0?brass:0xca9864,[k*(radius-.005),band-.016,-.006],[.009,.022,.023],12)
   b.ball(marina,[k*(radius+.002),band-.016,-.006],[.006,.018,.019],12)
  }
 }
}

function emblem(b:Builder,i:number,j:Surface){
 const map=(x:number,y:number,d=.0026)=>j(y-.079,1.194+x*8.6,d)
 const circle=(color:number,r:number,d:number)=>b.grid(color,21,3,(u,v)=>map(r*v*Math.sin(u*TAU),r*v*Math.cos(u*TAU),d))
 b.finish(.77)
 if(i===0){
  circle(0x5b2e24,.045,.0025);circle(brass,.041,.003);circle(marina,.035,.0037)
  for(const x of [-.015,0,.015])b.grid(ivory,2,4,(u,v)=>map(x+(u-.5)*.009+.013*(v-.5),.038*(v-.5),.0056))
 }else if(i===1){
  for(const d of [-.014,0,.014])b.grid(0xf7e3b5,12,1,(u,v)=>map(.134*(u-.5),d+.012*Math.sin(u*TAU)+.007*v,.004))
  b.tube(0xf7e3b5,arc(13,t=>map(.021+.031*Math.sin(t*4.5),.019+.022*Math.cos(t*4.5),.005)),.005,6)
 }else if(i===2){
  for(let n=0;n<5;n++){
   const a=n*TAU/5
   b.grid(0xc02227,9,2,(u,v)=>map(.024*Math.sin(a)+v*.018*Math.sin(u*TAU),.024*Math.cos(a)+v*.019*Math.cos(u*TAU),.004))
  }
  circle(brass,.008,.0057)
 }else{
  for(let row=0;row<4;row++)for(let x=0;x<5;x++){
   b.grid((row+x)%2?ink:ivory,2,2,(u,v)=>map(.023*(u+x-2.5),.023*(v+row-2)+.009*Math.sin(u+x),.004))
  }
  b.tube(brass,arc(14,t=>map(Math.sin((t-.5)*2.52)*.069,-Math.cos((t-.5)*2.52)*.073,.005)),.004,6)
 }
}
