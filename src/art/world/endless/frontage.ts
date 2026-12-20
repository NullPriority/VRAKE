import * as T from 'three/webgpu'
import {generator} from '../kit'

/** Street-level arcades and four-window apartments share one padded atlas.
 * Tile 15 is reserved for the batched roof, pilaster and canopy geometry. */
let source:HTMLCanvasElement|undefined
function elevations(){
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=2048
 const ctx=sheet.getContext('2d')!,random=generator(131471)
 const sand='#fbe4b9',night='#162738'
 const rect=(x:number,y:number,w:number,h:number,c:string|CanvasGradient)=>{
  ctx.fillStyle=c;ctx.fillRect(x,y,w,h)
 }
 const wash=(a:string,b:string,y:number,h:number)=>{
  const g=ctx.createLinearGradient(0,y,0,y+h)
  g.addColorStop(0,a);g.addColorStop(1,b)
  return g
 }
 const tile=(slot:number,paint:()=>void)=>{
  ctx.save();ctx.translate(slot%4*512,Math.floor(slot/4)*512)
  ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip()
  paint()
  for(let j=0;j<3700;j++)rect(random()*512,random()*512,random()*6,random()*3,random()>.5?'#fff9db13':'#1f233118')
  ctx.restore()
 }
 const stone=['#eeb350','#ca8477','#9cbbcf','#7bb8aa','#df7651','#e0c291','#dde8dd','#ffdd95']
 const trim=['#a7512b','#622623','#2a6976','#37605c','#842f24','#1d4b60','#344553','#743529']
 function glass(x:number,y:number,w:number,h:number,rim:string,lit:boolean){
  rect(x-5,y-5,w+10,h+10,rim)
  rect(x,y,w,h,wash(lit?'#a45531':'#182f46',lit?'#ffe59d':'#52959b',y,h))
  rect(x,y+h*.52,w,h*.48,'#1b2c4481')
  rect(x,y,w,h*.21,wash('#0a1925aa','#0a192500',y,h*.21))
  rect(x+2,y+h*.24,w-4,h*.05,'#ffe3ba41')
  rect(x+w*.5-2,y,4,h,rim);rect(x,y+h*.34,w,4,rim)
  rect(x+w*.5,y,1,h,sand)
 }
 for(let i=0;i<8;i++)tile(i,()=>{
  rect(0,0,512,512,stone[i])
  for(let j=0;j<38;j++){
   rect(0,j*14,512,1,'#461b111e')
   if(i===1||i===4)for(let k=0;k<19;k++)rect(k*32+j%2*16,j*14,1,14,'#45191123')
  }
  for(const row of [0,1]){
   const y=57+row*238
   const n=i<4?1:2
   for(let j=0;j<n;j++){
    const x=46+(j+.5)*420/n,w=n===1?279:131
    rect(x-w*.5-12,y-10,w+24,185,'#3a242192')
    rect(x-w*.5-11,y-11,w+22,170,sand)
    glass(x-w*.5,y,w,147,trim[i],random()<.17)
    // Stained transoms, scalloped pediment and rain trails below the sill.
    if(n===1){
     for(let k=0;k<6;k++)rect(x-w*.5+3+k*w/6,y+3,w/6-6,20,k%2?'#ecd27c':'#8bbfc4')
     rect(x-w*.5,y+24,w,5,sand)
     for(let k=-4;k<=4;k++)rect(x+k*31-9,y-23,18,12,sand)
     rect(x-w*.5-19,y-27,w+38,5,trim[i])
    }
    for(let k=0;k<11;k++)rect(x-w*.5+random()*w,y+164,2+random()*7,random()*20,'#52312620')
    if(n===1)for(const k of [-1,1]){
     const u=x+k*(w*.5+23)-10
     rect(u,y-2,20,152,trim[i])
     for(let p=2;p<147;p+=7)rect(u+2,y+p,16,2,'#ffeed650')
    }
    rect(x-w*.5-16,y+155,w+32,8,sand)
    rect(x-w*.5-14,y+164,w+28,23,wash('#210d1388','#210d1300',y+164,23))
   }
   rect(0,y-36,512,45,wash('#190f1990','#2e141300',y-36,45))
   rect(0,y-37,512,7,sand)
   rect(0,y-31,512,3,trim[i])
  }
 })
 const names=['SALT & SAGE','ARCADE','BAKERY','FRUIT MARKET','GRAND HOTEL','CINEMA','SUSHI BAR']
 const awnings=['#197467','#e75535','#973b2a','#518845','#28476a','#933344','#b93d20']
 for(let i=0;i<names.length;i++)tile(i+8,()=>{
  rect(0,0,512,512,night)
  rect(0,0,512,141,awnings[i])
  for(const y of [27,121])rect(19,y,474,4,sand)
  ctx.font='900 52px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle='#1b1525';ctx.fillText(names[i],257,82,429)
  ctx.fillStyle='#fff5d1';ctx.fillText(names[i],255,78,429)
  for(let j=0;j<4;j++){
   const x=39+j*110
   glass(x,157,98,253,'#141d23',j%3===0||i===4)
   rect(x+2,245,94,8,'#fff6c3ae')
   if(j===2){
    rect(x+78,280,6,66,sand)
    rect(x+3,161,90,13,awnings[i])
   }else{
    rect(x+7,328,84,49,'#1f303a')
    for(let k=0;k<7;k++){
     const height=18+random()*43
     rect(x+9+k*11,328-height,9,height,['#e6a44b','#ef683a','#dcdeac','#4d959b'][(k+i)%4])
    }
   }
  }
  rect(0,133,512,85,wash('#0d111ddb','#0d111d00',133,85))
  rect(0,412,512,100,'#443739')
  for(let j=0;j<6;j++)rect(0,414+j*12,512,2,'#211923')
 })
 rect(1536,1536,512,512,'#ffffff')
 return sheet
}

export function frontageMaterial(){
 const m=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.74,side:T.DoubleSide})
 m.name='Tidebreak / terraced shop houses'
 if(typeof document!=='undefined'){
  const tex=new T.CanvasTexture(source??=elevations())
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  m.map=tex
 }
 return m
}
