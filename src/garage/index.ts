import * as T from 'three/webgpu'
import type {Nav} from '../input'
import {normalizeBuild,saveBuild,stock,options,isStockTune,type Build} from './build'
import {blueprints,channels,swatches,tuneRows,type Channel} from './catalog'
import './style.css'

interface GarageArgs {
 app:HTMLElement
 camera:T.PerspectiveCamera
 initial:Build
 preview:(b:Build)=>void
 close:(b:Build)=>void
 root:()=>T.Group
}
const tabs=['Looks','Parts','Paint','Setup']
const partLabels={bumper:'Bumpers',hood:'Hood',arches:'Fenders',spoiler:'Spoiler',wheels:'Wheels',finish:'Finish',livery:'Graphics'}
const views=[['Front',-.79,.28,1],['Side',-Math.PI/2,.13,1],['Rear',-2.42,.25,1],['Hood',-.54,.61,1.62],['Rims',-1.33,.12,1.89]] as const
const snapshotKey='vrake.garage.snapshots.1'
const wrap=(n:number,len:number)=>(n%len+len)%len
const snd=(k:string)=>'<svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path stroke="currentColor" stroke-width="2" fill="none" d="'+(k==='left'?'M9 2L3 7L9 12':'M3 2L9 7L3 12')+'"/></svg>'
const chip=(b:Build)=>`<i aria-hidden="true" style="--a:${b.paint.main};--b:${b.paint.hood};--c:${b.paint.accent};--d:${b.paint.stripe}"></i>`

