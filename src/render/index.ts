import {Adapter,type Nav} from '../input'
import * as T from 'three/webgpu'
import {Haptics} from '../input/haptics'
import {followStreet,skyCamera} from '../urban/navigation'
import {Launch} from '../ui/launch'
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
 const overlay=()=>callbacks.overlay?.()
 const haptics=new Haptics()
 try{haptics.enabled=localStorage.getItem('vrake.haptics')!=='0'}catch{}
 const pad=()=>input.pad&&input.ready?input.raw:null
 const launch=new Launch(app,word=>{if(!replaying)haptics.countdown(pad(),word);callbacks.countdown?.(word)})
 const neutralLens={service:0,rush:0,boost:0,drift:0,yaw:0,projection:new T.Vector2(.5,.55)}
 let replaying=false
 window.addEventListener('blur',()=>haptics.reset())
 window.addEventListener('gamepaddisconnected',()=>haptics.reset())
 const input=new Adapter(()=>!overlay()&&menu.state==='driving'&&!panel.open,navigate,dir=>hud.zoomStep?.(dir),()=>{
  if(phone?.blocked||overlay())return
  const locked=chase.orbit.toggle()
  toast.textContent=locked?'Camera locked · R3 / C to reset':'Chase camera'
  linger=1.7
 })
 const toast=document.createElement('div')
 toast.className='vr-pad-toast';toast.hidden=true;toast.setAttribute('role','status');app.append(toast)
 let lastStatus=input.feedback,linger=0
 const menu=new GameMenu(app,callbacks,input,()=>toggle(true))
 menu.haptics=haptics
 const hud=new DrivingHud(app)
 const panel=new Workbench(app,gfx.hardware.backend,()=>toggle(false))
 const phone=mobile?new PhoneControls(app,callbacks.pause,callbacks.home,d=>hud.zoomStep(d)):undefined
 if(phone)menu.phoneSetup=()=>{input.clear();phone.open()}
 const releaseCamera=bindOrbit(canvas,chase.orbit,()=>menu.state==='driving'&&!panel.open&&!phone?.blocked)
 let best:number|null=null
 function toggle(open:boolean){
  releaseCamera();haptics.reset();launch.hide()
  phone?.panel(open)
  input.clear()
  menu.root.inert=open
  menu.root.hidden=open||menu.state==='driving'
  hud.visible(!open&&menu.state==='driving')
  panel.toggle(open)
  callbacks.graphics(open)
 }
 function navigate(n:Nav){
  if(overlay()){callbacks.route?.(n);return}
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
  get blocked(){return !!phone?.blocked||!!overlay()||launch.blocked},
  pulse(s){if(!replaying&&!phone?.blocked&&!overlay())haptics.update(pad(),s)},
  launch(active,daily,driver){haptics.reset();launch.reset(active,daily,driver)},
  screen(state,mode,bestTicks,replay=false){
   releaseCamera()
   replaying=replay;launch.hide();haptics.reset()
   input.clear();best=bestTicks
   menu.screen(state,mode,bestTicks)
   phone?.screen(state,replay)
   hud.visible(!panel.open&&state==='driving')
   if(panel.open)menu.root.hidden=true
  },
  poll(dt,f){
   if(overlay())return input.poll(dt,null)
   const actions=input.poll(dt,f)
   return phone?phone.poll(dt,f,actions,input.pad):actions
  },
  draw(dt,f,motor){
   const layer=overlay()
   menu.root.hidden=!!layer||panel.open||menu.state==='driving'
   if(layer==='garage'){
    callbacks.studio?.(dt)
    gfx.draw(f,false,neutralLens,dt)
    return
   }
   if(layer==='spectator'){
    callbacks.spectate?.(dt)
    gfx.draw(null,false,neutralLens,dt)
    return
   }
   panel.frame(dt,gfx.apply,gfx.status(),input.pad?input.family:'Keyboard')
   if(f){
    const frozen=panel.open||menu.state==='pause'||menu.state==='result'||phone?.blocked
    chase.stream(f.hud.stage??0,f.hud.stageX)
    chase.show(f.car,frozen?0:dt,panel.settings,menu.state==='home',f.hud.tick,f.hud.service,input.look)
    if(replaying&&menu.state==='driving'&&!panel.open)skyCamera(camera,f)
    if(menu.state==='driving'&&!panel.open){
     launch.show(dt,f,!!phone?.blocked)
     const boarding=f.hud.service?.phase==='boarding'
     hud.visible(!launch.close&&!(boarding&&f.hud.service!.elapsed<f.hud.service!.duration*.82),boarding)
     if(launch.close&&!phone?.blocked)launch.pose(camera,f,false)
     hud.update(followStreet(f),phone?.driving?phone.name:input.pad?input.family:'Keyboard',best,motor,input)
     phone?.draw(f)
    }
   }
   if(layer==='drivers'&&f){
    launch.pose(camera,f,true)
    gfx.draw(f,false,neutralLens,dt)
    return
   }
   menu.update(f)
   if(lastStatus!==input.feedback){
    lastStatus=input.feedback;toast.textContent=lastStatus;linger=2.25
   }
   linger-=dt;toast.hidden=panel.open||menu.state!=='driving'||linger<=0
   gfx.draw(f,menu.state==='home',chase.lens,panel.open||menu.state==='pause'||menu.state==='result'?0:dt)
  },
  info:()=>({...gfx.info(),camera:chase.info(),preset:panel.name,modified:panel.modified,input:phone?.driving?phone.name:input.pad?input.family:'Keyboard',phone:phone?.info(),controller:input.feedback,haptics:haptics.info(),launch:launch.info(),pad:input.diagnostics()})
 }
}
