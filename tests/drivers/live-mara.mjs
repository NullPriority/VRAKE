import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const target=process.env.VRAKE_URL??'http://127.0.0.1:8864/VRAKE/'
const dir=process.argv[2]??'docs/work/evidence/mara19'
await mkdir(dir,{recursive:true})
const errors=[],views=[],assets=[]
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.warn(m.text().slice(0,140))})
 p.on('response',r=>{if(r.url().includes('/drivers/mara.'))assets.push([r.url(),r.status()])})
 const ready=()=>p.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:90000})
 await p.goto(target)
 await ready()
 const state=()=>p.evaluate(()=>window.vrake.stats().driver)
 const shot=async(name)=>{
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.driver-line img')].map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
  const driver=await state()
  views.push({name,driver})
  console.log(name,driver)
  await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
 }
 assert.equal(await state(),7)
 await shot('home')
 await p.locator('[data-go=drivers]').click()
 assert.equal(await p.locator('.driver-line button').count(),8)
 assert.equal(await p.locator('.driver-line button').first().getAttribute('aria-label'),'Mara')
 await shot('wide')
 await p.setViewportSize({width:390,height:844})
 await shot('portrait')
 await p.setViewportSize({width:812,height:375})
 await shot('landscape')
 await p.setViewportSize({width:1280,height:720})
 await p.keyboard.press('ArrowRight')
 await p.waitForFunction(()=>window.vrake.stats().driver===0)
 await shot('poppy')
 await p.locator('.driver-confirm').click()
 await p.reload()
 await ready()
 assert.equal(await state(),0)
 await p.locator('[data-go=drivers]').click()
 await p.locator('[aria-label=Mara]').click()
 await p.locator('.driver-confirm').click()
 assert.equal(await state(),7)
 await p.goto(target+'?mode=fare')
 await ready()
 await shot('pickup')
 await p.waitForFunction(()=>window.vrake.pace().displayTick>=78)
 await shot('beckon')
 assert.deepEqual(errors,[])
}finally{
 await writeFile(dir+'/live.json',JSON.stringify({target,views,assets,errors,version:b.version()},null,2))
 await b.close()
}
