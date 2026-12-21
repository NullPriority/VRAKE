import {promptName} from './keypad'
import type {Nav} from '../input'
import {HZ} from '../contracts'
import {DRIVERS,driverSlot} from '../drivers/roster'
import type {RunLine} from './types'
import type {Ladder} from './runline'
import {scores} from './records'
import {friends,submit} from './friends'
import {unique} from './runline'
import './board.css'

const clock=(ticks:number)=>Math.floor(ticks/(60*HZ))+':'+(ticks/HZ%60).toFixed(2).padStart(5,'0')
const labels={city:'Harbor Heights',dirt:'Copper Gulch',snow:'Frostline'}
export type BoardOptions={app:HTMLElement;initial:Ladder;close:()=>void;race:(line:RunLine)=>void;watch:(lines:RunLine[])=>void}
export function scoreBoard(opt:BoardOptions){
 const root=document.createElement('section')
 root.className='board'
 root.ariaLabel='Leaderboard'
 root.innerHTML=`<main><header><div><span>Tidebreak City / Time & scoring</span><h2>Leaderboard</h2></div><button data-act="back">Back</button></header>
 <nav><button data-act="fare">Fare Frenzy</button><button data-act="descent">Daily Descent</button><button data-act="map"></button><button data-act="source"></button></nav>
 <div class="board-meta"><p class="board-info"></p><button data-act="share" hidden>Share my best</button></div><div class="board-notice" role="status"></div><section class="board-list" aria-live="polite"></section>
 <footer><button data-act="race">Race leader</button><button data-act="all">Air cam · Watch field</button></footer>
 <p class="board-help">Choose a run to chase its ghost. Air Cam plays up to six saved runs together. Use ↑ ↓ to follow one, ← → to seek.</p></main>`
 opt.app.append(root)
 const btn=(key:string)=>root.querySelector<HTMLButtonElement>('[data-act="'+key+'"]')!
 const info=root.querySelector<HTMLElement>('.board-info')!
 const list=root.querySelector<HTMLElement>('.board-list')!
 const initial=opt.initial
 const b={...initial}
 const status=root.querySelector<HTMLElement>('.board-notice')!
 const controller=new AbortController()
 let map=initial.theme,source=0,live=true,token=0,sharing=false
 let own:RunLine|undefined,entry:ReturnType<typeof promptName>|undefined
 btn('share').onclick=()=>{
  if(!own||sharing||entry)return
  const line=own
  entry=promptName(root,line,name=>{
   entry=undefined
   if(name)void send(line,name)
   else btn('share').focus()
  })
 }
 async function send(line:RunLine,name:string){
  sharing=true
  btn('source').focus()
  btn('share').disabled=true
  const n=token
  try{
   const outcome=await submit(line,name,controller.signal,message=>{if(n===token)status.textContent=message})
   if(n===token&&live){
    source=2;await refresh()
    status.textContent=outcome
   }
  }catch(error){if(n===token&&live)status.textContent=(error as Error).message}
  finally{sharing=false;btn('share').disabled=false;btn('share').textContent='Share my best'}
 }
 let lines:RunLine[]=[]
 const run=(line?:RunLine)=>{if(line)opt.race(line)}
 btn('race').onclick=()=>run(lines[0])
 btn('all').onclick=()=>{if(lines.length)opt.watch(lines.slice(0,6))}
 btn('back').onclick=opt.close
 function build(){
  const prev=list.contains(document.activeElement)?[...list.children].indexOf(document.activeElement!):-1
  list.replaceChildren()
  const fare=b.mode==='fare'
  for(const [i,line] of lines.entries()){
   const el=document.createElement('button')
   el.className='board-line'
   el.innerHTML='<b></b><img alt=""><div><strong></strong><small></small></div><span></span><em></em>'
   el.querySelector('b')!.textContent=String(i+1).padStart(2,'0')
   el.querySelector('img')!.src=import.meta.env.BASE_URL+'drivers/'+DRIVERS[driverSlot(line.driver)].id+'.webp'
   el.querySelector('strong')!.textContent=line.name+(line.source==='verified'?' #'+line.id.slice(0,4).toUpperCase():'')
   el.querySelector('small')!.textContent=(line.source==='demo'?'Demo drive':line.source==='verified'?'Verified':'On this device')+(fare?'  /  '+line.deliveries+' fares':'')
   el.querySelector('span')!.textContent=fare?clock(line.ticks):line.score.toLocaleString()+' pts'
   el.querySelector('em')!.textContent=fare?line.score.toLocaleString()+' pts':clock(line.ticks)
   el.onclick=()=>run(line)
   list.append(el)
  }
  if(!lines.length){
   const text=document.createElement('p')
   text.textContent=fare?'Complete a timed delivery, then pause and cash out to save your ghost.':'Finish Daily Descent to save your ghost.'
   if(source===2)text.textContent=b.seed===42?'No shared times here yet. Share your best saved run.':'Shared runs use the starting traffic seed, 42.'
   list.append(text)
   if(source||b.tune||b.seed!==42||b.drive!=='awd'){
    const stock=document.createElement('button')
    stock.textContent='View demo drives · AWD 42'
    stock.onclick=()=>{b.tune=undefined;b.seed=42;b.drive='awd';source=0;void refresh()}
    list.append(stock)
   }
  }
  btn('all').disabled=btn('race').disabled=!lines.length
  if(prev>=0&&!entry)(list.querySelectorAll('button')[Math.min(prev,lines.length-1)]??btn('source')).focus()
 }
 async function refresh(){
  const n=++token
  lines=[]
  if(list.contains(document.activeElement))btn('source').focus()
  btn('all').disabled=btn('race').disabled=true
  b.plateau=b.mode==='fare'&&(initial.mode==='descent'||initial.plateau)||undefined
  b.theme=b.mode==='descent'?'city':map
  btn('map').textContent=labels[map]+'  ›'
  btn('map').hidden=b.mode==='descent'
  for(const mode of ['descent','fare'])btn(mode).setAttribute('aria-pressed',String(mode===b.mode))
  btn('source').textContent=['All drives ›','My runs ›','Shared ›'][source]
  status.textContent=''
  own=undefined;btn('share').hidden=true;btn('share').textContent='Share my best'
  info.textContent=b.drive.toUpperCase()+'  /  Seed '+b.seed+'  /  '+(b.mode==='fare'?'Highest score':'Fastest finish')+'  ·  Unranked'
  if(b.mode==='fare')info.textContent+=b.plateau?' · Plateau':' · Classic'
  if(b.tune)info.textContent+=' · Tuned / device only'
  list.textContent='Reading saved runs…'
  const grid={...b}
  const remote=source===1?null:friends(grid).catch(()=>null)
  const entries=await scores(grid,source===0)
  if(!live||n!==token)return
  own=entries.find(l=>l.source==='local')
  btn('share').hidden=!own||!!grid.tune||grid.seed!==42||own.ticks>600*HZ
  lines=source===2?[]:entries
  if(source!==2)build()
  if(!remote)return
  const peers=await remote
  if(!live||n!==token)return
  if(!peers)status.textContent='Shared board offline · device runs remain available'
  if(peers?.length||source===2){
   const verified=peers??[]
   // Collapse a local copy of an already verified drive in the mixed view.
   const other=lines.filter(l=>!verified.some(v=>v.score===l.score&&v.ticks===l.ticks&&v.driver===l.driver&&v.poses.length===l.poses.length))
   lines=unique([...verified,...other],grid)
   build()
  }
 }
 btn('map').onclick=()=>{map=map==='city'?'dirt':map==='dirt'?'snow':'city';void refresh()}
 btn('source').onclick=()=>{source=(source+1)%(b.tune||b.seed!==42?2:3);void refresh()}
 for(const mode of ['fare','descent'] as const)btn(mode).onclick=()=>{b.mode=mode;void refresh()}
 void refresh()
 btn(b.mode).focus()
 return {dispose(){entry?.close();live=false;controller.abort();root.remove()},nav(n:Nav){
  if(entry)return entry.nav(n)
  if(n==='back'||n==='menu')return opt.close()
  const controls=[...root.querySelectorAll<HTMLButtonElement>('button:enabled:not([hidden])')]
  const current=document.activeElement as HTMLButtonElement
  if(!controls.includes(current))return btn(b.mode).focus()
  if(n==='ok')return current.click()
  const d=n==='left'||n==='up'?-1:n==='right'||n==='down'?1:0
  if(!d)return
  const rows:HTMLButtonElement[][]=[]
  for(const button of controls){
   if(rows.at(-1)?.[0].offsetTop!==button.offsetTop)rows.push([])
   rows.at(-1)!.push(button)
  }
  const r=rows.findIndex(row=>row.includes(current)),row=rows[r]
  const next=n==='left'||n==='right'
   ?row[(row.indexOf(current)+d+row.length)%row.length]
   :rows[(r+d+rows.length)%rows.length].at(d>0?-1:0)!
  next.focus({preventScroll:true})
  next.scrollIntoView({block:'nearest',inline:'nearest'})
 }}
}
