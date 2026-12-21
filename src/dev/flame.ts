// Opt-in, inclusive frame phases in wall milliseconds. Physics is asynchronous.
// A frame interval belongs to the previous render, not the newly started one.
const names=['Controls','Cab','Debris','District','Ghost','HUD / camera','Effects','Three submit']
const colors=['#69aabb','#b387eb','#eaa55a','#72c68d','#e580a8','#6fbde7','#eed084','#ed7852']
type Entry={tick:number;ms:number;cpu:number;parts:number[];physics:number;calls:number;triangles:number}
let enabled=false,view:HTMLCanvasElement|undefined,start=0,mark=0,stamp=0,lastPaint=0,physics=0
let current:Entry|undefined,worst:Entry|undefined
const history:Entry[]=[]
function draw(row:Entry){
 if(!view||!worst)return
 const g=view.getContext('2d')!
 g.font='12px monospace'
 const recent=history.slice(-120),times=recent.map(x=>x.ms).sort((a,b)=>a-b)
 const p95=times[Math.floor(.95*(times.length-1))]
 g.fillStyle='#081724ee';g.fillRect(0,0,580,276)
 g.font='bold 14px monospace';g.fillStyle='white'
 g.fillText('FRAME TRACE   p95 '+p95.toFixed(1)+' ms   ·   peak '+worst.ms.toFixed(1)+' ms    F3 close',14,20)
 recent.forEach((r,i)=>{
  g.fillStyle=r.ms>33.4?'#ef744a':'#7edcca'
  g.fillRect(14+i*4.6,65,4,-Math.min(37,r.ms*.65))
 })
 for(const [i,f] of [row,worst].entries()){
  const y=73+64*i
  g.fillStyle='#485566';g.fillRect(14,y,552,16)
  let x=14
  f.parts.forEach((v,j)=>{
   const w=v*552/Math.max(f.ms,f.cpu,.01)
   g.fillStyle=colors[j];g.fillRect(x,y,w,16)
   if(w>g.measureText(names[j]).width+9){g.fillStyle='#101d27';g.fillText(names[j],x+4,y+12)}
   x+=w
  })
  const width=552/Math.max(f.ms,f.cpu,.01)
  g.font='12px monospace'
  let left=14
  for(const [name,from,to,color] of [['Input',0,1,'#24717b'],['Scene',1,5,'#406154'],['UI + camera',5,6,'#356085'],['Render',6,8,'#a14537']] as const){
   const w=f.parts.slice(from,to).reduce((a,b)=>a+b,0)*width
   g.fillStyle=color;g.fillRect(left,y+17,w,16)
   if(w>g.measureText(name).width+9){g.fillStyle='white';g.fillText(name,left+4,y+29)}
   left+=w
  }
  g.fillStyle='#fff'
  g.fillText((i?'Peak':'Last')+' #'+f.tick+'  CPU '+f.cpu.toFixed(1)+' ms   worker '+f.physics.toFixed(1)+' ms   '+f.calls+' draws   '+Math.round(f.triangles/1000)+'k tris',14,y+48)
 }
 names.forEach((n,i)=>{
  g.fillStyle=colors[i];g.fillText(n+' '+worst!.parts[i].toFixed(1),14+i%4*138,218+17*Math.floor(i/4))
 })
 g.fillStyle='#b9cbd5';g.fillText('Peak CPU phases (ms) · gray = outside render · worker runs separately',14,261)
}
export function setupTrace(){
 const toggle=(on:boolean)=>{
  enabled=on;current=worst=undefined;history.length=0;physics=0
  view?.remove();view=undefined
  if(!on)return
  view=document.createElement('canvas');view.width=580;view.height=276
  view.style.cssText='position:fixed;top:12px;left:12px;z-index:99999;width:min(580px,95vw);height:auto;pointer-events:none'
  view.setAttribute('aria-label','Frame time and CPU flame chart')
  document.body.append(view)
 }
 window.addEventListener('keydown',e=>{
  if(e.code==='F3'&&!e.repeat){e.preventDefault();toggle(!enabled)}
 })
 if(new URLSearchParams(location.search).has('profile'))toggle(true)
}
export const reportTrace=()=>({names,history,worst})
export function workerCost(values:number[]){
 if(enabled)for(const v of values)physics+=v
}
export function beginTrace(t:number,tick:number){
 if(!enabled)return
 if(tick<0){current=undefined;physics=0;return}
 if(current&&tick>=current.tick&&t-stamp<1000){
  current.ms=t-stamp
  if(current.ms>0&&document.visibilityState==='visible'){
   history.push(current)
   if(history.length>3000)history.shift()
   if(!worst||current.ms>worst.ms)worst=current
   if(t-lastPaint>=200){draw(current);lastPaint=t}
  }
 }
 if(current&&tick<current.tick){history.length=0;worst=undefined}
 stamp=t;start=mark=performance.now()
 current={tick,ms:0,cpu:0,parts:Array(8).fill(0),physics,calls:0,triangles:0}
 physics=0
}
export function tracePhase(i:number){
 if(!current)return
 const now=performance.now()
 current.parts[i]+=now-mark;mark=now
}
export function endTrace(calls:number,triangles:number){
 if(!current)return
 tracePhase(7)
 current.cpu=mark-start;current.calls=calls;current.triangles=triangles
}
