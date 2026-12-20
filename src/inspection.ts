import type {Snapshot,ReplyFrame} from './contracts'
import {panelNames} from './sim/damage'

const fixtures=[
 ['left nose','port'],['right nose','impact'],['left door','port'],['right door','right'],
 ['left rear door','port'],['front to rear','port'],['rear to front','port'],
 ['right quarter','impact'],['left tail','stern'],['left roof','hero'],['rear screen','tail'],['left sill','port'],
]
/** Camera-relative studio inspection of real free-carriage strikes.
 * Only the vehicle is shown. The carriage is simulated in a fresh world. */
export function inspection(ui:HTMLElement,study:{select:(view:string)=>void;replay:(frame:Snapshot)=>void}){
 const bar=ui.querySelector('aside')!
 bar.innerHTML='<label>Strike <select id="strike"></select></label><button id="before">Before</button><label>Impact <input id="position" type="range" min="1" max="128" value="128" style="max-width:24vw;width:220px"></label><button id="after">After</button><button id="repeat">Play ¼×</button><button id="next">Next hit →</button>'
 const picker=bar.querySelector('select')!
 const slider=bar.querySelector('input')!
 const read=ui.querySelector('strong')!
 const hold=bar.querySelector<HTMLButtonElement>('#repeat')!
 const worker=new Worker(new URL('./bridge.ts',import.meta.url),{type:'module'})
 let frames:Snapshot[]=[],loop=0
 for(const [name] of fixtures)picker.add(new Option(name,name))
 function stop(){
  cancelAnimationFrame(loop)
  loop=0
  hold.textContent='Play ¼×'
 }
 function show(tick:number){
  if(!frames.length)return
  const frame=frames[tick-1]
  slider.value=String(tick)
  study.replay(frame)
  const damage=frame.car.sections!.map((d,i)=>({d,i})).sort((a,b)=>b.d-a.d).slice(0,3)
   .filter(x=>x.d>=.01).map(({d,i})=>panelNames[i]+' '+Math.round((1-d)*100)+' HP')
  read.textContent='T'+tick+' / '+(damage.join('  ·  ')||'Before impact')+'   / Drag to rotate'
 }
 function load(){
  stop()
  frames=[]
  read.textContent='Simulating impact…'
  for(const el of bar.querySelectorAll('button,input,select'))(el as HTMLButtonElement).disabled=true
  study.select(fixtures[picker.selectedIndex][1])
  worker.postMessage({type:'strike',which:picker.value})
 }
 worker.onmessage=({data}:MessageEvent<ReplyFrame>)=>{
  if(data.type==='error'){read.textContent=data.message;return}
  frames=data.history!
  for(const el of bar.querySelectorAll('button,input,select'))(el as HTMLButtonElement).disabled=false
  show(frames.length)
 }
 worker.onerror=()=>{read.textContent='Could not load the impact test'}
 picker.onchange=load
 slider.oninput=()=>{stop();show(+slider.value)}
 bar.querySelector<HTMLButtonElement>('#before')!.onclick=()=>{stop();show(50)}
 bar.querySelector<HTMLButtonElement>('#after')!.onclick=()=>{stop();show(128)}
 bar.querySelector<HTMLButtonElement>('#next')!.onclick=()=>{
  picker.selectedIndex=(picker.selectedIndex+1)%fixtures.length
  load()
 }
 hold.onclick=()=>{
  if(loop){stop();return}
  const start=performance.now()
  hold.textContent='Pause'
  const play=(now:number)=>{
   const t=Math.min(128,40+Math.max(0,Math.floor((now-start)*.03)))
   show(t)
   if(t===128)stop()
   else loop=requestAnimationFrame(play)
  }
  loop=requestAnimationFrame(play)
 }
 window.addEventListener('pagehide',()=>{stop();worker.terminate()},{once:true})
 load()
}
