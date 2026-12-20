import type {Nav} from '../input'
import {DRIVERS} from './roster'
import './selector.css'

/** The shared Adapter supplies keyboard and controller edges via nav(). */
export function createDriverSelector(host:HTMLElement,initial:number,preview:(index:number)=>void,confirm:(index:number)=>void,cancel:()=>void){
 const panel=document.createElement('section')
 panel.className='driver-screen'
 panel.ariaLabel='Choose your driver'
 panel.innerHTML=`
 <button class="driver-back" type="button"><span aria-hidden="true">‹</span> Back</button>
 <div class="driver-bio" aria-live="polite" aria-atomic="true">
  <div class="driver-count">Select driver <span></span></div>
  <h2></h2>
  <strong></strong>
  <p></p>
 </div>
 <div class="driver-deck">
  <div class="driver-line" role="group" aria-label="Drivers">${DRIVERS.map((d,k)=>`
   <button type="button" aria-label="${d.name}" style="--swatch:${d.accent}">
    <img width="224" height="224" alt="" draggable="false" src="${import.meta.env.BASE_URL}drivers/${d.id}.webp">
    <span>0${k+1}</span>
   </button>`).join('')}
  </div>
  <button type="button" class="driver-confirm">Select <span aria-hidden="true">→</span></button>
 </div>`
 host.append(panel)
 const buttons=[...panel.querySelectorAll<HTMLButtonElement>('.driver-line button')]
 const ok=panel.querySelector<HTMLButtonElement>('.driver-confirm')!
 const back=panel.querySelector<HTMLButtonElement>('.driver-back')!
 let active=-1
 function choose(k:number){
  if(k===active)return
  active=k
  const d=DRIVERS[k]
  panel.style.setProperty('--accent',d.accent)
  panel.querySelector('.driver-count span')!.textContent='0'+(k+1)+' / 08'
  panel.querySelector('h2')!.textContent=d.name
  panel.querySelector('strong')!.textContent=d.signature
  panel.querySelector('p')!.textContent=d.bio
  buttons.forEach((b,j)=>{
   b.setAttribute('aria-pressed',String(j===k))
   b.tabIndex=j===k?0:-1
  })
  preview(k)
 }
 buttons.forEach((b,k)=>b.onclick=()=>choose(k))
 ok.onclick=()=>confirm(active)
 back.onclick=cancel
 choose(DRIVERS[initial]?initial:0)
 buttons[active].focus({preventScroll:true})
 function nav(action:Nav){
  if(action==='back'||action==='menu')return cancel()
  if(action==='ok')return document.activeElement===back?cancel():confirm(active)
  const step=action==='left'?-1:action==='right'?1:action==='up'?-4:action==='down'?4:0
  if(step){
   choose((active+step+buttons.length)%buttons.length)
   buttons[active].focus({preventScroll:true})
  }
 }
 return {nav,dispose(){panel.remove()}}
}
