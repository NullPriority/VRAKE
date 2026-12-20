import {Adapter,type Nav} from '../input'
import {GameMenu} from '../ui/menu'
import {DrivingHud} from '../ui/hud'
import {Chase} from '../camera'
import {Workbench} from '../dev/graphics'
import type {Setup} from '../presentation'
import {setScene} from './scene'

export const setup:Setup=async({scene,camera,canvas,app,callbacks})=>{
 const fault=document.createElement('div')
 fault.className='vr-fault';fault.hidden=true;app.append(fault)
 const gfx=await setScene(scene,camera,canvas,text=>{fault.textContent=text;fault.hidden=false})
 const chase=new Chase(camera)
 const input=new Adapter(()=>menu.state==='driving'&&!panel.open,navigate)
 const menu=new GameMenu(app,callbacks,input,()=>toggle(true))
 const hud=new DrivingHud(app)
 const panel=new Workbench(app,gfx.hardware.backend,()=>toggle(false))
 let best:number|null=null
 function toggle(open:boolean){
  input.clear()
  menu.root.inert=open
  menu.root.hidden=open||menu.state==='driving'
  hud.visible(!open&&menu.state==='driving')
  panel.toggle(open)
  callbacks.graphics(open)
 }
 function navigate(n:Nav){
  if(n==='graphics'){toggle(!panel.open);return}
  if(panel.open){
   if(n==='back'||n==='menu')toggle(false)
   else if(n!=='restart'&&n!=='horn')panel.navigate(n)
   return
  }
  if(n==='back'||n==='menu'){
   if(menu.help)menu.screen(menu.state,menu.mode,best)
   else if(menu.state==='driving')callbacks.pause()
   else if(menu.state==='pause')callbacks.resume()
   else if(menu.state==='result')callbacks.home()
  }else if(n==='restart'){
   if(menu.state!=='home'&&!menu.help)callbacks.start(menu.mode)
  }else if(n==='horn')callbacks.horn()
  else if(menu.state!=='driving')menu.move(n)
 }
 input.connect()
 return {
  track(track){chase.track(track);hud.track(track);gfx.track(track)},
  screen(state,mode,bestTicks){
   input.clear();best=bestTicks
   menu.screen(state,mode,bestTicks)
   if(state==='driving')chase.reset()
   hud.visible(!panel.open&&state==='driving')
   if(panel.open)menu.root.hidden=true
  },
  poll:(dt,f)=>input.poll(dt,f),
  draw(dt,f){
   panel.frame(dt,gfx.apply,gfx.status(),input.pad?input.family:'Keyboard')
   if(f){
    chase.show(f.car,panel.open?0:dt,panel.settings,menu.state==='home')
    if(menu.state==='driving'&&!panel.open)hud.update(f,input.pad?input.family:'Keyboard',best)
   }
   menu.update(f)
   gfx.draw(f,menu.state==='home')
  },
  info:()=>({...gfx.info(),preset:panel.name,modified:panel.modified,input:input.pad?input.family:'Keyboard',controller:input.status})
 }
}
