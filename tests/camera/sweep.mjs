import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {preview} from 'vite'
const server=process.env.VRAKE_URL?null:await preview({preview:{port:5404,host:'127.0.0.1',strictPort:true},build:{outDir:'scratch/sweep19/bundle'}})
const url=(process.env.VRAKE_URL??'http://127.0.0.1:5404/VRAKE/')+'?mode=fare&driver=8'+(process.env.ADD||'')
const recording=process.env.TAPE
const report={url,samples:[],errors:[]},dir=process.argv[2]||'scratch/sweep19/trial'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
const page=await browser.newPage({viewport:{width:Number(process.env.WIDTH||1248),height:Number(process.env.HEIGHT||702)}})
await mkdir(dir,{recursive:true})
page.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message)})
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,180))})
try{
 await page.addInitScript(waitSecond=>{
  const raf=requestAnimationFrame.bind(window)
  let hold=false,now=0,list=[]
  window.requestAnimationFrame=fn=>{
   if(hold){list.push(fn);return 0}
   return raf(t=>{
    const api=window.vrake
    if(!hold&&api?.stats().ready&&(!waitSecond||(api.stats().playback&&api.frame().hud.deliveries>=1&&api.frame().hud.service?.phase==='boarding'))){
     hold=true;now=performance.now()
    }
    if(hold)list.push(fn)
    else fn(t)
   })
  }
  window.held=()=>hold&&list.length>0
  window.advanceFrame=async(final,useStats)=>{
   const before=window.vrake.pace().solvedTick
   now+=1000/60
   for(const f of list.splice(0))f(now)
   if(before<final){
    for(let spin=0;window.vrake.pace().solvedTick===before;spin++){
     if(spin>1500)throw Error('No progress from tick '+before)
     await new Promise(r=>setTimeout(r,1))
    }
   }
   await new Promise(done=>raf(()=>done()))
   const pace=window.vrake.pace()
   if(!useStats)return pace
   const {hud,car}=window.vrake.frame()
   const state=window.vrake.stats()
   return {...pace,screen:state.screen,x:car.p.x,y:car.p.y,z:car.p.z,mph:car.speed/.44704,
    choice:hud.choice,score:hud.score,delivered:hud.deliveries,damage:car.severity,
    hint:hud.diversion?.label,camera:state.render.camera,air:car.airborne,landing:car.landing}
  }
 },!!recording)
 await page.goto(url,{waitUntil:"commit",timeout:150000})
 if(recording){
  await page.waitForFunction(()=>window.vrake?.stats().ready,null,{polling:50,timeout:90000})
  const handle=await page.evaluateHandle(text=>{
   const transfer=new DataTransfer()
   transfer.items.add(new File([text],'review.vrake',{type:'application/json'}))
   return transfer
  },await readFile(recording,'utf8'))
  await page.dispatchEvent('#game','drop',{dataTransfer:handle})
  await handle.dispose()
  await page.waitForFunction(()=>window.vrake?.stats().playback,null,{polling:100,timeout:15000})
 }
 await page.waitForFunction(()=>window.held(),null,{polling:40,timeout:145000}).catch(async e=>{console.log((await page.locator('body').innerText()).slice(0,300));throw e})
 const cdp=await page.context().newCDPSession(page),stats=await page.evaluate(()=>window.vrake.stats())
 console.log(stats.driver,stats.render.backend)
 if(!recording)await page.keyboard.down('w')
 const sample=new Set([2,24,55,64,73,90,106,120,142,165,182,194,210,222,236,243,251,281])
 for(let i=0;i<=282;i++){
  const frame=await page.evaluate(()=>window.advanceFrame(999999,true))
  report.samples.push(frame)
  if(sample.has(i)){
   const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true})
   await writeFile(dir+'/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(data,'base64'))
   console.log(i,frame.displayTick,frame.mph)
  }
 }
 await writeFile(dir+'/frames.json',JSON.stringify(report))
}finally{await browser.close();await server?.close()}
