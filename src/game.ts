import * as T from 'three/webgpu'
import {HZ,neutral,type Actions,type Mode,type ReplyFrame,type RequestFrame,type Snapshot,type Track,type SetupOptions} from './contracts'
import {setupFlow} from './flow'
import type {Callbacks,Presentation,Screen,Setup} from './presentation'
import type {Environment} from './assets'
import {createSedan} from './art/vehicles'
import {createEnvironment} from './art/world'
import {createTrack,createEndlessTrack} from './world'
import {createDownhill} from './art/world/endless'
import {createYard} from './yard'
import {proving} from './proving'
import {contactPatch} from './lighting'
import {createGhost} from './ghost'
import {defaultSetup,personal,Tape,unpack,type Recording} from './tape'
import {Motor} from './audio'
import {Motion} from './interpolation'
import {createPassengers} from './passengers/animation'

export async function game(setup:Setup){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.08,1200)
 const canvas=document.querySelector<HTMLCanvasElement>('#game')!,app=document.querySelector<HTMLElement>('#app')!
 const boot=document.querySelector<HTMLElement>('#boot')!
 const sedan=createSedan(),shade=contactPatch()
 scene.add(sedan.root,shade)
 if(sedan.debris)scene.add(sedan.debris)
 const audio=new Motor()
 const motion=new Motion()
 let passengers:ReturnType<typeof createPassengers>|undefined
 const replayLabel=document.createElement('div')
 replayLabel.textContent='●   INPUT REPLAY'
 replayLabel.style.cssText='position:fixed;left:50%;top:1.4vh;transform:translateX(-50%) skewX(-9deg);color:#fff3d9;background:#0a293bf5;padding:6px 12px;font:800 clamp(9px,1vw,14px) system-ui;letter-spacing:.12em;border-left:3px solid #ff7136;pointer-events:none;z-index:4'
 app.append(replayLabel);replayLabel.hidden=true
 const notice=document.createElement('div')
 notice.style.cssText='position:fixed;bottom:19%;left:50%;transform:translateX(-50%);color:#fff5d4;background:#082532e6;padding:10px 16px;font:bold 14px system-ui;z-index:40;pointer-events:none;border-bottom:3px solid #ff752b'
 document.body.append(notice);notice.hidden=true
 let toastTimer=0
 function toast(msg:string){notice.textContent=msg;notice.hidden=false;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>notice.hidden=true,2300)}
 let frame:Snapshot|null=null, mode:Mode='descent',screen:Screen='home',panel=false
 let env:Environment|undefined,track:Track|undefined,ui:Presentation
 let worker:Worker|undefined,ready=false,busy=false,warmFrames=0,steady=0
 let lastTime=0,accumulator=0,edge=neutral(),sent:Actions[]=[],tape:Tape
 let ghost:ReturnType<typeof createGhost>|undefined,opacity=.24
 let playback:Actions[]|null=null,latest:Recording|null=null
 let lane=0
 const times:number[]=[],cost:number[]=[]
 const params=new URLSearchParams(location.search)
 const slowImpact=params.has('slow')
 const setupOptions:SetupOptions={...defaultSetup}
 try{
  const saved=JSON.parse(localStorage.getItem('vrake.setup')||'{}')
  const seed=Number(params.get('seed')??saved.seed)
  if(Number.isInteger(seed)&&seed>=0&&seed<=999999)setupOptions.seed=seed
  if((params.get('class')??saved.drivetrain)==='rwd')setupOptions.drivetrain='rwd'
  const theme=params.get('theme')??saved.theme
  if(theme==='snow'||theme==='dirt')setupOptions.theme=theme
  setupOptions.sandbox=params.has('sandbox')?params.get('sandbox')!=='0':saved.sandbox===true
 }catch{/* Browser storage may be unavailable. */}
 let currentSetup={...setupOptions}
 const show=(next:Screen)=>{
  edge=neutral();accumulator=0;screen=next
  if(frame)motion.reset(frame)
  if(next!=='driving')audio.stop()
  ui.screen(next,mode,personal('descent',false,currentSetup)?.ticks??null,!!playback)
 }
 function fail(message:string){
  ready=false;audio.stop();boot.hidden=false;boot.textContent='VRAKE · '+message+' · Reload to retry'
  boot.style.zIndex='120';console.error(message)
 }
 function post(message:RequestFrame){busy=true;worker?.postMessage(message)}
 function accept({data}:MessageEvent<ReplyFrame>){
  busy=false
  if(data.type==='error')return fail(data.message)
  const prev=frame
  frame=data.frame
  if(!ready){
   if(screen==='home'&&frame.hud.tick===0){post({type:'step',a:neutral(),count:60});return}
   if(screen!=='home')tape.append([],frame)
   show(screen)
   motion.reset(frame,true)
   // Resolve shadow and postprocessing pipelines on a stationary simulation.
   // Startup time does not belong to the driver's clock or input recording.
   warmFrames=30;steady=0
  }else{
   if(cost.length<24000)cost.push(...data.cost)
   if(mode!=='yard'||frame.hud.tick<=180*HZ)tape.append(sent,frame)
   let previous=prev
   let sample=0
   for(const solved of [...(data.history??[]),frame]){
    motion.push(solved)
    if(screen==='driving'&&!panel)audio.update(solved,previous,sent[sample]??neutral())
    previous=solved
    sample++
   }
   if(frame.hud.status!=='driving'){
    latest=tape.finish(frame,!playback)
    present(0)
    show('result')
   }
   if(playback&&frame.hud.tick>=playback.length&&frame.hud.status==='driving'){
    show('pause');playback=null;toast('End of input recording')
   }
  }
 }
 function open(next:Mode,home=false,sequence:Actions[]|null=null,offset=0,endless=false,options:SetupOptions=setupOptions){
  if(!endless)options={seed:options.seed,drivetrain:options.drivetrain,showcase:options.showcase}
  // An idle Worker can rebuild its world without recompiling WASM. Never reuse
  // one with a message outstanding because that reply belongs to the old run.
  if(busy||!ready){worker?.terminate();worker=undefined}
  const cinematic=(!!options.showcase||endless)&&!!sequence
  const switching=track?.mode!==next||!!track.endless!==endless||!!track.cinematic!==cinematic||currentSetup.seed!==options.seed||
   currentSetup.drivetrain!==options.drivetrain||!!currentSetup.showcase!==!!options.showcase||
   currentSetup.theme!==options.theme||!!currentSetup.sandbox!==!!options.sandbox
  currentSetup={...options}
  app.classList.toggle('vr-showcase',!!options.showcase&&!!sequence)
  ready=false;busy=false;warmFrames=0;audio.reset()
  panel=false;mode=next;screen=home?'home':'driving';lane=next==='yard'?offset:0
  playback=sequence;tape=new Tape(mode,lane,endless,currentSetup);frame=null;edge=neutral();sent=[]
  cost.length=0;times.length=0
  ghost?.dispose();ghost=undefined
  if(!home&&mode==='descent'&&!sequence){
   const best=personal('descent',false,currentSetup)
   if(best)ghost=createGhost(scene,best)
  }
  worker??=new Worker(new URL('./bridge.ts',import.meta.url),{type:'module',name:'vrake-physics'})
  worker.onmessage=accept;worker.onerror=e=>fail(e.message)
  post({type:'start',mode,lane,endless,options:currentSetup})
  if(switching||!track){
   env?.dispose()
   track=mode==='yard'?createYard(!!currentSetup.showcase):endless?createEndlessTrack(0,currentSetup):createTrack(mode)
   Object.assign(track,currentSetup)
   track.cinematic=cinematic
   if(mode!=='yard')setupFlow(track)
   env=mode==='yard'?proving(track):endless?createDownhill(track):createEnvironment(track)
   scene.add(env.root)
  }
  sedan.taxi(mode==='fare')
  if(mode==='fare')passengers??=createPassengers(scene,sedan)
  else if(passengers){passengers.dispose();passengers=undefined}
  ui.track(track)
  boot.hidden=!switching;boot.textContent='VRAKE　/　Loading '+(mode==='yard'?'the proving ground':mode==='fare'&&!endless?'Lowerworks':'Tidebreak City')+'…'
 }
 let demoRequest=0
 const specials=import.meta.glob<{default:Recording}>('./recordings/special-*.json')
 async function demo(name:string){
  const id=++demoRequest
  try{
   const special=specials['./recordings/special-'+name+'.json']
   const take=await (special?special():name==='wheel'?import('./recordings/wheel.json'):name==='practice'?import('./recordings/fare.json'):name==='fare'?import('./recordings/endless.json'):import('./recordings/descent.json'))
   if(id!==demoRequest)return
   const input=take.default as Recording
   open(input.mode,false,unpack(input),input.lane,!!input.endless,input.options??defaultSetup)
  }catch(e){ fail('Could not load input recording. '+String(e)) }
 }
 const callbacks:Callbacks={
  setup:setupOptions,
  configure(drivetrain,seed,theme='city',sandbox=false){
   setupOptions.theme=theme;setupOptions.sandbox=sandbox
   setupOptions.drivetrain=drivetrain;setupOptions.seed=Math.max(0,Math.min(999999,Math.floor(seed)))
   try{localStorage.setItem('vrake.setup',JSON.stringify(setupOptions))}catch{}
  },
  crash(play){audio.unlock();if(play||!specials['./recordings/special-crash.json'])open('yard',false,null,0,false,{...setupOptions,showcase:true});else void demo('crash')},
  voices(){return audio.riders.toggle()},
  watch(mode='descent'){audio.unlock();void demo(mode==='fare'&&setupOptions.theme&&setupOptions.theme!=='city'?setupOptions.theme:mode)},
  practice(){demoRequest++;audio.unlock();open('fare')},
  start(next){demoRequest++;audio.unlock();const ramp=next==='yard'&&screen!=='home'&&!!track?.showcase;open(next,false,null,next==='yard'&&!ramp?Number(params.get('lane')||0):0,next==='fare'&&(screen==='home'||!!track?.endless),{...setupOptions,showcase:ramp})},
  home(){open('descent',true)},
  pause(){if(screen==='driving')show('pause')},
  resume(){if(screen==='pause')show('driving')},
  graphics(v){panel=v;edge=neutral();accumulator=0;if(v)audio.stop();if(frame)motion.reset(frame)},
  mute(v){audio.mute(v)},horn(){audio.horn()}
 }
 const flat=new T.Vector3()
 function present(dt:number){
  if(!frame)return
  replayLabel.hidden=!playback||panel||screen!=='driving'
  const visible=screen==='driving'&&!panel&&!ui.blocked&&dt>0?motion.sample(dt,frame):frame
  const {car}=visible
  sedan.apply(car)
  passengers?.apply(visible)
  env?.apply(visible)
  shade.position.copy(car.p)
  shade.quaternion.copy(car.q)
  const supported=car.wheels.filter(w=>w.contact)
  shade.visible=!car.airborne&&!car.roof&&(supported.length>=2||frame.hud.tick===0)
  const lift=supported.length?supported.reduce((n,w)=>n+w.center.y-.375,0)/supported.length:-.036
  shade.position.add(flat.set(0,lift+.012,0).applyQuaternion(shade.quaternion))
  shade.rotateX(-Math.PI/2)
  ghost?.show(visible===frame?frame.hud.tick:motion.time,opacity)
  ui.draw(dt,visible,audio.info)
 }
 function animate(now:number){
  const elapsed=Math.max(0,(now-lastTime)/1000)
  lastTime=Math.max(lastTime,now)
  if(warmFrames&&frame){
   present(0)
   steady=elapsed>0&&elapsed<.034?steady+1:0
   if(--warmFrames===0||steady>=4){
    warmFrames=0;lastTime=performance.now();ready=true;boot.hidden=true
   }
  }else if(ready&&frame){
   // Slow only recorded input near the ramp obstruction. Each physics
   // tick still consumes exactly one recorded input at the fixed step.
   const slow=slowImpact&&playback&&frame.car.showcase&&frame.hud.tick>=1130&&frame.hud.tick<1470
   const caption=slow?'●   IMPACT   /   ⅓ SPEED':'●   INPUT REPLAY'
   if(replayLabel.textContent!==caption)replayLabel.textContent=caption
   const rate=slow?1/3:1,dt=Math.min(.1,elapsed)
   const a=ui.poll(dt,frame)
   if(!ready){requestAnimationFrame(animate);return}
   if(ui.blocked){edge=neutral();accumulator=0}
   if(screen==='driving'&&!panel&&!ui.blocked){
    if(times.length<24000)times.push(elapsed*1000)
    accumulator+=elapsed*HZ*rate
    edge.kick||=a.kick;edge.clamp||=a.clamp;edge.trim||=a.trim
    if(!busy&&accumulator>=1){
     const count=Math.min(16,Math.floor(accumulator),playback?playback.length-frame.hud.tick:Infinity)
     if(count>0){
      const first={...a,kick:edge.kick,clamp:edge.clamp,trim:edge.trim}
      const hold={...a,kick:false,clamp:false,trim:false}
      sent=playback?playback.slice(frame.hud.tick,frame.hud.tick+count):Array.from({length:count},(_,i)=>i?hold:first)
      edge=neutral();accumulator-=count
      post({type:'step',a:first,count,sequence:playback?sent:undefined})
     }
    }
   }
   present(dt*rate)
  }
  requestAnimationFrame(animate)
 }
 const readReplay=async(file:File)=>{
  try{
   if(file.size>1_600_000)throw Error('Replay too large')
   const saved=JSON.parse(await file.text()) as Recording
   const sequence=unpack(saved)
   audio.unlock()
   open(saved.mode,false,sequence,saved.lane,!!saved.endless,saved.options??defaultSetup)
  }catch{toast('Incompatible VRAKE replay')}
 }
 window.addEventListener('dragover',e=>{if(!panel)e.preventDefault()})
 window.addEventListener('drop',e=>{
  if(panel)return
  e.preventDefault();const file=e.dataTransfer?.files[0]
  if(file&&file.name.endsWith('.vrake'))void readReplay(file)
 })
 window.addEventListener('keydown',e=>{
  if(panel||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement)return
  if(e.code==='KeyG'&&mode==='descent'){
   opacity=opacity===.24?.10:opacity===.10?0:.24
   toast('Personal ghost · '+(opacity?Math.round(100*opacity)+'%':'off'))
  }
  if(e.code==='KeyL'&&screen!=='driving'){
   const file=document.createElement('input');file.type='file';file.accept='.vrake'
   file.onchange=()=>{if(file.files?.[0])void readReplay(file.files[0])};file.click()
  }
  if(e.code==='KeyP'&&screen!=='driving'){
   const recording=screen==='pause'&&frame?tape.finish(frame,false):latest??personal(mode,!!track?.endless,currentSetup)
   if(!recording){toast('Complete a run or pause after driving first');return}
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([JSON.stringify(recording)],{type:'application/json'}))
   link.download=recording.mode+'-'+recording.ticks+'.vrake';link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  }
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)callbacks.pause()})
 window.addEventListener('blur',()=>{edge=neutral();if(!panel&&!ui?.blocked&&screen==='driving')callbacks.pause()})
 ui=await setup({scene,camera,canvas,app,callbacks})
 const metrics=(values:number[])=>{
  const sorted=values.slice().sort((a,b)=>a-b)
  const q=(p:number)=>sorted[Math.floor((sorted.length-1)*p)]??null
  return {samples:values.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
 }
 // Read-only, structured-clone telemetry for repeatable smoke checks. No car write or pose injection.
 Object.assign(window,{vrake:{
  pace:()=>({displayTick:motion.time,solvedTick:frame?.hud.tick,samples:motion.samples,held:motion.freezes}),
  frame:()=>structuredClone(frame),stats:()=>({ready,screen,mode,panel,version:sedan.revision,ghost:!!ghost,playback:!!playback,bestTicks:personal('descent',false,currentSetup)?.ticks??null,render:ui.info(),audio:audio.info,motion:{samples:motion.samples,held:motion.freezes,tick:motion.time},tickMs:metrics(cost),frameMs:metrics(times)}),
 }})
 const target=params.get('mode')
 const watch=params.get('watch')
 if(watch==='wheel'||watch==='descent'||watch==='fare'||watch==='practice'||watch&&specials['./recordings/special-'+watch+'.json']){
  await demo(watch)
 }
 else if(target==='yard'||target==='descent'||target==='fare')open(target,false,null,Number(params.get('lane')||0),target==='fare'&&!params.has('practice'),{...setupOptions,showcase:target==='yard'&&params.has('ramp')})
 else open('descent',true)
 const unlock=()=>{if(screen==='driving')audio.unlock()}
 document.addEventListener('pointerdown',unlock)
 document.addEventListener('keydown',unlock)
 requestAnimationFrame(animate)
}
