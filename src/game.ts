import {setupTrace,beginTrace,tracePhase,workerCost,reportTrace} from './dev/flame'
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
import {blueprints} from './garage/catalog'
import {createGarage} from './garage'
import {loadBuild,normalizeBuild,normalizeTune,isStockTune,type Build} from './garage/build'
import {preloadMara} from './drivers/mara'
import {stepHair} from './passengers/cast/hairMotion'
import {preloadHeads} from './passengers/cast/head'
import {drivers,riders} from './dialogue/roster'
import {DEFAULT_DRIVER,driverSlot} from './drivers/roster'
import {createDriver,DRIVERS} from './drivers'
import {createDriverSelector} from './drivers/selector'
import {sidewalks} from './plateau/streets'
import {stage} from './world/endless'
import {streetProps} from './chaos/layout'
import {Scatter} from './chaos/scatter'
import {Trail,bracket} from './score/runline'
import {friends} from './score/friends'
import {rank} from './score/runline'
import {remember,scores} from './score/records'
import {scoreBoard} from './score/board'
import type {RunLine} from './score/types'
import {Spectator} from './spectator'
import {createGhost} from './ghost'
import {defaultSetup,personal,Tape,unpack,type Recording} from './tape'
import {Motor} from './audio'
import {Motion} from './interpolation'
import {createPassengers} from './passengers/animation'

