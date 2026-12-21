import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const out=process.argv[2]??'scratch/r23/browser'
const host=process.env.VRAKE_URL??'http://127.0.0.1:5173/VRAKE/'
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const page=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(host+'?watch=power&driver=8')
 const wait=t=>page.waitForFunction(t=>window.vrake?.pace().solvedTick>=t,t,{timeout:150000})
 await wait(490)
 assert.equal(await page.evaluate(()=>window.vrake.profile().history.length),0)
 await page.keyboard.press('F3')
 await wait(1450)
 const trace=await page.evaluate(()=>window.vrake.profile())
 assert(trace.history.length>30&&trace.worst.calls>0)
 await page.screenshot({path:out+'/flame.jpg',quality:92})
 await page.keyboard.press('F3')
 assert.equal(await page.evaluate(()=>window.vrake.profile().history.length),0)
 await page.evaluate(()=>{
  window.catchRun={peak:0,perfect:false}
  const sample=()=>{
   const t=window.vrake.pace().solvedTick
   if(t>=3080){
    const d=window.vrake.frame().car.drift
    window.catchRun.peak=Math.max(Math.abs(d?.slip??0),window.catchRun.peak)
    window.catchRun.perfect||=!!d?.perfect
   }
   if(t<3410)requestAnimationFrame(sample)
  }
  sample()
 })
 await wait(3175)
 await page.screenshot({path:out+'/hairpin.jpg',quality:92})
 await wait(3440)
 const result=await page.evaluate(()=>({driver:window.vrake.stats().driver,drive:window.vrake.frame().car.drivetrain,...window.catchRun}))
 console.log(result)
 await writeFile(out+'/check.json',JSON.stringify({host,errors,result,phases:trace.names,peakFrame:trace.worst},null,2))
 assert.deepEqual(errors,[])
 assert(result.driver===8&&result.drive==='rwd'&&result.peak>12&&result.peak<24)
}finally{await b.close()}
