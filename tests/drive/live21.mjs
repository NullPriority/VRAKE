import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
const host=process.env.VRAKE_URL??'http://127.0.0.1:8793/VRAKE/'
const dir=process.argv[2]??'scratch/r21/browser'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const page=await browser.newPage({viewport:{width:928,height:522}})
const report={host,errors:[],samples:[]}
page.on('pageerror',e=>report.errors.push(e.message))
try{
 await page.addInitScript(()=>{
  const next=requestAnimationFrame.bind(window)
  // Freeze only the display clock at a chosen solved tick. Headless
  // capture overhead must not move the car out of the shot.
  window.captureAt=new URLSearchParams(location.search).get('watch')==='power'?3130:location.search.includes('service')?1010:52
  let paused=0,offset=0
  window.requestAnimationFrame=fn=>{
   function dispatch(now){
    if(window.vrake?.stats().ready&&window.vrake.pace().solvedTick>=window.captureAt){
     if(!paused)paused=now
     setTimeout(()=>next(dispatch),32)
    }else{
     if(paused){offset+=now-paused;paused=0}
     fn(now-offset)
    }
   }
   return setTimeout(()=>next(dispatch),45)
  }
 })
 const open=async query=>{
  await page.goto(host+query,{timeout:90000})
  await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:100000,polling:100})
  const state=await page.evaluate(()=>({driver:window.vrake.stats().driver,drive:window.vrake.frame().car.drivetrain,mode:window.vrake.stats().mode}))
  report.samples.push({query,...state})
  assert.equal(state.driver,8)
  assert.equal(state.drive,'rwd')
 }
 const shot=async(t,name)=>{
  await page.evaluate(t=>{window.captureAt=t},t)
  await page.waitForFunction(t=>window.vrake.pace().solvedTick>=t,t,{timeout:100000,polling:80})
  const row=await page.evaluate(()=>{
   const {hud,car}=window.vrake.frame()
   return {tick:hud.tick,mph:car.speed/.44704,damage:car.severity,slip:car.drift?.slip,perfect:car.drift?.perfect,points:hud.score}
  })
  assert(row.tick<=t+18,name+' captured too late')
  report.samples.push({name,...row});console.log(name,row.tick,row.slip,row.damage)
  await page.screenshot({path:dir+'/'+name+'.jpg',quality:93})
 }
 await open('?mode=fare')
 await shot(52,'mara')
 await open('?watch=service')
 await shot(1010,'fork')
 await shot(1890,'mouth')
 await shot(2240,'first')
 await shot(2700,'chute')
 await shot(3450,'return')
 await open('?watch=power')
 await shot(3130,'turn')
 await shot(3195,'drift')
 await shot(3300,'catch')
 assert.deepEqual(report.errors,[])
}finally{
 await writeFile(dir+'/check.json',JSON.stringify(report,null,2))
 await browser.close()
}
