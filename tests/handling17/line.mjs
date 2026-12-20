import {chromium} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {createServer} from 'vite'
const out=process.argv[2]??'docs/work/evidence/handling17/line'
const url=process.env.VRAKE_URL??'http://127.0.0.1:5391/VRAKE/'
const server=process.env.VRAKE_URL?null:await createServer({server:{hmr:false,watch:null,host:'127.0.0.1',port:5391,strictPort:true},cacheDir:'node_modules/.vite-line17'})
await server?.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
await mkdir(out,{recursive:true})
const page=await browser.newPage({viewport:{width:1440,height:810}})
const report={url,version:browser.version(),captures:[],errors:[]}
page.on('pageerror',e=>{console.log(e.message);report.errors.push(e.message)})
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
try{
 const samples=process.env.MISS?{miss:[2370,2570,2720,2790,2830,2980,3170,4350,5559]}:{spin:[89,520,1190,1770,2430,2935,3510,3965,4052,4110,4136,4157,4195,4211,4224],hairpins:[1460,1860,2150,2290,2360,2470,2590,2730,3080,3420,3760,3900,4080,4340]}
 for(const [name,ticks] of Object.entries(samples)){
  await page.goto(url)
  await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:60000})
  const tape=JSON.parse(await readFile(name==='miss'?'docs/work/evidence/handling17/missed-gap.vrake':'src/recordings/special-'+name+'.json','utf8'))
  const handle=await page.evaluateHandle(data=>{
   const transfer=new DataTransfer()
   transfer.items.add(new File([JSON.stringify(data)],'capture.vrake',{type:'application/json'}))
   return transfer
  },tape)
  await page.dispatchEvent('#game','drop',{dataTransfer:handle})
  await handle.dispose()
  await page.waitForFunction(()=>window.vrake?.stats().ready&&window.vrake.stats().playback,null,{timeout:60000})
  for(const t of ticks){
   await page.waitForFunction(t=>window.vrake?.frame()?.hud.tick>=t,t,{timeout:50000})
   const info=await page.evaluate(()=>{
    const {hud,car}=window.vrake.frame()
    return {tick:hud.tick,passenger:hud.passenger,returned:hud.roadReturn,wear:car.severity,credit:hud.credit,call:document.querySelector('.vr-drift')?.innerText,mph:car.speed/.44704,phase:car.spinStop?.phase,angle:car.spinStop?.degrees,score:hud.score}
   })
   console.log(name,info.tick,Math.round(info.mph),info.call?.replaceAll('\n',' '),info.phase)
   report.captures.push({name,...info})
   await page.screenshot({path:out+'/'+name+'-'+t+'.jpg',quality:92})
  }
 }
 if(process.env.MISS){
  assert(report.captures.some(s=>s.returned===2807&&s.wear>.10&&s.passenger==='Nori'))
  assert.equal(report.captures.at(-1).score,1722)
 }
 assert.deepEqual(report.errors,[])
}finally{
 await writeFile(out+'/review.json',JSON.stringify(report,null,2))
 await browser.close()
 await server?.close()
}
