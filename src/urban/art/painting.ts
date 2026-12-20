import * as T from 'three/webgpu'

/** Original facade panels, in the same 4x4 inset convention as District.
 * Tile 15 remains white so plain vertex-painted geometry can share a draw. */
let sheet:HTMLCanvasElement|undefined
export function panels(){
 if(typeof document==='undefined')return null
 if(!sheet){
  sheet=document.createElement('canvas')
  sheet.width=sheet.height=1024
  const g=sheet.getContext('2d')!
  const rect=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const label=(text:string,y:number,h:number,ink:string)=>{
   g.font='900 '+h+'px Arial';g.textAlign='center';g.fillStyle=ink;g.fillText(text,128,y,222)
  }
  const dot=(x:number,y:number,r:number,color:string)=>{
   g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill()
  }
  const poly=(color:string,...coords:number[])=>{
   g.fillStyle=color;g.beginPath()
   for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1])
   g.closePath();g.fill()
  }
  rect(0,0,1024,1024,'#fff')
  for(let t=0;t<15;t++){
   g.save();g.translate(t%4*256,Math.floor(t/4)*256)
   g.beginPath();g.rect(0,0,256,256);g.clip()
   if(t<=3){
    const n=[1,2,4,6][t],step=240/n
    rect(0,0,256,256,'#20323d')
    for(let i=0;i<n;i++){
     const x=8+i*step,w=step-2,warm=(i*3+t)%7===3
     const grad=g.createLinearGradient(0,23,0,246)
     grad.addColorStop(0,warm?'#ab643f':'#14435b')
     grad.addColorStop(.22,warm?'#ffda8f':'#5f949f')
     grad.addColorStop(.58,warm?'#df9250':'#314e60')
     grad.addColorStop(1,warm?'#8e4c38':'#1b293b')
     g.fillStyle=grad;g.fillRect(x,18,w,222)
     for(let k=0;k<5;k++){
      const v=52+Math.abs(Math.sin(7*i+k)) * 57
      rect(x+k*w/5,238-v,w/5,v,'#09183248')
     }
     if(i%3===1||n===1){
      rect(x+1,43,w*.22,175,'#ffdfbc7a')
      rect(x+w*.7,43,w*.29,175,'#ffeac65a')
      rect(x+2,43,w*.04,175,'#ffe6c9a0')
     }
    }
    poly('#f2fbff2e',0,172,72,18,154,18,45,239,0,239)
    poly('#f2fbff24',55,239,164,18,181,18,72,239)
    rect(0,8,256,18,'#13243091');rect(0,235,256,10,'#d8d8bb')
    rect(0,47,256,5,'#122534');rect(0,53,256,2,'#b7dcdb')
    for(let i=0;i<=n;i++)rect(8+i*step-1,0,3,246,'#162531')
   }else if(t===4||t===5){
    rect(0,0,256,256,'#dccfc2')
    for(let i=0;i<10;i++){
     const x=15+23*i
     rect(x,18,12,220,'#fbfaf8');rect(x+11,18,5,220,'#a6a29b')
    }
    for(const x of t===4?[24,232]:[41,114,142,218]){
     rect(x,13,5,230,'#6e7270');rect(x,13,2,230,'#ffffff')
     for(const y of [24,125,220])rect(x-3,y,11,6,'#555')
    }
    rect(0,12,256,6,'#67686b');rect(0,238,256,4,'#75716b')
    rect(51,37,40,32,'#f7f5ed');rect(57,44,29,6,'#262d36')
   }else if(t===6){
    rect(0,0,256,256,'#f4efe7')
    for(let i=0;i<24;i++){
     rect(i*11,0,1,256,'#a69a8d')
     rect(i*11+7,0,2,256,'#d9d4c6')
    }
    for(let i=0;i<7;i++)rect(0,i*39,256,2,'#c6b6a8')
   }else if(t===7){
    rect(0,0,256,256,'#ece8de')
    for(let i=0;i<8;i++)for(let j=-1;j<8;j++){
     const x=j*40+(i%2)*20,y=32*i
     rect(x,y,39,30,'#ccc6be');rect(x,y,39,2,'#fffbeb');rect(x,y+28,39,3,'#ac9988')
    }
   }else if(t===8){
    rect(0,0,256,256,'#d1e7e9')
    for(let i=0;i<25;i++)for(let j=0;j<18;j++)rect(j*16,10*i+2*Math.sin(i+j),10,1,'#fff')
    poly('#7ee7e6',0,0,0,160,118,42,256,104,256,0)
   }else if(t===9){
    rect(0,0,256,256,'#ffefe0')
    dot(128,128,112,'#993631');dot(128,128,101,'#ffd882');dot(128,128,88,'#285b62')
    label('HILL',113,46,'#fff9d9');label('MARKET',157,35,'#ffbe5b')
   }else if(t===10){
    rect(0,0,256,256,'#063345');rect(0,31,256,12,'#ffb054');rect(0,213,256,12,'#ffb054')
    label('THE PIER',101,38,'#ffb054');label('TICKETS',182,70,'#fff6d3')
   }else if(t===11){
    rect(0,0,256,256,'#512a29')
    label('SNOWCAP',126,69,'#fff4cc');label('LODGE',191,51,'#ffc36c')
   }else if(t===12){
    rect(0,0,256,256,'#ffedd2')
    dot(128,128,115,'#a36336');dot(128,128,110,'#fff1cf')
    for(let k=0;k<60;k++){
     g.save();g.translate(128,128);g.rotate(k*Math.PI/30)
     rect(-1.4,-108,2.8,k%5?5:12,'#774625')
     g.restore()
    }
    label('TIDEBREAK',173,12,'#532c18')
   }else if(t===13){
    rect(0,0,256,256,'#0d3548');label('CAPE',119,58,'#ffe9a7');label('OBSERVATORY',178,44,'#f9ece0')
   }else{
    rect(0,0,256,256,'#4e2b20')
    for(let k=0;k<16;k++){rect(4+16*k,0,10,256,'#9e5830');rect(4+16*k,0,2,256,'#be7951')}
   }
   g.restore()
  }
 }
 const tex=new T.CanvasTexture(sheet)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 tex.name='Painted glass, rivets, panels and signage'
 return tex
}