export async function game(setup:Setup){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.08,1200)
 const canvas=document.querySelector<HTMLCanvasElement>('#game')!,app=document.querySelector<HTMLElement>('#app')!
 const boot=document.querySelector<HTMLElement>('#boot')!
 const params=new URLSearchParams(location.search)
 await Promise.all([preloadMara(),preloadHeads([...riders.slice(0,4),...drivers.filter(d=>d!=='Mara')])])
 const requested=blueprints.find(b=>b.name.toLowerCase().replaceAll(' ','-')===params.get('look'))?.build
 let build=requested??loadBuild(),shown=build,sedan=createSedan(build)
 let garage:ReturnType<typeof createGarage>|undefined
 const shade=contactPatch()
 scene.add(sedan.root,shade)
 if(sedan.debris)scene.add(sedan.debris)
 let driver:ReturnType<typeof createDriver>|undefined,driverIndex=-1
 let actorTime=0,scatter:Scatter|undefined,district=-1
 let selector:ReturnType<typeof createDriverSelector>|undefined,board:ReturnType<typeof scoreBoard>|undefined
 let spectator:Spectator|undefined,hidden:T.Object3D[]=[]
 let trail=new Trail(),serial=0,banked=false,recorded=false,imported=false
 function seat(i:number){
  if(i===driverIndex)return
  driver?.dispose();driverIndex=DRIVERS[i]?i:0;driver=createDriver(driverIndex)
  sedan.root.add(driver.root);actorTime=0
  audio.riders.driver=drivers[driverIndex]
 }
 // A warm dashboard fill lifts faces behind the tinted driver's window.
 const fill=new T.PointLight(0xffe0ac,0,1.8,1.75)
 fill.position.set(-.34,1.307,-.32)
 sedan.root.add(fill)
 const curbs=new T.Group();scene.add(curbs)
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
 let lane=0,chosen:RunLine|undefined
 const times:number[]=[],cost:number[]=[]
 const slowImpact=params.has('slow')
 const setupOptions:SetupOptions={...defaultSetup,drivetrain:'rwd',tune:build.tune,plateau:true,driver:DEFAULT_DRIVER}
 function rebuild(next:Build){
  if(JSON.stringify(next)===JSON.stringify(shown))return
  passengers?.dispose();passengers=undefined
  fill.removeFromParent();driver?.root.removeFromParent()
  sedan.dispose()
  shown=normalizeBuild(next)
  sedan=createSedan(shown)
  sedan.root.add(fill);if(driver)sedan.root.add(driver.root)
  scene.add(sedan.root)
  if(sedan.debris)scene.add(sedan.debris)
  sedan.taxi(mode==='fare')
  if(mode==='fare')passengers=createPassengers(scene,sedan)
 }
 try{
  const saved=JSON.parse(localStorage.getItem('vrake.setup')||'{}')
  setupOptions.plateau=params.has('layout')?params.get('layout')!=='classic':saved.plateau!==false
  const seed=Number(params.get('seed')??saved.seed)
  if(Number.isInteger(seed)&&seed>=0&&seed<=999999)setupOptions.seed=seed
  // Older saves wrote the implicit AWD setting whenever a player
  // changed paint or seed. Only restore a class chosen on this roster.
  const drive=params.get('class')??(saved.driveRevision===1?saved.drivetrain:undefined)
  setupOptions.drivetrain=drive==='awd'?'awd':'rwd'
  const driver=Number(params.get('driver')??(saved.roster===2||saved.driver>0?saved.driver:DEFAULT_DRIVER))
  setupOptions.driver=Number.isInteger(driver)&&DRIVERS[driver]?driver:DEFAULT_DRIVER
  setupOptions.guidance=(params.get('guidance')??saved.guidance)==='full'?'full':'street'
  const theme=params.get('theme')??saved.theme
  if(theme==='snow'||theme==='dirt')setupOptions.theme=theme
  setupOptions.sandbox=params.has('sandbox')?params.get('sandbox')!=='0':saved.sandbox===true
 }catch{/* Browser storage may be unavailable. */}
 let currentSetup={...setupOptions}
 function saveSetup(){try{localStorage.setItem('vrake.setup',JSON.stringify({...setupOptions,roster:2,driveRevision:1}))}catch{}}
 function saveResult(){
  if(recorded||imported||playback||!frame||mode==='yard'||(mode==='fare'?(!frame.hud.endless||frame.hud.sandbox||!frame.hud.deliveries):frame.hud.status!=='finished'))return
  recorded=true
  const line=trail.finish(frame,currentSetup,crypto.randomUUID())
  void remember(line,latest).catch(()=>toast('Storage unavailable · saved for this session'))
 }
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
   if(screen!=='home'){tape.append([],frame);trail.append(frame)}
   show(screen)
   motion.reset(frame,true)
   // Resolve shadow and postprocessing pipelines on a stationary simulation.
   // Startup time does not belong to the driver's clock or input recording.
   warmFrames=30;steady=0
  }else{
   workerCost(data.cost)
   if(cost.length<24000)cost.push(...data.cost)
   if(mode!=='yard'||frame.hud.tick<=180*HZ)tape.append(sent,frame)
   let previous=prev
   let sample=0
   for(const solved of [...(data.history??[]),frame]){
    motion.push(solved)
    if(!playback&&mode!=='yard'&&!currentSetup.sandbox)trail.append(solved)
    if(screen==='driving'&&!panel){
     audio.update(solved,previous,sent[sample]??neutral())
     if(!playback)ui.pulse?.(solved)
    }
    previous=solved
    sample++
   }
   if(frame.hud.status!=='driving'){
    latest=tape.finish(frame,!imported);saveResult()
    present(0)
    show('result')
   }
   if(playback&&frame.hud.tick>=playback.length&&frame.hud.status==='driving'){
    if(track?.endless&&frame.hud.deliveries){
     show('result');toast('Recorded shift complete')
    }else{show('pause');playback=null;toast('End of input recording')}
   }
  }
 }
 function open(next:Mode,home=false,sequence:Actions[]|null=null,offset=0,endless=false,options:SetupOptions=setupOptions,opponent?:RunLine){
  const runId=++serial
  chosen=opponent
  if(garage){garage.dispose();garage=undefined}
  if(!endless)options={tune:options.tune,driver:options.driver,guidance:options.guidance,seed:options.seed,drivetrain:options.drivetrain,showcase:options.showcase}
  // An idle Worker can rebuild its world without recompiling WASM. Never reuse
  // one with a message outstanding because that reply belongs to the old run.
  if(selector){selector.dispose();selector=undefined}
  closeBoard();stopAir()
  if(busy||!ready){worker?.terminate();worker=undefined}
  const cinematic=(!!options.showcase||endless)&&!!sequence
  const switching=track?.mode!==next||!!track.endless!==endless||!!track.cinematic!==cinematic||currentSetup.seed!==options.seed||
   currentSetup.drivetrain!==options.drivetrain||!!currentSetup.showcase!==!!options.showcase||
   !!currentSetup.plateau!==!!options.plateau||currentSetup.theme!==options.theme||!!currentSetup.sandbox!==!!options.sandbox
  const turn=currentSetup.guidance!==options.guidance
  currentSetup={...options,tune:normalizeTune(options.tune)}
  rebuild({...build,tune:currentSetup.tune!})
  currentSetup.driver=driverSlot(currentSetup.driver??setupOptions.driver??DEFAULT_DRIVER)
  seat(currentSetup.driver)
  banked=recorded=false;imported=!!sequence;trail=new Trail()
  ui.launch?.(!home&&(endless||!sequence&&next==='descent'),next==='descent',currentSetup.driver)
  district=-1
  if(endless){scatter??=new Scatter(curbs);scatter.view(camera)}
  else if(scatter){scatter.dispose();scatter=undefined}
  app.classList.toggle('vr-showcase',!!options.showcase&&!!sequence)
  ready=false;busy=false;warmFrames=0;audio.reset()
  panel=false;mode=next;screen=home?'home':'driving';lane=next==='yard'?offset:0
  playback=sequence;tape=new Tape(mode,lane,endless,currentSetup);frame=null;edge=neutral();sent=[]
  cost.length=0;times.length=0
  ghost?.dispose();ghost=undefined
  if(!home&&!sequence&&!currentSetup.sandbox&&(mode==='descent'||endless)){
   const chase=(leader:RunLine|Recording|undefined|null)=>{
    if(serial!==runId||!leader)return
    ghost=createGhost(scene,leader)
    if('name' in leader)chosen=leader
   }
   if(opponent)chase(opponent)
   else{
    const grid=bracket(next==='fare'?'fare':'descent',currentSetup)
    void Promise.all([scores(grid,false),friends(grid).catch(()=>[])]).then(([local,shared])=>{
     if(frame&&frame.hud.tick>(endless?480:60))return
     chase([...local,...shared].sort(rank)[0]??(next==='descent'?personal('descent',false,currentSetup):null))
    })
   }
  }
  worker??=new Worker(new URL('./bridge.ts',import.meta.url),{type:'module',name:'vrake-physics'})
  worker.onmessage=accept;worker.onerror=e=>fail(e.message)
  post({type:'start',mode,lane,endless,options:currentSetup})
  if(switching||turn||!track){
   env?.dispose()
   track=mode==='yard'?createYard(!!currentSetup.showcase):endless?createEndlessTrack(0,currentSetup):createTrack(mode)
   Object.assign(track,currentSetup)
   track.cinematic=cinematic
   if(mode!=='yard')setupFlow(track)
   env=mode==='yard'?proving(track):endless?createDownhill(track):createEnvironment(track)
   scene.add(env.root)
  }
  track.tune=currentSetup.tune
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
   open(input.mode,false,unpack(input),input.lane,!!input.endless,{...(input.options??defaultSetup),driver:setupOptions.driver})
  }catch(e){ fail('Could not load input recording. '+String(e)) }
 }
 function closeBoard(){board?.dispose();board=undefined}
 function stopAir(){
  spectator?.dispose();spectator=undefined
  for(const o of hidden)o.visible=true
  hidden=[]
 }
 function openBoard(){
  closeBoard()
  const opts=screen==='home'?setupOptions:currentSetup
  board=scoreBoard({app,initial:bracket(screen==='home'||mode==='fare'?'fare':'descent',opts),
   close:closeBoard,
   race(line){
    closeBoard();audio.unlock()
    const profile={...setupOptions,plateau:line.plateau,tune:line.tune,seed:line.seed,theme:line.theme,drivetrain:line.drive,sandbox:false}
    open(line.mode,false,null,0,line.mode==='fare',profile,line)
   },
   watch(lines){
    closeBoard()
    hidden=scene.children.filter(o=>o.visible&&(o instanceof T.Group||o===shade||o.name.startsWith('Curb ·')||o.name.startsWith('Scatter ·')))
    for(const o of hidden)o.visible=false
    audio.stop()
    spectator=new Spectator({scene,camera,app,lines,exit(){stopAir();openBoard()}})
   }
  })
 }
 const callbacks:Callbacks={
  garage(){
   garage=createGarage({app,camera,initial:build,root:()=>sedan.root,preview:rebuild,close(b){
    garage?.dispose();garage=undefined
    build=normalizeBuild(b);setupOptions.tune=build.tune
    rebuild(build);open('descent',true)
   }})
  },
  studio(dt){garage?.update(dt)},
  overlay:()=>garage?'garage':selector?'drivers':board?'board':spectator?'spectator':undefined,
  route(n){if(garage)garage.nav(n);else if(spectator)spectator.navigate(n);else if(board)board.nav(n);else selector?.nav(n)},
  spectate(dt){spectator?.update(dt)},
  countdown(word){audio.countdown(word)},
  drivers(){
   const finish=(i:number)=>{
    selector?.dispose();selector=undefined;seat(i);setupOptions.driver=i;saveSetup();show('home')
   }
   selector=createDriverSelector(app,setupOptions.driver??DEFAULT_DRIVER,seat,finish,()=>finish(setupOptions.driver??DEFAULT_DRIVER))
  },
  board:openBoard,
  canBank:()=>!!frame?.hud.deliveries&&!!frame.hud.endless&&!frame.hud.sandbox&&!imported&&!playback&&!banked,
  bank(){
   if(!frame||!callbacks.canBank?.())return
   if(busy){window.setTimeout(()=>{if(screen==='pause')callbacks.bank?.()},30);return}
   latest=tape.finish(frame,false)
   saveResult();banked=true;show('result')
  },
  guidance(){setupOptions.guidance=setupOptions.guidance==='full'?'street':'full';saveSetup()},
  setup:setupOptions,
  configure(drivetrain,seed,theme='city',sandbox=false,plateau=true){
   setupOptions.plateau=plateau
   setupOptions.theme=theme;setupOptions.sandbox=sandbox
   setupOptions.drivetrain=drivetrain;setupOptions.seed=Math.max(0,Math.min(999999,Math.floor(seed)))
   saveSetup()
  },
  crash(play){audio.unlock();if(play||!specials['./recordings/special-crash.json'])open('yard',false,null,0,false,{...setupOptions,showcase:true});else void demo('crash')},
  voices(){return audio.riders.toggle()},
  watch(mode='descent'){audio.unlock();void demo(mode==='fare'?(setupOptions.plateau?'tour':setupOptions.theme&&setupOptions.theme!=='city'?setupOptions.theme:'crossover'):mode)},
  practice(){demoRequest++;audio.unlock();open('fare')},
  start(next){demoRequest++;audio.unlock();const ramp=next==='yard'&&screen!=='home'&&!!track?.showcase;open(next,false,null,next==='yard'&&!ramp?Number(params.get('lane')||0):0,next==='fare'&&(screen==='home'||!!track?.endless),{...(screen==='home'?setupOptions:currentSetup),guidance:setupOptions.guidance,showcase:ramp},screen!=='home'&&chosen?.mode===next?chosen:undefined)},
  home(){open('descent',true)},
  pause(){if(screen==='driving')show('pause')},
  resume(){if(screen==='pause')show('driving')},
  graphics(v){panel=v;edge=neutral();accumulator=0;if(v){audio.stop();audio.unlock()}if(frame)motion.reset(frame)},
  mute(v){audio.mute(v)},horn(){audio.horn()}
 }
 const flat=new T.Vector3()
 function present(dt:number){
  if(!frame)return
  replayLabel.hidden=!playback||panel||screen!=='driving'
  if(spectator){ui.draw(dt,null);return}
  const visible=screen==='driving'&&!panel&&!ui.blocked&&dt>0?motion.sample(dt,frame):frame
  const {car}=visible
  if(garage){
   sedan.root.position.copy(car.p)
   sedan.root.position.y+=.04*shown.tune.height+.02*shown.tune.tires
   sedan.root.quaternion.copy(car.q)
  }else sedan.apply(car)
  actorTime+=dt
  const posing=!!selector||screen==='home'||visible.hud.service?.phase==='boarding'||visible.hud.tick<133&&(!!visible.hud.endless||mode==='descent')
  fill.intensity=posing?.164:.012
  driver?.update(actorTime,posing?'select':car.airborne?'air':screen==='result'?'victory':car.landing&&visible.hud.tick-car.landing.tick<40?'landing':'idle',car.wheels[0]?.steer??0,visible.hud.service,audio.riders.speaking,car.omega.y)
  passengers?.apply(visible)
  stepHair(screen==='driving'&&!panel?dt:0)
  tracePhase(1)
  if(scatter){
   const h=visible.hud,index=h.stage??0,ids=h.smashed??[]
   if(index!==district){
    scatter.sync(currentSetup.plateau?sidewalks(stage(index,h.stageX??0,currentSetup.theme,currentSetup.seed)):streetProps(index,h.stageX??0,currentSetup.theme??'city',currentSetup.seed,h.prev),ids)
    district=index
   }
   scatter.update(screen==='driving'&&!panel?dt:0,car,ids,h.tick)
  }
  tracePhase(2)
  env?.apply(visible)
  tracePhase(3)
  shade.position.copy(car.p)
  shade.quaternion.copy(car.q)
  const supported=car.wheels.filter(w=>w.contact)
  shade.visible=!car.airborne&&!car.roof&&(supported.length>=2||frame.hud.tick===0)
  const lift=supported.length?supported.reduce((n,w)=>n+w.center.y-.375-.02*(track?.tune?.tires??0),0)/supported.length:-.036
  shade.position.add(flat.set(0,lift+.012,0).applyQuaternion(shade.quaternion))
  shade.rotateX(-Math.PI/2)
  ghost?.show(visible===frame?frame.hud.tick:motion.time,opacity,visible.hud)
  const leader=ghost?.target()
  tracePhase(4)
  ui.draw(dt,leader?{...visible,leader,leaderName:chosen?.name,leaderScore:chosen?.score}:visible,audio.info)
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
   beginTrace(now,screen==='driving'&&!panel&&!ui.blocked?frame.hud.tick:-1)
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
   tracePhase(0)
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
  if(panel||callbacks.overlay?.())return
  e.preventDefault();const file=e.dataTransfer?.files[0]
  if(file&&file.name.endsWith('.vrake'))void readReplay(file)
 })
 window.addEventListener('keydown',e=>{
  if(callbacks.overlay?.()||panel||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement)return
  if(e.code==='KeyG'&&(mode==='descent'||track?.endless)){
   opacity=opacity===.24?.10:opacity===.10?0:.24
   toast('Ghost · '+(opacity?Math.round(100*opacity)+'%':'off'))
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
 setupTrace()
 Object.assign(window,{vrake:{
  profile:reportTrace,
  pace:()=>({displayTick:motion.time,solvedTick:frame?.hud.tick,samples:motion.samples,held:motion.freezes}),
  frame:()=>structuredClone(frame),stats:()=>({ready,screen,mode,panel,build:shown,tuned:!isStockTune(shown.tune),driver:driverIndex,overlay:callbacks.overlay?.(),field:spectator?.info(),leader:ghost?.info(),props:scatter?.info(),version:sedan.revision,ghost:!!ghost,playback:!!playback,bestTicks:personal('descent',false,currentSetup)?.ticks??null,render:ui.info(),audio:audio.info,motion:{samples:motion.samples,held:motion.freezes,tick:motion.time},tickMs:metrics(cost),frameMs:metrics(times)}),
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
