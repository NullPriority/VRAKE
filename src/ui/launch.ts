import * as T from 'three/webgpu'
import {HZ,type Snapshot} from '../contracts'
import {DRIVERS} from '../drivers/roster'
import './launch.css'

const smooth=T.MathUtils.smoothstep
const words=['GO','1','2','3'] as const
export class Launch {
 private panel=document.createElement('section')
 private word=''
 private driver=0
 private descent=0
 private active=false
 private intro=false
 private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 private lastTick=-1
 constructor(host:HTMLElement,private pulse:(word:typeof words[number])=>void){
  this.panel.className='vr-count'
  this.panel.innerHTML='<div><i></i><strong></strong><small></small></div><aside><span>At the wheel</span><b></b></aside>'
  this.panel.hidden=true
  host.append(this.panel)
 }
 reset(launch:boolean,daily:boolean,driver:number){
  this.active=launch;this.driver=driver;this.descent=launch&&daily?3.1:0
  this.panel.hidden=true;this.word='';this.intro=false;this.lastTick=-1
 }
 get blocked(){return this.descent>0}
 get close(){return this.intro}
 hide(){this.panel.hidden=true}
 show(dt:number,s:Snapshot,muted:boolean){
  if(!this.active||muted){this.hide();return}
  this.descent=Math.max(0,this.descent-dt)
  const h=s.hud,seconds=h.tick/HZ
  const beckon=h.service?.phase==='boarding'&&h.service.elapsed<1.32*HZ
  const t=h.endless?4-seconds:this.descent-seconds
  const end=h.endless&&!h.sandbox&&!h.service&&(h.shiftTicks??Infinity)<=10*HZ
  const count=end?Math.ceil(h.shiftTicks!/HZ):Math.min(3,Math.max(0,Math.ceil(t)))
  const label=end?String(count):t>-.8&&t<=3.1?words[count]:''
  this.intro=!this.reduced&&(h.endless?!!beckon:this.descent>2.04)
  this.panel.hidden=!label&&!this.intro
  if(this.word!==label||this.lastTick<0){
   this.word=label
   this.panel.querySelector('strong')!.textContent=label
   this.panel.querySelector('small')!.textContent=end?'Shift ending':count?'Get ready':'Floor it'
   this.panel.querySelector('b')!.textContent=DRIVERS[this.driver].name
   this.panel.classList.toggle('go',label==='GO')
   this.panel.classList.toggle('closing',!!end)
   if(label&&(!end||count<=3))this.pulse(words[count])
   if(label&&!this.reduced)this.panel.querySelector('div')!.animate([{opacity:0,transform:'scale(1.52)'},{opacity:1,transform:'scale(.94)',offset:.35},{opacity:1,transform:'scale(1)'}],{duration:380,easing:'ease-out'})
  }
  this.lastTick=h.tick
  this.panel.querySelector('aside')!.hidden=!this.intro
  this.panel.querySelector('div')!.hidden=!label
  this.panel.style.setProperty('--count',String(end?count/10:count/3))
 }
 pose(camera:T.PerspectiveCamera,f:Snapshot,select:boolean){
  if(!select&&!this.intro)return
  const {p,q}=f.car
  const w=innerWidth,h=innerHeight,phone=w/h<.88
  const t=select?1:smooth(f.hud.endless?f.hud.tick/HZ:3.1-this.descent,0,1.22)
  camera.clearViewOffset()
  if(!select&&f.hud.service?.phase==='boarding'){
   const side=f.hud.service.side,t=smooth(f.hud.service.elapsed/HZ,0,1.3)
   camera.position.set(-.34+(side===1?.17:-.07),1.28,-1.53+t*.33).applyQuaternion(q).add(p)
   camera.lookAt(new T.Vector3(-.34+side*.085,1.15,-.11).applyQuaternion(q).add(p))
   camera.fov=phone?49:26;camera.updateProjectionMatrix()
   return
  }
  camera.position.set(-1.5-.86*(1-t),1.28+.07*(1-t),-.52-.8*(1-t)).applyQuaternion(q).add(p)
  camera.lookAt(new T.Vector3(-.34,1.19,-.04).applyQuaternion(q).add(p))
  camera.fov=phone?47:26+5*(1-t)
  if(select)camera.setViewOffset(w,h,phone?0:w*.15,phone?h*.2:h*.10,w,h)
  else camera.setViewOffset(w,h,w*-.10,h*.024,w,h)
  camera.updateProjectionMatrix()
 }
 info(){return {word:this.word,driver:this.driver,active:!this.panel.hidden,hold:this.blocked,close:this.close}}
}
