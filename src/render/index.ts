import {Adapter,type Nav} from '../input'
import {GameMenu} from '../ui/menu'
import {DrivingHud} from '../ui/hud'
import {Chase} from '../camera'
import {bindOrbit} from '../camera/orbit'
import {Workbench} from '../dev/graphics'
import type {Setup} from '../presentation'
import {setScene} from './scene'
import {PhoneControls,phoneLayout} from '../mobile'

export const setup:Setup=async({scene,camera,canvas,app,callbacks})=>{
 const fault=document.createElement('div')
 fault.className='vr-fault';fault.hidden=true;app.append(fault)
 const mobile=phoneLayout()
 const gfx=await setScene(scene,camera,canvas,text=>{fault.textContent=text;fault.hidden=false},mobile)
 const chase=new Chase(camera)
 const input=new Adapter(()=>menu.state==='driving'&&!panel.open,navigate,dir=>hud.zoomStep?.(dir))
 const toast=document.createElement('div')
 toast.className='vr-pad-toast';toast.hidden=true;toast.setAttribute('role','status');app.append(toast)
 let lastStatus=input.feedback,linger=0
 const menu=new GameMenu(app,callbacks,input,()=>toggle(true))
 const hud=new DrivingHud(app)
 const panel=new Workbench(app,gfx.hardware.backend,()=>toggle(false))
 const phone=mobile?new PhoneControls(app,callbacks.pause,callbacks.home,d=>hud.zoomStep(d)):undefined
 if(phone)menu.phoneSetup=()=>{input.clear();phone.open()}
 const releaseCamera=bindOrbit(canvas,chase.orbit,()=>menu.state==='driving'&&!panel.open&&!phone?.blocked)
 let best:number|null=null
 function toggle(open:boolean){
  releaseCamera()
  phone?.panel(open)
  input.clear()
  menu.root.inert=open
  menu.root.hidden=open||menu.state==='driving'
  hud.visible(!open&&menu.state==='driving')
  panel.toggle(open)
  callbacks.graphics(open)
 }
 function navigate(n:Nav){
  if(phone?.blocked)return
  if(input.mapper||input.testing){
   if(n==='back'||n==='menu')input.stopTest()
   else if(n==='ok'&&input.mapper?.optional)input.finishMapping()
   return
  }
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
  get blocked(){return !!phone?.blocked},
  screen(state,mode,bestTicks,replay=false){
   releaseCamera()
   input.clear();best=bestTicks
   menu.screen(state,mode,bestTicks)
   phone?.screen(state,replay)
   hud.visible(!panel.open&&state==='driving')
   if(panel.open)menu.root.hidden=true
  },
  poll(dt,f){
   const actions=input.poll(dt,f)
   return phone?phone.poll(dt,f,actions,input.pad):actions
  },
  draw(dt,f,motor){
   panel.frame(dt,gfx.apply,gfx.status(),input.pad?input.family:'Keyboard')
   if(f){
    const frozen=panel.open||menu.state==='pause'||menu.state==='result'||phone?.blocked
    chase.stream(f.hud.stage??0,f.hud.stageX)
    chase.show(f.car,frozen?0:dt,panel.settings,menu.state==='home',f.hud.tick,f.hud.service,input.look)
    if(menu.state==='driving'&&!panel.open){
     hud.update(f,phone?.driving?phone.name:input.pad?input.family:'Keyboard',best,motor,input)
     phone?.draw(f)
    }
   }
   menu.update(f)
   if(lastStatus!==input.feedback){
    lastStatus=input.feedback;toast.textContent=lastStatus;linger=2.25
   }
   linger-=dt;toast.hidden=panel.open||menu.state!=='driving'||linger<=0
   gfx.draw(f,menu.state==='home',chase.lens,panel.open||menu.state==='pause'||menu.state==='result'?0:dt)
  },
  info:()=>({...gfx.info(),camera:chase.info(),preset:panel.name,modified:panel.modified,input:phone?.driving?phone.name:input.pad?input.family:'Keyboard',phone:phone?.info(),controller:input.feedback,pad:input.diagnostics()})
 }
}
