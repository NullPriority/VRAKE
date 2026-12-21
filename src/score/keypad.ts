import {callsign,maxName} from './name'
import type {Nav} from '../input'
import type {RunLine} from './types'

export function promptName(root:HTMLElement,run:RunLine,done:(name?:string)=>void){
 const dialog=document.createElement('dialog')
 dialog.className='board-entry'
 dialog.setAttribute('aria-labelledby','callsign-title')
 dialog.innerHTML=`<form>
 <header><div><span>Public leaderboard</span><h2 id="callsign-title">Driver name</h2></div><strong></strong></header>
 <input type="text" autocomplete="off" spellcheck="false" maxlength="${maxName}" placeholder="Enter a nickname" aria-label="Public driver name">
 <output aria-live="polite"></output>
 <div class="board-keys"></div>
 <div class="board-edits"><button type="button">Space</button><button type="button">⌫ Delete</button><button type="button">Clear</button></div>
 <p>Use a nickname. Your controls go to the replay server. Your name, score, time and ghost can appear in the public top 10. The first name submitted for this run stays with it.</p>
 <footer><button type="button">Cancel</button><button type="submit">Share run</button></footer>
 </form>`
 root.append(dialog)
 const input=dialog.querySelector('input')!,note=dialog.querySelector('output')!,keys=dialog.querySelector('.board-keys')!
 dialog.querySelector('strong')!.textContent=run.score.toLocaleString()+' PTS'
 try{input.value=callsign(localStorage.getItem('vrake.callsign'))}catch{}
 const guide=()=>{note.textContent='D-pad to move  ·  A / Cross to select  ·  B / Circle to cancel    '+input.value.length+'/'+maxName}
 guide()
 input.oninput=guide
 const append=(c:string)=>{
  if(input.value.length<maxName)input.value+=c
  guide()
 }
 for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.'){
  const el=document.createElement('button')
  el.type='button';el.textContent=c;el.onclick=()=>append(c)
  keys.append(el)
 }
 const edits=dialog.querySelectorAll<HTMLButtonElement>('.board-edits button')
 edits[0].onclick=()=>append(' ')
 edits[1].onclick=()=>{input.value=input.value.slice(0,-1);guide()}
 edits[2].onclick=()=>{input.value='';guide()}
 const close=()=>{dialog.close();dialog.remove()}
 const cancel=()=>{close();done()}
 dialog.oncancel=e=>{e.preventDefault();cancel()}
 dialog.querySelector('footer button')!.addEventListener('click',cancel)
 dialog.querySelector('form')!.onsubmit=e=>{
  e.preventDefault()
  let value:string
  try{value=callsign(input.value)}catch(err){note.textContent=(err as Error).message;return}
  try{localStorage.setItem('vrake.callsign',value)}catch{}
  close();done(value)
 }
 // Native typing stays native. Key events do not reach the driving adapter.
 dialog.onkeydown=e=>{
  e.stopPropagation()
  if(e.target===input){
   if(e.key==='ArrowDown'){e.preventDefault();nav('down')}
   return
  }
  if(e.key==='Backspace'){e.preventDefault();edits[1].click()}
  else if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[a-zA-Z0-9._-]$/.test(e.key)){e.preventDefault();append(e.key)}
  else if(e.key.startsWith('Arrow')){e.preventDefault();nav(e.key.slice(5).toLowerCase() as Nav)}
 }
 const buttons=Array.from(dialog.querySelectorAll('button'))
 function nav(n:Nav){
  if(n==='back'||n==='menu')return cancel()
  const i=buttons.indexOf(document.activeElement as HTMLButtonElement)
  if(n==='ok')return i<0?buttons[0].focus():buttons[i].click()
  const d=n==='left'||n==='up'?-1:n==='right'||n==='down'?1:0
  if(!d)return
  const rows:HTMLButtonElement[][]=[]
  for(const b of buttons){
   if(rows.at(-1)?.[0].offsetTop!==b.offsetTop)rows.push([])
   rows.at(-1)!.push(b)
  }
  if(i<0)return (n==='up'?buttons.at(-1)!:buttons[0]).focus()
  const r=rows.findIndex(row=>row.includes(buttons[i])),row=rows[r]
  const k=row.indexOf(buttons[i])
  if(n==='left'||n==='right')row[(k+d+row.length)%row.length].focus()
  else{
   const next=rows[(r+d+rows.length)%rows.length]
   next[Math.floor((k+.5)/row.length*next.length)].focus()
  }
 }
 dialog.showModal()
 input.focus();input.select()
 return {nav,close}
}
