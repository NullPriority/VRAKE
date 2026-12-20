// Sample the real WebGPU replay using a controlled presentation clock.
// The browser's worker consumes the unmodified input recording. No pose,
// wheel, world, score, FOV or camera state is written by this tool.
import {chromium} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const dir=process.argv[2]||'scratch/step'
const sound=process.argv[3]||'scratch/bluefilm11'
const demo=process.env.DEMO??'blue'
const url=(process.env.VRAKE_URL||'http://127.0.0.1:8793/VRAKE/')+'?watch='+demo
const order=process.env.FRAMES?JSON.parse(process.env.FRAMES):[[1600,2440],[3410,4340]]
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const report={url,order,utc:new Date().toISOString(),browser:browser.version(),fps:60,errors,clips:[]}
let ff
try{
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  let hold=false,stamp=0,queue=[]
  window.requestAnimationFrame=callback=>{
   if(hold){queue.push(callback);return 0}
   return raf(time=>{
    if(!hold&&window.vrake?.pace().solvedTick>100){hold=true;stamp=time}
    if(hold)queue.push(callback)
    else callback(time)
   })
  }
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  window.filmReady=()=>hold&&queue.length>0
  window.stepPresentation=async ticks=>{
   const before=window.vrake.pace().solvedTick
   const list=queue
   queue=[]
   stamp+=ticks*1000/120
   for(const cb of list)cb(stamp)
   let n=0
   while(window.vrake.pace().solvedTick===before){
    if(++n>2800)throw Error('No new solved tick at '+before)
    await sleep(1)
   }
   if(ticks===2)await new Promise(resolve=>raf(()=>resolve()))
   return window.vrake.pace()
  }
 })
 await page.goto(url)
 await page.waitForFunction(()=>window.filmReady?.(),null,{polling:80,timeout:60000})
 const state=()=>page.evaluate(()=>window.vrake.pace())
 const stats=()=>page.evaluate(()=>window.vrake.stats())
 const step=n=>page.evaluate(k=>window.stepPresentation(k),n)
 const session=await page.context().newCDPSession(page)
 report.backend=(await stats()).render.backend
 assert.equal(report.backend,'WebGPU')
 const audio=JSON.parse(await readFile(sound+'/film.json','utf8'))
 function time(t){
  const i=audio.series.findIndex(k=>k.t>=t)
  const a=audio.series[i-1],b=audio.series[i]
  return (a.time+(b.time-a.time)*(t-a.t)/(b.t-a.t))/1000-audio.firstFrameTime
 }
 for(const [index,[start,end]] of order.entries()){
  let p=await state()
  while(p.solvedTick<start-90)p=await step(8)
  while(p.displayTick<start-2)p=await step(2)
  const log={index,frames:[],timing:[]}
  report.clips.push(log)
  const name=dir+'/clip'+index
  const duration=(end-start)/120
  const from=time(start),to=time(end),ratio=(to-from)/duration
  ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','pipe:0','-ss',String(from),'-t',String(to-from),'-i',sound+'/demo.mp4','-map','0:v:0','-map','1:a:0','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-threads','4','-preset','veryfast','-crf','16','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','176k','-af','atempo='+ratio+',apad,atrim=duration='+duration+',afade=in:st=0:d=0.09,afade=out:st='+(duration-.12)+':d=0.11','-movflags','+faststart',name+'.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(ff,'close')
  ff.stdin.on('error',err=>errors.push(err.message))
  log.audio={from,to,ratio}
  for(let i=0;i<(end-start)/2;i++){
   p=await step(2)
   const pic=await session.send('Page.captureScreenshot',{format:'jpeg',quality:96,fromSurface:true})
   if(!ff.stdin.write(Buffer.from(pic.data,'base64')))await once(ff.stdin,'drain')
   log.frames.push([p.displayTick,p.solvedTick])
   if(i%10===0)log.timing.push({tick:p.displayTick,...(await stats()).render.camera})
   if(i%90===0)console.log(index,i,p)
   if(errors.length)throw Error(errors.join(', '))
  }
  ff.stdin.end()
  assert.equal((await done)[0],0)
  const strides=log.frames.slice(1).map((row,i)=>row[0]-log.frames[i][0])
  console.log('range',Math.min(...strides),Math.max(...strides))
  assert(Math.min(...strides)>1.7&&Math.max(...strides)<2.3)
  await writeFile(dir+'/steps.json',JSON.stringify(report,null,2))
 }
 const list=order.map((_,i)=>"file 'clip"+i+".mp4'").join('\n')
 await writeFile(dir+'/order.txt',list)
 execFileSync('ffmpeg',['-hide_banner','-v','error','-y','-f','concat','-safe','0','-i',dir+'/order.txt','-c','copy','-movflags','+faststart',dir+'/'+(demo==='blue'?'Blue-Drops':demo)+'.mp4'],{windowsHide:true})
}finally{
 if(ff&&!ff.stdin.writableEnded)ff.stdin.end()
 await browser.close()
}
