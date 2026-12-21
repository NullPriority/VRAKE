// Node + tools/trace23.mjs captures. Static, self-contained Chrome CPU comparison.
import fs from 'node:fs'
const [base='old',next='pass2run',out='scratch/r23']=process.argv.slice(2)
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
function run(tag){
 const path='scratch/r23/'+tag+'/',p=read(path+'chrome.cpuprofile')
 const nodes=new Map(p.nodes.map(n=>[n.id,n]))
 function tree(id){
  const n=nodes.get(id),children=(n.children??[]).map(tree)
  const total=children.reduce((a,v)=>a+v[1],n.hitCount??0)
  return [n.callFrame.functionName||'(anonymous)',total,children.filter(c=>c[1]>4)]
 }
 const {frames,trace,stats}=read(path+'frames.json')
 const rows=frames.filter(r=>r[0]>=360&&r[0]<=2500)
 const q=(i,n)=>Math.round(rows.map(r=>r[i]).sort((a,b)=>a-b)[Math.floor((rows.length-1)*n)]*10)/10
 const interval=trace.history.filter(r=>r.tick>=1100&&r.tick<=1350)
 const summary={tag,count:rows.length,p50:q(1,.5),p95:q(1,.95),p99:q(1,.99),max:q(1,1),over50:rows.filter(r=>r[1]>50).length,medianBytes:q(3,.5),districtMax:Math.round(Math.max(...interval.map(r=>r.parts[3]))*10)/10,backend:stats.render.backend}
 return {summary,t:tree(p.nodes[0].id),frames:rows.map(r=>[r[0],+r[1].toFixed(1)])}
}
const all=[run(base),run(next)]
const summaries=all.map(a=>a.summary)
console.log(summaries)
fs.writeFileSync(out+'/timings.json',JSON.stringify(summaries,null,2))
fs.writeFileSync(out+'/flame.html',`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>VRAKE / Chrome traces</title>
<style>body{background:#091924;color:#fff4dc;margin:3vw;font:16px system-ui}h1{font-style:italic}h2{color:#7bdac9}small,p{color:#c1d1dc}canvas{width:100%;cursor:crosshair}button{padding:6px;background:#fc9048;border:none;border-radius:4px;cursor:pointer}output{margin-left:14px}section{border-top:1px solid #345263;margin:24px 0}</style>
<h1>VRAKE / Gullwing Gap</h1>
<p>Chrome · WebGPU · 1280 × 720 · identical recorded inputs. The time plot spans ticks 360–2500. The red line marks 50 ms. Each flame graph shows the main thread from tick 300 through the end of the capture. Wider blocks represent more CPU samples. Children under five samples are omitted. Click a bar to zoom.</p>
<script>const data=${JSON.stringify(all).replaceAll('<','\\u003c')}
data.forEach(({summary:s,t,frames},i)=>{
 const el=document.createElement('section')
 el.innerHTML='<h2>'+(i?'After':'Before')+' · '+s.p95+' ms p95 · '+s.over50+' frames over 50 ms</h2><p>'+s.count+' frames · '+s.p50+' ms median · '+s.p99+' ms p99 · '+s.max+' ms peak · '+(s.medianBytes/1e6).toFixed(2)+' MB median writes per frame</p><canvas width=1440 height=125></canvas><p><button>Reset zoom</button><output>Move over a bar to see sample share</output></p><canvas width=1440 height=460></canvas>'
 document.body.append(el)
 const [plot,chart]=el.querySelectorAll('canvas'),g=plot.getContext('2d'),ctx=chart.getContext('2d')
 const width=1440,h=18,scale=Math.min(.65,112/s.max)
 g.fillStyle='#f76145';g.fillRect(0,124-50*scale,width,1)
 for(const [tick,v] of frames){g.fillStyle=v>50?'#ff7951':'#7bdac9';g.fillRect((tick-360)*width/2140,124,1.3,-v*scale)}
 let rect=[]
 function paint(n,x,y,w){
  if(w<.6||y<0)return
  rect.push([x,y,w,n])
  ctx.fillStyle='hsl('+(15+n[0].length*7%44)+' 87% '+(54+(y/h%3)*6)+'%)';ctx.fillRect(x,y,w-.4,h-1)
  if(w>26){ctx.fillStyle='#182638';ctx.font='13px monospace';ctx.fillText(n[0].slice(0,Math.floor((w-5)/8)),x+2,y+13)}
  for(const child of n[2]){const dw=w*child[1]/n[1];paint(child,x,y-h,dw);x+=dw}
 }
 function show(n){rect=[];ctx.clearRect(0,0,width,460);paint(n,0,442,width)}
 function hit(e){const x=e.offsetX*width/chart.clientWidth,y=e.offsetY*460/chart.clientHeight;return rect.find(([a,b,w])=>x>=a&&x<a+w&&y>=b&&y<b+h)?.[3]}
 chart.onmousemove=e=>{const n=hit(e);if(n)el.querySelector('output').textContent=n[0]+' · '+n[1]+' samples · '+(100*n[1]/t[1]).toFixed(2)+'% of profile'}
 chart.onclick=e=>show(hit(e)||t);el.querySelector('button').onclick=()=>show(t);show(t)
})
</script>`)
