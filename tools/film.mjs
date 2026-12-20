/** Record real Chromium compositor frames and the game's own Web Audio output.
 * No desktop or microphone capture. The only driving input is a validated .vrake file. */
import {chromium} from 'playwright'
import {spawn,execFileSync} from 'node:child_process'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
const [path='docs/work/evidence/integration/descent.vrake',dir='scratch/film']=process.argv.slice(2)
const url=process.env.VRAKE_URL||'http://127.0.0.1:4173/VRAKE/'
const text=await readFile(path,'utf8'), tape=JSON.parse(text)
const width=Number(process.env.FILM_WIDTH||1920),height=Math.round(width*9/16),fps=60
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--autoplay-policy=no-user-gesture-required']})
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
const failures=[]
page.on('pageerror',err=>{failures.push(err.message);console.error(err.message)})
const video=dir+'/picture.mp4',sound=dir+'/audio.webm'
let encoder
try{
 await page.addInitScript(()=>{
  const original=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...args){
   if(args[0]===this.context.destination&&!window.vrRecord){
    const stream=this.context.createMediaStreamDestination()
    original.call(this,stream)
    const writer=new MediaRecorder(stream.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000})
    const parts=[]
    writer.ondataavailable=e=>parts.push(e.data)
    const time=Date.now()
    const done=new Promise(resolve=>writer.onstop=async()=>{
     const bytes=new Uint8Array(await new Blob(parts).arrayBuffer())
     let s=''
     for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.slice(i,i+8192))
     resolve({data:btoa(s),time})
    })
    writer.start()
    window.vrRecord=()=>{writer.stop();return done}
   }
   return original.apply(this,args)
  }
 })
 await page.goto(url)
 await page.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().render.frame>15)
 // Start the target scene once to warm shader compilation and media.
 await page.locator('[data-play="'+tape.mode+'"]').click()
 await page.waitForFunction(()=>window.vrake.frame()?.hud.tick>80)
 await page.keyboard.press('Escape')
 await page.locator('[data-go=home]').click()
 await page.waitForFunction(()=>window.vrake.stats().screen==='home'&&window.vrake.stats().ready)
 await page.mouse.move(width-3,10)
 await page.waitForTimeout(700)
 const cdp=await page.context().newCDPSession(page)
 const args=['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v',...(process.env.CPU_ENCODE?['libx264','-crf','18','-preset','veryfast']:['h264_nvenc','-preset','p5','-rc','cbr','-b:v','8750k','-maxrate','8750k','-bufsize','15M']),'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',video]
 encoder=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit'],windowsHide:true})
 const finished=once(encoder,'close')
 let start=0,count=0,received=0,skips=0,maxGap=0,last=0,previous,active=true
 encoder.stdin.on('error',e=>failures.push(e.message))
 cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
  void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
  if(!active)return
  const time=metadata.timestamp
  if(!start){start=time;last=start}
  received++
  const target=Math.round((time-start)*fps)
  if(target<count)return
  maxGap=Math.max(maxGap,time-last);last=time
  if(encoder.stdin.writableLength>64*1024*1024){skips++;return}
  const bytes=Buffer.from(data,'base64')
  while(count<target){encoder.stdin.write(previous||bytes);count++}
  encoder.stdin.write(bytes)
  previous=bytes;count++
 })
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:93,maxWidth:width,maxHeight:height,everyNthFrame:1})
 await page.waitForTimeout(1100)
 const transfer=await page.evaluateHandle(str=>{
  const d=new DataTransfer()
  d.items.add(new File([str],'capture.vrake',{type:'application/json'}))
  return d
 },text)
 if(process.env.WATCH==='1'&&tape.mode==='descent')await page.locator('[data-go=watch]').click()
 else await page.dispatchEvent('#game','drop',{dataTransfer:transfer})
 await transfer.dispose()
 await page.waitForFunction(()=>window.vrake.stats().ready&&window.vrake.stats().playback)
 const series=[]
 let msg=-1
 const limit=Math.min(tape.ticks,Number(process.env.STOP_TICK||Infinity))
 for(;;){
  const f=await page.evaluate(()=>{
   const {car:c,hud:h,traffic}=window.vrake.frame()
   const {camera,speedEffect}=window.vrake.stats().render
   return {time:Date.now(),t:h.tick,status:h.status,speed:c.speed,mph:c.speed*3600/1609.344,p:c.p,q:c.q,score:h.score,progress:h.progress,message:h.message,air:c.airborne,contact:c.wheels.filter(w=>w.contact).length,loads:c.wheels.map(w=>Math.round(w.load)),surfaces:c.wheels.map(w=>w.surface),drift:c.drift,damage:c.damage,detached:c.detached?.length||0,vehicles:traffic.map(a=>[a.id,a.p.x,a.p.y,a.p.z]),stage:h.stage,choice:h.choice,pending:h.pending,credit:h.credit,flow:c.flowBoost,landing:c.landing,camera,speedEffect}
  })
  series.push(f)
  if(Math.floor(f.t/1200)>msg){msg=Math.floor(f.t/1200);console.log(f.t,f.message,received,count)}
  if(f.t>=limit||f.status!=='driving')break
  if(series.length>3000)throw Error('Simulation stopped unexpectedly')
  await page.waitForTimeout(85)
 }
 await page.waitForTimeout(1600)
 const stats=await page.evaluate(()=>window.vrake.stats())
 active=false
 await cdp.send('Page.stopScreencast')
 encoder.stdin.end()
 const audio=await page.evaluate(()=>window.vrRecord?.())
 const [code]=await finished
 if(code||!audio)throw Error('Capture failed, video status '+code+', audio '+!!audio)
 await writeFile(sound,Buffer.from(audio.data,'base64'))
 const offset=Number((start-audio.time/1000).toFixed(4))
 execFileSync('ffmpeg',['-y','-loglevel','error','-i',video,...(offset>0?['-ss',String(offset)]:['-itsoffset',String(-offset)]),'-i',sound,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',dir+'/demo.mp4'],{windowsHide:true})
 const report={url,utc:new Date().toISOString(),mode:tape.mode,recordedInputSHA256:createHash('sha256').update(text).digest('hex'),ticks:tape.ticks,score:tape.score,version:browser.version(),firstFrameTime:start,offset,received,encoded:count,fps,width,height,maxGap,skips,failures,stats,series}
 await writeFile(dir+'/film.json',JSON.stringify(report,null,2))
 console.log(dir,count/fps,'seconds',received,'received',offset,'audio trim',maxGap,'max gap',failures)
 if(!process.env.STOP_TICK&&series.at(-1).t!==tape.ticks)throw Error('Run did not reach expected tick')
}finally{
 if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end()
 await browser.close()
}
