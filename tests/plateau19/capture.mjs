import {chromium} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {createServer} from 'vite'
const out=process.argv[2]??'docs/work/evidence/city19/browser'
const url=process.env.VRAKE_URL??'http://127.0.0.1:5396/VRAKE/'
const server=process.env.VRAKE_URL?null:await createServer({server:{hmr:false,watch:null,host:'127.0.0.1',port:5396,strictPort:true},cacheDir:'node_modules/.vite-city19'})
await server?.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
await mkdir(out,{recursive:true})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const report={url,version:browser.version(),captures:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
try{
 await page.goto(url,{timeout:120000,waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:150000})
 const tape=JSON.parse(await readFile(process.argv[3]??'scratch/city19/drop.vrake','utf8'))
 const handle=await page.evaluateHandle(data=>{
   const transfer=new DataTransfer()
   transfer.items.add(new File([JSON.stringify(data)],'capture.vrake',{type:'application/json'}))
   return transfer
 },tape)
 await page.dispatchEvent('#game','drop',{dataTransfer:handle})
 await handle.dispose()
 await page.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().playback,null,{timeout:120000})
 for(const t of (process.argv[4]??'650,890,1230,1630,1860,2140,2280,2440,2550,2650,2740,2900,3100,3450,3860,4340,4660').split(',').map(Number)){
  await page.waitForFunction(t=>window.vrake?.frame()?.hud.tick>=t,t,{timeout:50000})
  const info=await page.evaluate(()=>{
    const {hud,car}=window.vrake.frame()
    return {tick:hud.tick,position:car.p,airborne:car.airborne,wear:car.severity,mph:car.speed/.44704,score:hud.score}
  })
  console.log(info.tick,info.position.z)
  report.captures.push(info)
  await page.screenshot({path:out+'/'+t+'.jpg',quality:91})
 }
 assert.deepEqual(report.errors,[])
}finally{
 await writeFile(out+'/review.json',JSON.stringify(report,null,2))
 await browser.close()
 await server?.close()
}
