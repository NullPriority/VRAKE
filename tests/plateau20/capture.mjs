/** Short, throttled smoke test. Observe the shipped controls without changing a pose. */
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const out=process.argv[2]||'scratch/r20/gap'
const url=(process.env.VRAKE_URL||'http://127.0.0.1:8870/VRAKE/')+'?watch='+(process.argv[3]||'gap')+'&driver=8&look=poolside'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const page=await browser.newPage({viewport:{width:896,height:504}})
const info={url,frames:[],errors:[]}
page.on('pageerror',e=>info.errors.push(e.message))
try{
 await page.addInitScript(()=>{
  const next=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>setTimeout(()=>next(fn),72)
 })
 await page.goto(url,{timeout:120000})
 await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:120000,polling:250})
 for(const t of [820,1180,1570,2170,2370,2525,2590,2715,3040]){
  await page.waitForFunction(i=>window.vrake.frame().hud.tick>=i,t,{timeout:75000,polling:85})
  const row=await page.evaluate(()=>{const f=window.vrake.frame();return {tick:f.hud.tick,p:f.car.p,air:f.car.airborne,damage:f.car.severity,driver:window.vrake.stats().driver}})
  info.frames.push(row)
  await page.screenshot({path:out+'/'+t+'.jpg',quality:92,timeout:60000})
  console.log(t,row.tick,row.damage)
 }
 assert.deepEqual(info.errors,[])
}finally{
 await writeFile(out+'/check.json',JSON.stringify(info,null,2))
 await browser.close()
}
