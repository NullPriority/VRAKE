import {preview} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const folder=process.env.VRAKE_OUT||'docs/work/evidence/graphics/check/r07'
const dist=process.argv[2]||'dist'
const label=process.argv[3]||'candidate'
const modes=process.argv.slice(4).length?process.argv.slice(4):['WebGPU','fallback']
const root=await preview({build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:5169,strictPort:true}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
await mkdir(folder,{recursive:true})
try{
 for(const mode of modes){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  if(mode==='fallback')await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}))
  const start=performance.now()
  await page.goto('http://127.0.0.1:5169/VRAKE/?watch=descent')
  await page.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().render.frame>12,null,{timeout:30000})
  const startupMs=performance.now()-start
  const data=await page.evaluate(seconds=>new Promise(resolve=>{
   const intervals=[],gaps=[],start=performance.now()
   let last=0
   function check(t){
    if(last){
     intervals.push(t-last)
     if(t-last>25)gaps.push([Math.round(t-start),Math.round(t-last)])
    }
    last=t
    if(t-start<seconds*1000)requestAnimationFrame(check)
    else{
     intervals.sort((a,b)=>a-b)
     const q=p=>Number(intervals[Math.floor((intervals.length-1)*p)].toFixed(2))
     resolve({samples:intervals.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),gaps,stats:window.vrake.stats(),tick:window.vrake.frame()?.hud.tick})
    }
   }
   requestAnimationFrame(check)
  }),Number(process.env.VRAKE_SECONDS??10))
  await page.screenshot({path:folder+'/'+label+'-'+mode+'.jpg',quality:91})
  const result={label,mode,browser:browser.version(),viewport:[1920,1080],startupMs,errors,...data}
  console.log(JSON.stringify({...result,stats:{backend:data.stats.render.backend,draws:data.stats.render.drawCalls,triangles:data.stats.render.triangles,render:data.stats.render.costMs},gaps:data.gaps.slice(-12)}))
  await writeFile(folder+'/'+label+'-'+mode+'.json',JSON.stringify(result,null,2))
  await page.close()
 }
}finally{await browser.close();await root.close()}
