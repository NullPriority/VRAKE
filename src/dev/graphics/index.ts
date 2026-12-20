import {Pane} from 'tweakpane'
import {type Settings,type Key,controls,ids,groups,daylight,builtins,serialize,parse} from './settings'
import type {Nav} from '../../input'
import {channels,defaults,labels,mixer,type Channel} from './mix'
import './panel.css'
const store='vrake.graphics.v1'
export class Workbench{
 readonly root=document.createElement('aside')
 readonly settings={...daylight}
 private pane:Pane
 private select:HTMLSelectElement
 private values:Settings={...daylight}
 private previous:Settings={...daylight}
 private queued=false
 private bank=new Map(Object.entries(builtins))
 private current='Tidebreak Daylight'
 private cursor:HTMLElement|null=null
 private focus:HTMLElement|null=null
 private shown=0
 private sound=false
 private beforeMix={...mixer.values}
 private fps=0
 private elapsed=0
 private samples=0
 private groupControls=new Map<Key,HTMLElement>()
 constructor(app:HTMLElement,private display:string,private close:()=>void){
  const root=this.root
  root.className='vr-panel'
  root.ariaLabel='Options'
  root.hidden=true
  root.innerHTML=`<header><span>Options</span><button data-op="close">F2 · Close ×</button></header>
  <div class="vr-options-tabs" role="tablist" aria-label="Options">
   <button id="opt-display" role="tab" data-page="graphics" aria-controls="graphics-pane" aria-selected="true">Graphics</button>
   <button id="opt-audio" role="tab" data-page="audio" aria-controls="audio-pane" aria-selected="false">Audio</button>
  </div>
  <section role="tabpanel" aria-labelledby="opt-display" id="graphics-pane">
  <div class="vr-stats"></div><select aria-label="Preset"></select>
  <div class="vr-tabs">${groups.map((g,i)=>'<button data-tab="'+i+'">'+g+'</button>').join('')}</div>
  <div class="vr-sliders"></div><p data-tip></p>
  <div class="vr-actions">
   <button data-op="group">Reset group</button><button data-op="undo">Revert changes</button>
   <button data-op="default">Restore Tidebreak Daylight</button>
   <button data-op="save">Save local preset</button><button data-op="delete">Delete saved</button>
   <button data-op="import">Import JSON</button><button data-op="export">Export JSON</button>
  </div>
  </section>
  <section role="tabpanel" aria-labelledby="opt-audio" id="audio-pane" hidden>
   <div class="mix-head"><b>Volume</b><span>Tap ▶ to listen</span></div>
   ${channels.map(k=>`<div class="mix-row" data-bus="${k}">
    <label for="mix-${k}">${labels[k]}</label>
    <input id="mix-${k}" type="range" min="0" max="100" step="1" data-level="${k}">
    <output for="mix-${k}"></output>
    <button data-preview="${k}" aria-label="Preview ${labels[k]}">▶</button>
   </div>`).join('')}
   <div class="vr-actions"><button data-op="resetMix">Reset audio</button><button data-op="undoMix">Revert changes</button></div>
   <small>Saved on this device. Subtitles stay visible at zero volume.</small>
  </section>
  <p data-alert role="status"></p>
  <small data-nav>↑ ↓ Select　← → Adjust　Enter Apply　Esc Back</small>
  <small>Practice paused</small>`
  app.append(root)
  this.select=root.querySelector('select')!
  this.pane=new Pane({container:root.querySelector<HTMLElement>('.vr-sliders')!})
  for(const k of ids){
   const def=controls[k]
   const b=this.pane.addBinding(this.settings,k,{label:def.label,min:def.min,max:def.max,step:def.step})
   b.element.dataset.key=k
   b.element.title=def.help
   this.groupControls.set(k,b.element)
   if((k==='particles'||k==='occlusion')&&display!=='WebGPU'){b.disabled=true;b.element.title='WebGPU required for this effect'}
   b.on('change',()=>{this.queued=true;this.tip(k)})
  }
  try{
   const data:unknown=JSON.parse(localStorage.getItem(store)||'[]')
   if(!Array.isArray(data)||data.length>10)throw Error()
   for(const text of data){
    const {name,settings}=parse(text)
    if(!Object.hasOwn(builtins,name))this.bank.set(name,settings)
   }
  }catch{this.note('Invalid saved looks skipped. Built-ins available.')}
  this.refresh()
  this.paintMix()
  root.addEventListener('input',e=>{
   const el=e.target as HTMLInputElement
   if(el.dataset.level)this.setMix({...mixer.values,[el.dataset.level]:el.valueAsNumber})
  })
  root.addEventListener('keydown',e=>{
   if(!this.sound||!(e.target instanceof HTMLInputElement))return
   const keys:Record<string,Nav>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok'}
   const n=keys[e.code]
   if(n){e.preventDefault();e.stopPropagation();this.navigate(n)}
  })
  this.select.onchange=()=>this.apply(this.select.value)
  this.tab(0)
  root.addEventListener('click',e=>{
   const button=(e.target as HTMLElement).closest('button')
   if(!button)return
   if(button.dataset.page){this.page(button.dataset.page==='audio');return}
   if(button.dataset.preview){this.listen(button.dataset.preview as Channel);return}
   if(button.dataset.tab){this.tab(+button.dataset.tab);this.highlight(button);return}
   this.act(button.dataset.op)
  })
  root.addEventListener('focusin',e=>{
   const el=(e.target as HTMLElement).closest<HTMLElement>('button,select,[data-key],[data-level]')
   if(el)this.highlight(el.dataset.preview?this.root.querySelector<HTMLInputElement>('#mix-'+el.dataset.preview)!:el)
  })
  root.addEventListener('mouseover',e=>{
   const el=(e.target as HTMLElement).closest<HTMLElement>('button,select,[data-key],[data-level]')
   if(el)this.highlight(el.dataset.preview?this.root.querySelector<HTMLInputElement>('#mix-'+el.dataset.preview)!:el)
  })
 }
 private paintMix(){
  for(const k of channels){
   const input=this.root.querySelector<HTMLInputElement>('#mix-'+k)!,v=mixer.values[k]
   input.value=String(v);input.setAttribute('aria-valuetext',v+' percent')
   input.style.setProperty('--pct',v+'%')
   input.nextElementSibling!.textContent=v+'%'
  }
 }
 private setMix(next:typeof defaults){
  this.note(mixer.set(next)?'':'Volume saved for this session only.')
  this.paintMix()
 }
 private listen(k:Channel){
  this.note('Loading sample…')
  void mixer.preview?.(k).then(message=>{if(message&&this.open&&this.sound)this.note(message)})
 }
 private page(audio:boolean){
  this.sound=audio
  this.root.querySelector<HTMLElement>('#graphics-pane')!.hidden=audio
  this.root.querySelector<HTMLElement>('#audio-pane')!.hidden=!audio
  this.root.querySelectorAll('[data-page]').forEach(el=>el.setAttribute('aria-selected',String((el.getAttribute('data-page')==='audio')===audio)))
  this.root.scrollTop=0
  this.highlight(this.root.querySelector<HTMLElement>('[aria-selected=true]')!)
  if(!audio)void mixer.preview?.()
  this.note('')
 }
 get open(){return !this.root.hidden}
 get name(){return this.current}
 get modified(){return ids.some(k=>this.settings[k]!==this.bank.get(this.current)?.[k])}
 toggle(open:boolean){
  this.root.hidden=!open
  if(open){
   this.focus=document.activeElement as HTMLElement
   this.beforeMix={...mixer.values}
   this.page(false)
   this.previous={...this.settings}
   this.highlight(this.root.querySelector<HTMLElement>('[data-tab="'+this.shown+'"]')!)
   this.root.scrollTop=0
  }else{
   void mixer.preview?.()
   ;(document.activeElement as HTMLElement)?.blur()
   this.focus?.focus({preventScroll:true})
  }
 }
 private refresh(){
  this.select.replaceChildren(...Array.from(this.bank.keys(),name=>new Option(name,name)))
  this.select.value=this.current
 }
 private note(text:string){this.root.querySelector('[data-alert]')!.textContent=text}
 private tip(key:Key){this.root.querySelector('[data-tip]')!.textContent=controls[key].help}
 private tab(i:number){
  this.shown=i
  this.root.querySelectorAll('[data-tab]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  for(const [k,el] of this.groupControls)el.style.display=controls[k].group===groups[i]?'':'none'
  const extra=['Warmth adjusts direct light.','Paint and clearcoat affect the sedan body.','Haze adjusts with viewing distance.','Lower bloom scale under Quality to reduce cost.','Chase settings apply while driving. Set motion to zero to reduce movement.',this.display==='WebGPU'?'Shadow maps 1536 / 2560 / 4096 px. Standard caps at 3.7 MP.':'Shadow maps 1024 / 2048 / 3072 px. Standard caps at 1.44 MP.']
  this.root.querySelector('[data-tip]')!.textContent=extra[i]
 }
 private highlight(el:HTMLElement){
  this.cursor?.classList.remove('vr-highlight')
  this.cursor=el
  el.classList.add('vr-highlight')
  if(el.dataset.key)this.tip(el.dataset.key as Key)
 }
 navigate(n:Nav){
  const choices=Array.from(this.root.querySelectorAll<HTMLElement>('button,select,[data-key],[data-level]')).filter(el=>el.offsetHeight>0&&!el.matches(':disabled,[aria-pressed=false],[aria-selected=false],[data-preview]'))
  const el=this.cursor??this.select
  const d=n==='up'||n==='left'?-1:1
  if(n==='ok'){
   if(el.dataset.level)this.listen(el.dataset.level as Channel)
   else if(el.dataset.page)this.page(!this.sound)
   else if(el===this.select)this.navigate('right')
   else if(el instanceof HTMLButtonElement)el.click()
   return
  }
  if(n==='left'||n==='right'){
   if(el.dataset.page){this.page(!this.sound);return}
   if(el.dataset.level){
    const k=el.dataset.level as Channel
    this.setMix({...mixer.values,[k]:mixer.values[k]+d*5});return
   }
   if(el.dataset.key){
    const k=el.dataset.key as Key
    const {min,max,step}=controls[k]
    this.settings[k]=Math.max(min,Math.min(max,Number((this.settings[k]+d*step).toFixed(3))))
    this.changed();return
   }
   if(el===this.select){
    const names=[...this.bank.keys()]
    this.apply(names[(this.select.selectedIndex+d+names.length)%names.length]);return
   }
   if(el.dataset.tab){
    this.tab((this.shown+d+groups.length)%groups.length)
    this.highlight(this.root.querySelector<HTMLElement>('[data-tab="'+this.shown+'"]')!)
    return
   }
  }
  const next=choices[(choices.indexOf(el)+d+choices.length)%choices.length]
  this.highlight(next)
  if(this.sound&&this.root.contains(document.activeElement))next.focus({preventScroll:true})
  next.scrollIntoView({block:'nearest'})
 }
 private changed(){
  this.pane.refresh()
  this.queued=true
 }
 private apply(name:string){
  this.previous={...this.values}
  this.current=name
  this.select.value=name
  Object.assign(this.settings,this.bank.get(name))
  this.note(name+' selected')
  this.changed()
 }
 private persist(){
  const saved=[...this.bank].filter(([name])=>!Object.hasOwn(builtins,name)).map(([name,s])=>JSON.stringify(serialize(s,name)))
  try{localStorage.setItem(store,JSON.stringify(saved));return true}catch{this.note('Local storage unavailable. Use Export JSON.');return false}
 }
 private act(what?:string){
  switch(what){
   case 'resetMix':this.setMix(defaults);break
   case 'undoMix':this.setMix(this.beforeMix);break
   case 'close':this.close();break
   case 'group':
    this.previous={...this.values}
    for(const k of ids)if(controls[k].group===groups[this.shown])this.settings[k]=daylight[k]
    this.changed();this.note(groups[this.shown]+' reset');break
   case 'undo':
    Object.assign(this.settings,this.previous)
    this.previous={...this.values};this.changed();this.note('Previous settings restored');break
   case 'default':this.apply('Tidebreak Daylight');break
   case 'save':{
    let i=1
    while(this.bank.has('Local '+i))i++
    if(i>10){this.note('Delete a saved preset first. Limit is 10.');break}
    this.current='Local '+i
    this.bank.set(this.current,{...this.values});this.refresh()
    if(this.persist())this.note(this.current+' saved on this device');break
   }
   case 'delete':
    if(Object.hasOwn(builtins,this.current)){this.note('Choose a local preset to delete.');break}
    this.bank.delete(this.current);this.refresh();this.apply('Tidebreak Daylight');this.persist();break
   case 'export':{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(serialize(this.values,this.current),null,2)],{type:'application/json'}))
    link.download='vrake-'+this.current.replaceAll(' ','-')+'.json'
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);this.note('Exported '+this.current);break
   }
   case 'import':{
    const file=document.createElement('input');file.type='file';file.accept='.json,application/json'
    file.onchange=async()=>{
     const f=file.files?.[0]
     if(!f)return
     try{
      if(f.size>65536)throw Error('File exceeds 64 KiB')
      const doc=parse(await f.text())
      this.previous={...this.values}
      Object.assign(this.settings,doc.settings)
      this.changed()
      this.note('Imported '+doc.name+(doc.changed.length?' · Clamped '+doc.changed.join(', '):''))
     }catch{this.note('Invalid or unsupported preset. Settings unchanged.')}
    }
    file.click();break
   }
  }
 }
 frame(dt:number,apply:(s:Settings)=>void,status:string,family:string){
  if(this.queued){
   try{
    const safe=parse(JSON.stringify(serialize(this.settings,this.current)))
    apply(safe.settings)
    this.values=safe.settings
   }catch{
    Object.assign(this.settings,this.values)
    this.pane.refresh();apply(this.values);this.note('Restored last working settings')
   }
   this.queued=false
  }
  this.elapsed+=dt;this.samples++
  if(this.elapsed>=.5){this.fps=Math.round(this.samples/this.elapsed);this.elapsed=0;this.samples=0}
  if(this.open){
   const nav=this.root.querySelector('[data-nav]')!
   const confirm=family==='PlayStation'?'× Apply　○ Back':family==='Xbox'?'A Apply　B Back':family==='Standard'?'Bottom Apply　Right Back':'Enter Apply　Esc Back'
   const hint=(family==='Keyboard'?'':'D-pad ')+ '↑ ↓ Select　← → Adjust　'+(this.sound?confirm.replace('Apply','Listen'):confirm)
   if(nav.textContent!==hint)nav.textContent=hint
   const tier=this.settings.scale<.9?'Performance':this.settings.effects>.5?'High':'Standard'
   const text=[this.display,tier,this.fps+' fps',status!=='Ready'?status:this.modified?'Modified':'Active'].join('  ·  ')
   const el=this.root.querySelector('.vr-stats')!
   if(el.textContent!==text)el.textContent=text
  }
 }
}
