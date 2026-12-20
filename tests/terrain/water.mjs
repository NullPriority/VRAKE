import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const target=process.argv[2]||'scratch/water-demo'
const gl=process.argv.includes('--gl')
const film=process.argv.includes('--film')
// Render each browser frame at an explicit optical clock phase. Synchronous
// capture costs are excluded from the timeline, so this is never a speed test.
async function record(page){
 const fps=24
 const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
  '-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-preset','fast','-movflags','+faststart',
  target+'/tide.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 const complete=once(encoder,'close')
 try{
  for(const shot of ['pilot','finish'])for(let i=0;i<4*fps;i++){
   await page.evaluate(([k,s])=>window.show(k,s),[shot,i/fps])
   const bytes=await page.screenshot({type:'jpeg',quality:93})
   if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain')
  }
 }finally{
  encoder.stdin.end()
  if((await complete)[0]!==0)throw Error('Video encoding failed')
 }
}
const port=5495
const server=await createServer({cacheDir:'scratch/ocean-cache',server:{host:'127.0.0.1',port,hmr:false,watch:null}})
await server.listen()
try{
 process.env.VRAKE_URL='http://127.0.0.1:'+port+'/VRAKE/'
 await mkdir(target,{recursive:true})
 const {launch,system}=await import('../../tools/browser.mjs')
 for(const fare of [false,true]){
  const {page,browser,failures}=await launch('tests/terrain/water.html?'+(gl?'gl&':'')+(fare?'fare':''),1344,756)
  try{
   await page.waitForFunction(()=>window.views?.length,null,{timeout:15000})
   const report={system:await system(page),failures,views:{}}
   const keys=await page.evaluate(()=>window.views)
   for(const key of keys){
    for(const s of (key==='pilot'?[0,3]:[0])){
     report.views[key+s]=await page.evaluate(([k,s])=>window.show(k,s),[key,s])
     await page.waitForTimeout(180)
     await page.screenshot({path:target+'/'+key+s+'.jpg',quality:93})
    }
   }
   if(!fare&&film)await record(page)
   console.log(Object.values(report.views)[0],failures)
   await writeFile(target+(fare?'/fare':'/descent')+'.json',JSON.stringify(report,null,2)+'\n')
  }finally{await browser.close()}
 }
}finally{await server.close()}
