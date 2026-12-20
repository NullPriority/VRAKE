import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const v=await createServer({server:{port:8834,host:'127.0.0.1',hmr:false},cacheDir:'node_modules/.vite-hillside'})
const out=process.argv[2]??'scratch/view'
const log={seed:Number(process.env.RIDGE_SEED??'42'),errors:[],shots:[],scope:'Static street views via normal WebGPU renderer'}
try{
 await v.listen()
 await mkdir(out,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
 try{
  for(const theme of process.argv.slice(3)){
   const page=await browser.newPage({viewport:{width:1200,height:680}})
   page.on('pageerror',e=>{log.errors.push(e.message);console.log(e.message)})
   page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,210))})
   await page.goto(v.resolvedUrls.local[0]+'tests/hillside/?theme='+theme+'&next=1&seed='+(process.env.RIDGE_SEED??'42'))
   await page.waitForFunction(()=>!!window.shoot,null,{timeout:40000})
   const views=await page.evaluate(()=>window.views)
   console.log(views)
   for(const [i,k] of [[-1,0],[0,.21],[0,.63],[1,.31],[1,.65],[2,.5],[3,.25],[3,.74],[4,.27],[5,.3],[6,.24],[6,.29],[6,.36],[6,.48],[6,.53],[6,.67],[6,.85],[6,.94],[views.length-2,.39],[views.length-2,.7],[views.length-1,.24],[views.length-1,.83],[views.length,.12]]){
    const stats=await page.evaluate(([i,p])=>window.shoot(i,p),[i,k])
    const name=theme+i+'-'+Math.round(k*100)
    await page.screenshot({path:out+'/'+name+'.jpg',quality:91})
    log.shots.push({name,...stats})
    console.log(name,stats.triangles,stats.batches)
   }
   await page.close()
  }
 }finally{await browser.close()}
}finally{
 await writeFile(out+'/capture.json',JSON.stringify(log,null,2))
 await v.close()
}
