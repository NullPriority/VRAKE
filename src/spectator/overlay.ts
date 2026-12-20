import * as T from 'three/webgpu'
import {HZ} from '../contracts'
import {clamp,ink,Playback,rates,time,type Pose} from './playback'
import './watch.css'

function node<K extends keyof HTMLElementTagNameMap>(host:HTMLElement,k:K,cls:string,text=''){
 const element=document.createElement(k)
 element.className=cls
 element.textContent=text
 host.append(element)
 return element
}
const format=new Intl.NumberFormat('en-US')
const put=(el:HTMLElement,label:string)=>{if(el.textContent!==label)el.textContent=label}

export function overlay(app:HTMLElement,player:Playback,exit:()=>void,seek:(tick:number)=>void){
 const root=node(app,'section','vr-air')
 root.setAttribute('aria-label','Run comparison')
 function button(host:HTMLElement,cls:string,label:string,action:()=>void){
  const b=node(host,'button',cls,label)
  b.type='button'
  b.onclick=()=>{b.blur();action()}
  return b
 }
 const mode=player.lines[0].mode
 const header=node(root,'header','air-head')
 node(header,'i','air-fin')
 node(header,'b','','AIR CAM')
 node(header,'small','',mode==='fare'?player.lines[0].theme+' · FARE':'DAILY DESCENT')
 const leave=button(root,'air-leave','Exit ×',exit)
 leave.setAttribute('aria-label','Exit spectator')
 const list=node(root,'div','air-list')
 const group=button(list,'air-group','Follow group',()=>player.focus=-1)
 node(group,'span','','◉')
 const rows=player.lines.map((l,i)=>{
  const select=()=>player.focus=i
  const b=button(list,'air-row','',select)
  b.style.setProperty('--driver',ink[i])
  node(b,'strong','',String(i+1).padStart(2,'0'))
  const text=node(b,'span','air-name',l.name)
  text.title=l.name
  const score=node(b,'b','')
  const detail=node(b,'small','')
  const progress=node(b,'i','')
  const tag=button(root,'air-tag',String(i+1),select)
  tag.style.setProperty('--driver',ink[i])
  tag.setAttribute('aria-label','Follow '+l.name)
  node(tag,'i','')
  return {b,score,detail,progress,tag}
 })
 const transport=node(root,'footer','air-controls')
 const play=button(transport,'air-play','Ⅱ',()=>player.play())
 const skip=(n:number)=>{
  const buttonEl=button(transport,'air-skip',n<0?'−5':'+5',()=>seek(player.tick+n*HZ))
  buttonEl.setAttribute('aria-label',n<0?'Back five seconds':'Forward five seconds')
 }
 skip(-5)
 const clock=node(transport,'output','air-clock')
 const rail=node(transport,'input','air-timeline')
 rail.type='range';rail.min='0';rail.max=String(player.duration);rail.step='1'
 rail.setAttribute('aria-label','Replay position')
 rail.oninput=()=>seek(Number(rail.value))
 rail.onchange=()=>rail.blur()
 node(transport,'time','air-total',time(player.duration))
 skip(5)
 const speed=button(transport,'air-speed','1×',()=>player.rate=(player.rate+1)%rates.length)
 speed.setAttribute('aria-label','Change replay speed')
 node(root,'div','air-help','↑ ↓  Camera     ← →  Seek     Enter / A  Pause     Menu  Speed')
 const project=new T.Vector3()
 function update(camera:T.PerspectiveCamera,poses:Pose[]){
  const w=root.clientWidth,h=root.clientHeight
  const edge=list.getBoundingClientRect().right+17
  const bottom=h-transport.offsetHeight-28
  const left=edge,right=w-22,top=55
  const used:{x:number,y:number}[]=[]
  const size=h<=500?24:31
  const paused=player.paused
  put(play,paused?'▶':'Ⅱ')
  play.setAttribute('aria-label',paused?'Play':'Pause')
  put(clock,time(player.tick))
  put(speed,rates[player.rate]+'×')
  rail.value=String(Math.round(player.tick))
  rail.style.setProperty('--elapsed',100*player.tick/player.duration+'%')
  group.setAttribute('aria-pressed',String(player.focus<0))
  for(const [i,l] of player.lines.entries()){
   const {b,score,detail,progress,tag}=rows[i],pose=poses[i]
   const elapsed=Math.min(l.ticks,player.tick)
   b.setAttribute('aria-pressed',String(player.focus===i))
   b.classList.toggle('complete',pose.done)
   put(score,mode==='fare'?format.format(pose.score):time(elapsed)+'.'+Math.floor(elapsed%HZ/HZ*10))
   const status=pose.done?'Finished':mode==='fare'?'District '+(pose.stage+1):Math.floor(100*elapsed/l.ticks)+'%'
   put(detail,status+' · '+l.drive.toUpperCase()+' · '+time(l.ticks))
   progress.style.transform='scaleX('+elapsed/l.ticks+')'
   tag.hidden=pose.done&&player.focus!==i&&player.tick<player.duration
   if(tag.hidden)continue
   project.copy(pose.p);project.y+=2
   project.project(camera)
   const back=project.z>1
   const dx=project.x*(back?-1:1)*w/2,dy=-project.y*(back?-1:1)*h/2
   let x=w/2+dx,y=h/2+dy-(h<=500?26:42)
   const away=back||x<left||x>right||y<top||y>bottom
   x=clamp(x,left,right)
   y=clamp(y,top,bottom)
   const near=(x:number,y:number)=>used.some(p=>Math.abs(x-p.x)<size&&Math.abs(y-p.y)<size)
   if(near(x,y)){
    for(let j=1;j<=12;j++){
     const cx=clamp(x+Math.ceil(j/2)*(j%2?size:-size),left,right)
     if(!near(cx,y)){x=cx;break}
    }
   }
   used.push({x,y})
   tag.classList.toggle('edge',away)
   tag.classList.toggle('focused',player.focus===i)
   tag.style.setProperty('--angle',Math.atan2(dy,dx)+'rad')
   tag.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-50%)'
  }
 }
 function space(e:KeyboardEvent){
  if(e.code!=='Space')return
  e.preventDefault();e.stopPropagation()
  if(!e.repeat)player.play()
 }
 window.addEventListener('keydown',space,true)
 return {update,dispose(){window.removeEventListener('keydown',space,true);root.remove()}}
}