export function createGarage({app,camera,initial,preview,close,root}:GarageArgs){
 const saved=camera.clone(),base=normalizeBuild(initial)
 let draft=normalizeBuild(base),tab=0,channel:Channel='main',slot=0,selectedView=0
 let target=-.79,yaw=target,tilt=.28,targetTilt=tilt,zoom=1,targetZoom=1,spin=false
 let aim=0,focus=0,drop=0,low=0,dead=false,notice=0,dirty=false,mixing=false,fine=false
 const page=document.createElement('div')
 page.className='custom15'
 page.setAttribute('role','dialog');page.ariaLabel='Customize Strake S4'
 page.innerHTML=`<section class="g15-stage">
 <div class="g15-brand"><span>VRAKE &nbsp; / &nbsp; CUSTOM SHOP</span><h1>Strake <em>S4</em></h1><small></small></div>
 <div class="g15-orbit" aria-label="Drag to orbit, scroll to zoom"></div>
 <div class="g15-camera"><span>Drag to orbit · Scroll to zoom</span>
 <div><button data-id="angle" aria-label="Change camera angle"></button><button data-id="spin">Orbit</button><button data-id="minus" aria-label="Zoom out">−</button><button data-id="plus" aria-label="Zoom in">+</button></div></div>
 </section>
 <section class="g15-panel">
 <header><span><i></i> CUSTOMIZE</span><button data-id="reset">Factory reset</button></header>
 <nav>${tabs.map((s,i)=>`<button data-id="tab${i}">${s}</button>`).join('')}</nav>
 <div class="g15-scroll"></div>
 <div class="g15-status" aria-live="polite"></div>
 <footer><button data-id="cancel">Cancel</button><button data-id="save">Apply build ${snd('right')}</button></footer>
 </section>`
 app.append(page)
 const q=<U extends HTMLElement=HTMLElement>(s:string)=>page.querySelector<U>(s)!
 const area=q('.g15-scroll'),orbit=q('.g15-orbit'),status=q('.g15-status')
 let slots:(Build|null)[]=[null,null,null]
 try{
  const items=JSON.parse(localStorage.getItem(snapshotKey)??'[]')
  if(Array.isArray(items))slots=slots.map((_,i)=>items[i]?normalizeBuild(items[i]):null)
 }catch{}
 function say(msg=''){
  clearTimeout(notice)
  status.textContent=msg||(dirty?'Previewing changes · Apply to keep':'Changes preview on the car')
  if(msg)notice=window.setTimeout(()=>say(),3200)
 }
 const button=(id:string)=>q<HTMLButtonElement>('[data-id="'+id+'"]')
 function view(i:number){
  selectedView=wrap(i,views.length);spin=false
  const [,bearing,altitude,z]=views[selectedView]
  target+=Math.atan2(Math.sin(bearing-target),Math.cos(bearing-target))
  targetTilt=altitude;targetZoom=z
  aim=selectedView===3?-1.10:selectedView===4?-1.35:0
  drop=selectedView===4?-.26:selectedView===3?.15:0
  cameraButtons()
 }
 function cameraButtons(){
  button('angle').innerHTML=views[selectedView][0]+' '+snd('right')
  button('spin').setAttribute('aria-pressed',String(spin))
 }
 function zoomBy(amount:number){
  targetZoom=T.MathUtils.clamp(targetZoom+amount,.84,2.3)
 }
 const idx=(x:number)=>String(x+1).padStart(2,'0')
 const stepper=(key:string,title:string,n:number,labels:readonly string[])=>`<button data-id="${key}" class="g15-row" aria-label="${title}, ${labels[n]}">
  <span>${title}</span><b><i data-prev>${snd('left')}</i>${labels[n]}<i>${snd('right')}</i></b>
  <s style="--length:${labels.length};--pick:${n}"></s></button>`
 function paint(){
  const channelNames=Object.keys(channels) as Channel[]
  const current=draft.paint[channel]
  return `<h2>Paint sections</h2><div class="g15-channels">${channelNames.map(k=>`<button data-id="ink-${k}" aria-pressed="${k===channel}"><i style="background:${draft.paint[k]}"></i>${channels[k]}</button>`).join('')}</div>
   <h2>Palette <span>${current.toUpperCase()}</span></h2>
   <div class="g15-swatches">${swatches.map((v,i)=>`<button data-id="sw${i}" style="--sw:${v}" aria-label="Paint ${v}" aria-pressed="${v===current}"></button>`).join('')}</div>
   <div class="g15-pair"><button data-id="mix" aria-pressed="${mixing}">${mixing?'Close mixer':'Mix color'} <i style="background:${current}"></i></button>
   <button data-id="match">${channel==='main'?'Match hood':'Match body'}</button></div>
   ${mixing?`<div class="g15-mixer">
    <div class="g15-pair"><button data-id="step">Step · ${fine?'1':'16'}</button><button data-id="picker">System picker</button></div>
    ${['Red','Green','Blue'].map((name,i)=>{
     const n=parseInt(current.slice(i*2+1,i*2+3),16)
     return `<button data-id="rgb${i}" class="g15-row"><span>${name}</span>
      <b><i data-prev>${snd('left')}</i>${n}<i>${snd('right')}</i></b>
      <u style="--ink:${['#ff6251','#35e89e','#4ca1ff'][i]};--pos:${100*n/255}%"></u></button>`
    }).join('')}
   </div>`:''}
   <input type="color" value="${current}" hidden aria-label="Custom paint">
   ${stepper('finish','Finish',draft.finish,options.finish)}${stepper('livery','Graphics',draft.livery,options.livery)}`
 }
 function render(){
  for(const [i] of tabs.entries())button('tab'+i).setAttribute('aria-pressed',String(tab===i))
  const at=area.scrollTop
  const style=blueprints.findIndex(p=>JSON.stringify({...p.build,tune:draft.tune})===JSON.stringify(draft))
  q('.g15-brand small').textContent=(blueprints[style]?.name??'One of one')+'  /  '+options.finish[draft.finish]
  if(tab===0){
   area.innerHTML=`<h2>Signature builds <span>12 looks</span></h2>
   <div class="g15-looks">${blueprints.map((p,i)=>`<button data-id="look${i}" aria-pressed="${style===i}">${chip(p.build)}<span>${p.name}<small>${p.note}</small></span></button>`).join('')}</div>
   <h2>My builds <span>Includes setup</span></h2>
   <div class="g15-saves">${slots.map((v,i)=>`<button data-id="slot${i}" aria-pressed="${i===slot}">${v?chip(v):''}${idx(i)} ${v?'Saved':'Empty'}</button>`).join('')}</div>
   <div class="g15-pair"><button data-id="write">${slots[slot]?'Replace':'Save'} ${idx(slot)}</button><button data-id="recall" ${!slots[slot]?'disabled':''}>Load ${idx(slot)}</button></div>`
  }else if(tab===1){
   area.innerHTML='<h2>Body &amp; wheels <span>Strake S4</span></h2>'+ (Object.keys(options) as (keyof typeof options)[]).map(k=>stepper(k,partLabels[k],draft[k],options[k])).join('')+'<p>Choose a part, then use the arrows to compare designs. Adjust tire size in Setup.</p>'
  }else if(tab===2){
   area.innerHTML=paint()
   const picker=q<HTMLInputElement>('input')
   picker.onchange=()=>change(b=>b.paint[channel]=picker.value)
  }else{
   area.innerHTML='<h2>Chassis &amp; grip <span>27 setups</span></h2>'+tuneRows.map(([k,title,labels,body])=>stepper(k,title,draft.tune[k]+1,labels)+'<p>'+body+'</p>').join('')+
   `<div class="g15-tune">${isStockTune(draft.tune)?'Factory setup · Shared board eligible':'Custom setup · Local runs only'}</div><button data-id="tuneReset">Restore factory setup</button>`
  }
  area.scrollTop=at
 }
 let cursor='tab0'
 function mark(id:string,scroll=true){
  const el=button(id)
  if(!el||el.disabled)return
  button(cursor)?.classList.remove('g15-hot')
  cursor=id;el.classList.add('g15-hot')
  if(scroll){
   el.focus({preventScroll:true})
   if(area.contains(el)){
    const r=el.getBoundingClientRect(),a=area.getBoundingClientRect()
    if(r.bottom>a.bottom)area.scrollTop+=r.bottom-a.bottom+6
    if(r.top<a.top)area.scrollTop-=a.top-r.top+6
   }
  }
 }
 function change(write:(b:Build)=>void){
  const next=normalizeBuild(draft)
  write(next)
  draft=normalizeBuild(next);dirty=JSON.stringify(base)!==JSON.stringify(draft)
  preview(normalizeBuild(draft));say();render();mark(cursor)
 }
 function action(id:string,d=1){
  if(dead)return
  if(id==='save'||id==='cancel'){
   if(id==='save')saveBuild(draft)
   close(normalizeBuild(id==='save'?draft:base));return
  }
  if(id==='angle'){view(selectedView+d);return}
  if(id==='spin'){spin=!spin;cameraButtons();return}
  if(id==='plus'||id==='minus'){zoomBy(id==='plus'?.18:-.18);return}
  if(id==='reset'){view(0);change(b=>Object.assign(b,stock));return}
  if(id.startsWith('tab')){
   tab=+id.slice(3);area.scrollTop=0;render();mark(id);return
  }
  if(id.startsWith('look')){
   if(selectedView>=3)view(0)
   change(b=>Object.assign(b,blueprints[+id.slice(4)].build,{tune:b.tune}));return
  }
  if(id.startsWith('slot')){slot=+id.slice(4);render();mark(id);return}
  if(id==='write'){
   slots[slot]=normalizeBuild(draft)
   try{localStorage.setItem(snapshotKey,JSON.stringify(slots));say('Saved to build '+idx(slot))}catch{say('Saved for this visit only')}
   render();mark(id);return
  }
  if(id==='recall'&&slots[slot]){change(b=>Object.assign(b,slots[slot]));return}
  if(id.startsWith('ink-')){
   channel=id.slice(4) as Channel
   if(channel==='rim')view(4)
   else if(channel==='hood')view(3)
   else if(selectedView>=3)view(0)
   render();mark(id);return
  }
  if(id.startsWith('sw')){change(b=>b.paint[channel]=swatches[+id.slice(2)]);return}
  if(id==='mix'){
   mixing=!mixing;render();mark(mixing?'rgb0':'mix')
   if(mixing)q('.g15-mixer').scrollIntoView({block:'nearest'})
   return
  }
  if(id==='step'){fine=!fine;render();mark('step');return}
  if(id.startsWith('rgb')){
   const at=+id.at(-1)!*2+1
   change(b=>{
    const old=b.paint[channel],component=parseInt(old.slice(at,at+2),16)
    const value=T.MathUtils.clamp(component+d*(fine?1:16),0,255)
    b.paint[channel]=old.slice(0,at)+value.toString(16).padStart(2,'0')+old.slice(at+2)
   })
   return
  }
  if(id==='picker'){q<HTMLInputElement>('input').click();return}
  if(id==='match'){change(b=>b.paint[channel==='main'?'hood':channel]=b.paint.main);return}
  if(id==='tuneReset'){change(b=>b.tune={...stock.tune});return}
  if(Object.hasOwn(options,id)){
   const k=id as keyof typeof options
   if(id!=='finish'&&id!=='livery')view(id==='spoiler'?2:id==='hood'?3:id==='wheels'?4:id==='arches'?1:0)
   change(b=>b[k]=wrap(b[k]+d,options[k].length));return
  }
  if(Object.hasOwn(draft.tune,id)){
   const k=id as keyof Build['tune']
   view(1);change(b=>b.tune[k]=wrap(b.tune[k]+1+d,3)-1)
  }
 }
 const groups=()=>{
  const rows=[['reset'],tabs.map((_,i)=>'tab'+i)]
  function add(prefix:string,count:number,cols:number){
   for(let i=0;i<count;i+=cols)rows.push(Array.from({length:Math.min(count-i,cols)},(_,j)=>prefix+(i+j)))
  }
  if(!tab){add('look',blueprints.length,2);add('slot',3,3);rows.push(slots[slot]?['write','recall']:['write'])}
  if(tab===1)rows.push(...Object.keys(options).map(k=>[k]))
  if(tab===2){
   const keys=Object.keys(channels).map(k=>'ink-'+k)
   rows.push(keys.slice(0,3),keys.slice(3))
   add('sw',swatches.length,10)
   rows.push(['mix','match'])
   if(mixing)rows.push(['step','picker'],['rgb0'],['rgb1'],['rgb2'])
   rows.push(['finish'],['livery'])
  }
  if(tab===3)rows.push(['height'],['roll'],['tires'],['tuneReset'])
  rows.push(['cancel','save'],['angle','spin','minus','plus'])
  return rows
 }
 function nav(n:Nav){
  if(n==='back'||n==='menu'){action('cancel');return}
  if(n==='ok'){action(cursor);return}
  const rows=groups(),i=rows.findIndex(r=>r.includes(cursor))
  if(i<0){mark('tab'+tab);return}
  const x=rows[i].indexOf(cursor)
  if(n==='up'||n==='down'){
   const row=rows[wrap(i+(n==='up'?-1:1),rows.length)]
   mark(row[Math.min(x,row.length-1)])
  }
  if(n==='left'||n==='right'){
   const d=n==='left'?-1:1
   if(rows[i].length===1){if(button(cursor).classList.contains('g15-row'))action(cursor,d);return}
   const to=rows[i][wrap(x+d,rows[i].length)]
   mark(to)
   if(to.startsWith('tab'))action(to)
  }
 }
 page.addEventListener('click',event=>{
  const target=event.target as Element
  const b=target.closest<HTMLButtonElement>('button')
  if(!b||!b.dataset.id)return
  mark(b.dataset.id,false)
  action(b.dataset.id,target.closest('[data-prev]')?-1:1)
 })
 page.addEventListener('focusin',e=>{const id=(e.target as HTMLElement).dataset.id;if(id)mark(id,false)})
 let drag:{x:number;y:number}|undefined
 orbit.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};orbit.setPointerCapture(e.pointerId);spin=false;cameraButtons()}
 orbit.onpointermove=e=>{
  if(!drag)return
  target+=(e.clientX-drag.x)*.011
  targetTilt=T.MathUtils.clamp(targetTilt+(e.clientY-drag.y)*.005,.05,.90)
  drag={x:e.clientX,y:e.clientY}
 }
 orbit.onlostpointercapture=()=>drag=undefined
 orbit.onwheel=e=>{e.preventDefault();zoomBy(-Math.sign(e.deltaY)*.14)}
 const spot=new T.Vector3(),eye=new T.Vector3()
 function update(dt:number){
  const s=1-Math.exp(-Math.min(.1,dt)*11)
  if(spin)target+=dt*.27
  yaw+=(target-yaw)*s;tilt+=(targetTilt-tilt)*s;zoom+=(targetZoom-zoom)*s
  focus+=(aim-focus)*s;low+=(drop-low)*s
  const rect=orbit.getBoundingClientRect(),w=innerWidth,h=innerHeight
  const range=Math.max(6.15,7.15*h/Math.max(1,rect.width),3.82*h/Math.max(1,rect.height))/zoom
  const origin=root()
  spot.set(0,.73+low,focus).applyQuaternion(origin.quaternion).add(origin.position)
  eye.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),-Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(range).applyQuaternion(origin.quaternion)
  camera.position.copy(spot).add(eye);camera.lookAt(spot)
  camera.fov=42
  camera.setViewOffset(w,h,(w-rect.width)/2-rect.left,(h-rect.height)/2-rect.top,w,h)
  camera.updateProjectionMatrix()
 }
 cameraButtons();render();say();mark('tab0');update(0)
 return {nav,update,dispose(){
  dead=true;clearTimeout(notice)
  const aspect=camera.aspect
  camera.copy(saved,false);camera.aspect=aspect;camera.updateProjectionMatrix()
  page.remove()
 }}
}
