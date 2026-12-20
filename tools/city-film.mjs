/** Sample a complete input recording, from tick zero through cash-out, at
 * two solved ticks per movie frame. Never writes a pose or input. The sound
 * comes from the same drive captured in real time by tools/film.mjs. */
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [id,look,sound,dir]=process.argv.slice(2)
const url=(process.env.VRAKE_URL??'http://127.0.0.1:8863/VRAKE/')+'?watch='+id+'&look='+look
const take=JSON.parse(await readFile('src/recordings/special-'+id+'.json','utf8'))
const audio=JSON.parse(await readFile(sound+'/film.json','utf8'))
assert.equal(audio.ticks,take.ticks)
assert.equal(audio.series.at(-1).score,take.score)
const start=audio.series[0].time/1000-audio.firstFrameTime-audio.series[0].t/120
const end=audio.series.at(-1).time/1000-audio.firstFrameTime
const run=take.ticks/120
const report={url,ticks:take.ticks,score:take.score,rules:take.rules,start,end,samples:[],errors:[],fps:60}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--disable-frame-rate-limit']})
const page=await browser.newPage({viewport:{width:1600,height:900}})
await mkdir(dir,{recursive:true})
page.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message)})
let encoder
try{
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  let hold=false,now=0,list=[]
  window.requestAnimationFrame=fn=>{
   if(hold){list.push(fn);return 0}
   return raf(t=>{
    if(!hold&&window.vrake?.stats().ready){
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
 })
 await page.goto(url)
 await page.waitForFunction(()=>window.held(),null,{polling:40,timeout:90000})
 const cdp=await page.context().newCDPSession(page)
 const stats=await page.evaluate(()=>window.vrake.stats())
 assert.equal(stats.render.backend,'WebGPU')
 report.build=stats.build
 report.driver=stats.driver
 const dur=run+1.25
 encoder=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','pipe:0','-ss',String(start),'-i',sound+'/demo.mp4','-map','0:v','-map','1:a','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','h264_nvenc','-preset','p5','-rc','vbr','-cq','18','-b:v','9M','-maxrate','17M','-bufsize','18M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','176k','-af','atempo='+((end-start)/run)+',apad,atrim=duration='+dur+',afade=in:st=0:d=0.12,afade=out:st='+run+':d=1','-movflags','+faststart',dir+'/'+id+'.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 encoder.stdin.on('error',e=>report.errors.push(e.message))
 const done=once(encoder,'close')
 let state,prev=0
 for(let i=0;i<Math.ceil(60*dur);i++){
  const sample=i%30===0||i===Math.ceil(60*dur)-1
  state=await page.evaluate(([end,log])=>window.advanceFrame(end,log),[take.ticks,sample])
  if(i>60&&state.solvedTick<take.ticks)assert(Math.abs(state.displayTick-prev-2)<.12,'Uneven display stride '+i)
  prev=state.displayTick
  if(sample)report.samples.push(state)
  if(i%300===0)console.log(i,state.solvedTick,state.score,state.choice)
  const frame=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true})
  const data=Buffer.from(frame.data,'base64')
  if(i%300===0)await writeFile(dir+'/'+id+'-'+i+'.jpg',data)
  if(report.errors.length)throw Error(report.errors.join(', '))
  if(!encoder.stdin.write(data))await once(encoder.stdin,'drain')
 }
 encoder.stdin.end()
 assert.equal((await done)[0],0)
 assert.equal(state.score,take.score)
 assert.equal(state.solvedTick,take.ticks)
 report.pass=true
}finally{
 if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end()
 await writeFile(dir+'/'+id+'-film.json',JSON.stringify(report,null,2))
 await browser.close()
}
