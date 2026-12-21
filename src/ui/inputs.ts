import type {Adapter} from '../input'
import './inputs.css'
import {actions} from '../input/bindings'

export const bindingPanel=`<div class="vr-rebind">
 <p>Select a binding, then press its replacement. Used controls swap places. Esc or Menu cancels.</p>
 <div class="vr-bind-head"><b>Driving controls</b><b>Keyboard</b><b>Gamepad</b></div>
 ${actions.map(([name,,pad],i)=>`<div><span>${name}</span><button data-bind="${i}" data-device="key" aria-label="${name} keyboard"></button>${pad>=0?`<button data-bind="${i}" data-device="pad" aria-label="${name} gamepad"></button>`:'<small>—</small>'}</div>`).join('')}
 <footer><button data-go="reset-layout">Restore layout</button><button data-go="cancel-layout">Cancel</button></footer>
 <output role="status" data-binding-status></output>
 <p>Arrow keys and right Shift remain shortcuts. Use Controller lab for stick axes and calibration. ¹ Dedicated pitch mode only.</p>
</div>`

export const padConsole=`<section class="vr-pads">
 <div class="vr-pad-head"><h3>Controller lab</h3><b data-pad-state></b></div>
 <p data-raw-id></p>
 <div class="vr-pad-choice"><button data-pad="mode">Input · Auto</button><button data-pad="slot">Next controller</button></div>
 <div class="vr-live">
   <div class="vr-stick"><b></b></div>
   <div class="vr-pedals"><div>Steer <span data-stick></span></div>
   <label>LT / L2 <meter min="0" max="1" value="0"></meter> <output></output></label>
   <label>RT / R2 <meter min="0" max="1" value="0"></meter> <output></output></label></div>
 </div>
 <div class="vr-raw"><div data-raw-axis></div><div data-raw-buttons></div></div>
 <div class="vr-pad-tools">
   <button data-pad="test">Test inputs</button><button data-pad="rest">Set neutral</button>
   <button data-pad="deadzone">Stick zone</button><button data-pad="triggerZone">Pedal zone</button>
   <button data-pad="map">Map controller</button><button data-pad="reset">Reset controls</button>
 </div>
 <p role="status" data-pad-report></p>
 <p>Press a button with this tab active, then release. Auto switches to a fresh trigger squeeze or gameplay key. The first face press for takeover is reserved.</p>
 <p>Rest the controls before setting neutral. Use ← → on a zone to adjust it. Use Map for a raw controller or to teach a different layout.</p>
</section>`
const fmt=(n:number)=>Number.isFinite(n)?n.toFixed(2):'–'
export function calibrator(input:Adapter,key:string,d=1){
 if(input.mapper){
  if(key==='map'&&input.mapper.optional)input.finishMapping()
  else input.stopTest()
  return
 }
 if(input.testing){input.stopTest();return}
 switch(key){
  case 'mode':{
   const modes=['Auto','Keyboard','Controller'] as const
   input.setMode(modes[(modes.indexOf(input.mode)+d+3)%3]);break
  }
  case 'slot':input.cycleDevice();break
  case 'test':input.clear();input.testing=true;break
  case 'rest':input.calibrate();break
  case 'deadzone':case 'triggerZone':input.tune(key,d);break
  case 'reset':input.reset();break
  case 'map':input.startMapping();break
 }
}
export function showPad(root:HTMLElement,a:Adapter){
 const layout=a.bindings
 for(const b of root.querySelectorAll<HTMLButtonElement>('button[data-bind]')){
  const i=Number(b.dataset.bind),pad=b.dataset.device==='pad'
  const text=layout.label(i,pad,a.family==='PlayStation')
  if(b.textContent!==text)b.textContent=text
  b.classList.toggle('listening',layout.pending?.row===i&&layout.pending.pad===pad)
 }
 const status=root.querySelector('output[data-binding-status]')
 if(status&&status.textContent!==layout.note)status.textContent=layout.note
 const el=(selector:string)=>root.querySelector<HTMLElement>(selector)!
 const write=(s:string,v:string)=>{const e=el(s);if(e&&e.textContent!==v)e.textContent=v}
 const g=a.raw,n=a.mapped
 write('[data-pad-state]',a.mapper?'Mapping':a.testing?'Testing':!g?'Waiting':!n?'Raw input':a.pad?'Pad active':'Keyboard')
 write('[data-raw-id]',g?'Pad '+(g.index+1)+' · '+g.id.slice(0,96)+' · '+(a.profile?.custom?'Custom':g.mapping||'Unmapped'):'Connect through device settings. Activate this tab and press any controller button.')
 write('[data-pad=mode]','Input · '+a.mode)
 write('[data-pad=slot]','Next pad · '+a.slots.length+' visible')
 write('[data-pad=test]',a.testing?'End test':a.mapper?'Cancel mapping':'Test inputs')
 write('[data-pad=map]',a.mapper?.optional?'Skip horn':a.mapper?'Cancel mapping':'Map controller')
 write('[data-pad=deadzone]','Stick zone · '+Math.round(a.deadzone*100)+'%')
 write('[data-pad=triggerZone]','Pedal zone · '+Math.round((a.profile?.triggerZone??.02)*100)+'%')
 write('[data-pad-report]',a.mapper?a.mapper.prompt:a.testing?'Test only · Menu or Esc to exit':a.message||a.feedback)
 const [x,y]=n?.axes??[0,0]
 el('.vr-stick b').style.transform='translate('+(x*28)+'px,'+(y*28)+'px)'
 write('[data-stick]','X '+fmt(x)+'   Y '+fmt(y))
 el('.vr-pedals').querySelectorAll('meter').forEach((m,i)=>{
  const v=n?.buttons[6+i].value??0;m.value=v
  m.nextElementSibling!.textContent=fmt(v)
 })
 write('[data-raw-axis]','Axes   '+(g?.axes.slice(0,12).map((v,i)=>i+'·'+fmt(v)).join('   ')||'—'))
 const buttons=el('[data-raw-buttons]')
 const count=Math.min(36,g?.buttons.length??0)
 if(buttons.children.length!==count){
  buttons.replaceChildren(...Array.from({length:count},()=>document.createElement('span')))
 }
 for(let i=0;i<count;i++){
  const b=g!.buttons[i],text=i+' '+fmt(b.value)
  const box=buttons.children[i]
  if(box.textContent!==text)box.textContent=text
  box.classList.toggle('vr-lit',b.value>.03||b.pressed)
 }
}
