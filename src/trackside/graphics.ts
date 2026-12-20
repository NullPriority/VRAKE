import * as T from 'three/webgpu'
type Rect = [number,number,number,number]
const n=2048
const navy='#0c2631', orange='#f25b1a', ice='#f8ecce', blue='#09526a'
const tiles={
 start:[0,0,2048,224],finish:[0,224,2048,224],
 strake:[0,448,1024,192],port:[1024,448,1024,192],works:[0,640,1024,192],racing:[1024,640,1024,192],
 wall:[0,832,1024,272],rail:[1024,832,1024,272],
 right:[0,1104,512,320],left:[512,1104,512,320],
 brake100:[1024,1104,256,320],brake50:[1280,1104,256,320],
 hazard:[1536,1104,512,320],finishCheck:[0,1424,320,608],
 flag:[320,1424,224,608],flag2:[544,1424,224,608],flag3:[768,1424,224,608],
 lamp:[1760,1424,288,288],plate:[1760,1712,288,320]
} satisfies Record<string,Rect>
export type Print=keyof typeof tiles
export function coords(name:Print,u:number,v:number){
 const [x,y,w,h]=tiles[name]
 return [(x+5+u*(w-10))/n,1-(y+5+(1-v)*(h-10))/n]
}
function canvas(size:number){
 const c=document.createElement('canvas')
 c.width=c.height=size
 return c.getContext('2d')!
}
function texture(ctx:CanvasRenderingContext2D){
 const map=new T.CanvasTexture(ctx.canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}
export function catchNet(){
 const ctx=canvas(128)
 ctx.lineWidth=5.75
 for(let i=-1;i<=1;i++){
  for(const dir of [-1,1]){
   ctx.beginPath()
   ctx.moveTo(i*128,0);ctx.lineTo((i+dir)*128,128)
   ctx.strokeStyle='#24373c';ctx.stroke()
  }
 }
 const map=texture(ctx)
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
/** The course uses one padded atlas for all printed hardware and cloth.
 * A small repeatable grit pattern adds wear along the lower board edges. */
export function printAtlas(){
 const c=canvas(n)
 let state=90312
 const r=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const rect=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const poly=(tint:string,...points:number[])=>{
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath();c.fillStyle=tint;c.fill()
 }
 const text=(s:string,x:number,y:number,size:number,w:number,tint:string,italic=true)=>{
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=tint
  c.font=(italic?'italic ':'')+'1000 '+size+'px Arial'
  c.fillText(s,x,y,w)
 }
 const check=(off:number,step:number,cols:number,rows:number)=>{
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
   rect(off+i*step,j*step,step,step,(i+j)%2?ice:navy)
 }
 const slashes=(x:number,y:number,w:number,h:number,ink:string)=>{
  for(let j=0;j<3;j++){
   const a=x+w*j*.26
   poly(ink,a,y+h,a+.28*w,y,a+.47*w,y,a+.19*w,y+h)
  }
 }
 const bolt=(x:number,y:number)=>{
  c.fillStyle='#031518ac';c.beginPath();c.arc(x+1,y+2,6,0,Math.PI*2);c.fill()
  c.fillStyle='#c8bfa9';c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill()
  rect(x-3,y-1,6,2,'#5f6060')
 }
 for(const tile of Object.keys(tiles) as Print[]){
  const [x,y,w,h]=tiles[tile]
  c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
  rect(0,0,w,h,navy)
  if(tile==='start'||tile==='finish'){
   const finish=tile==='finish'
   rect(0,0,w,h,finish?ice:navy)
   for(let j=0;j<2;j++){
    c.save()
    if(j){c.translate(w,0);c.scale(-1,1)}
    poly(orange,0,0,507,0,389,h,0,h)
    poly(finish?navy:ice,520,0,548,0,430,h,402,h)
    if(finish)check(0,45,9,6)
    else slashes(96,39,262,147,navy)
    c.restore()
   }
   if(finish)text('FINISH',1024,118,190,1000,navy)
   else {
    text('VRAKE',884,116,202,636,ice)
    rect(1238,45,8,134,orange)
    text('TIDEBREAK',1387,91,56,218,ice)
    text('RALLYCROSS',1387,148,42,218,orange)
   }
  }else if(tile==='strake'){
   slashes(53,41,144,110,orange)
   text('STRAKE',456,102,133,472,ice)
   text('RACING',844,105,78,241,orange)
  }else if(tile==='works'){
   rect(0,0,w,h,orange)
   text('BREAKWATER',435,104,122,756,navy)
   text('WORKS',898,109,59,164,ice)
  }else if(tile==='port'){
   rect(0,0,w,h,ice)
   for(let i=0;i<3;i++){
    c.beginPath()
    for(let j=0;j<=145;j++)c.lineTo(j+61,61+i*32+Math.sin(j*.071)*10)
    c.strokeStyle=i===0?orange:blue;c.lineWidth=18;c.stroke()
   }
   text('TIDEBREAK PORT',601,104,104,723,blue,false)
  }else if(tile==='racing'){
   rect(0,0,w,h,blue)
   text('VRAKE',511,99,166,592,ice)
   slashes(49,52,132,84,ice);slashes(834,52,132,84,ice)
  }else if(tile==='right'||tile==='left'){
   if(tile==='left'){c.translate(w,0);c.scale(-1,1)}
   const a='#ffbb19'
   rect(0,0,w,h,a);rect(12,12,w-24,h-24,navy)
   for(const i of [41,252])poly(a,i,38,i+110,38,i+211,160,i+110,282,i,282,i+100,160)
  }else if(tile==='hazard'){
   rect(0,0,w,h,ice)
   for(let j=-1;j<5;j++)poly('#c32c18',j*156,0,j*156+76,0,j*156-50,h,j*156-126,h)
  }else if(tile==='brake100'||tile==='brake50'){
   rect(0,0,w,h,ice);rect(18,18,w-36,59,navy)
   text('M',w/2,49,47,100,ice,false)
   text(tile==='brake100'?'100':'50',w/2,168,158,w-32,navy,false)
   rect(17,256,w-34,46,orange)
  }else if(tile==='plate'){
   rect(0,0,w,h,orange)
   text('RX',w/2,99,124,w-62,ice)
   text('04',w/2,216,139,w-49,navy,false)
  }else if(tile==='lamp'){
   const g=c.createRadialGradient(133,120,0,144,144,144)
   g.addColorStop(0,'#e6fff5');g.addColorStop(.5,'#38ed9f');g.addColorStop(.85,'#0c9654');g.addColorStop(1,'#102b29')
   c.fillStyle=g;c.fillRect(0,0,w,h)
   for(let i=0;i<w;i+=15)for(let j=0;j<h;j+=15)rect(i,j,4,4,'#0f5a4e84')
  }else if(tile==='finishCheck'){
   check(0,63,6,10)
  }else if(tile.startsWith('flag')){
   rect(0,0,w,h,tile==='flag'?navy:tile==='flag2'?orange:blue)
   slashes(41,37,136,70,tile==='flag'?orange:ice)
   c.rotate(-Math.PI/2)
   text(tile==='flag'?'STRAKE':tile==='flag2'?'VRAKE':'TIDEBREAK',-347,114,112,404,tile==='flag2'?navy:ice)
   c.rotate(Math.PI/2)
   for(let j=0;j<h;j++)rect(0,j,w,1,'rgba(0,0,0,'+(.057+.05*Math.sin(j*.074))+')')
  }else{
   rect(0,0,w,h,tile==='wall'?'#de4221':'#ece7d8')
   const shadow=c.createLinearGradient(0,0,0,h)
   shadow.addColorStop(0,'#130f1122');shadow.addColorStop(.12,'#130f1100');shadow.addColorStop(.75,'#130f110c');shadow.addColorStop(1,'#130f1155')
   c.fillStyle=shadow;c.fillRect(0,0,w,h)
   for(let i=0;i<800;i++)rect(r()*w,h*r()**.53,1+r()**5*45,.8+r()*2,r()<.65?'#432b1f2f':'#f5eedd45')
   for(let j=0;j<6;j++)rect(r()*w,r()*h,.4+r()*4,r()**3*110,'#40130522')
  }
  if(!tile.startsWith('flag')&&tile!=='lamp'&&tile!=='finishCheck'){
   for(const xx of [19,w-19])for(const yy of [19,h-19])bolt(xx,yy)
  }
  for(let k=0;k<w*h/174;k++)rect(r()*w,r()*h,r()*5,1+r()*2,r()>.5?'#56280d23':'#feedcb21')
  c.restore()
 }
 return texture(c)
}
