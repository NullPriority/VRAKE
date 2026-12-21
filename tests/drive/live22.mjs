import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
const dir=process.argv[2]??'scratch/r22/browser'
const host=process.env.VRAKE_URL??'http://127.0.0.1:5173/VRAKE/'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--autoplay-policy=no-user-gesture-required']})
const page=await browser.newPage({viewport:{width:1120,height:720}})
const log={errors:[],host,quotes:[]}
page.on('pageerror',e=>{console.log(e.message);log.errors.push(e.message)})
const shot=async n=>page.screenshot({path:dir+'/'+n+'.jpg',quality:91,timeout:30000})
try{
 await page.goto(host+'?mode=fare',{timeout:90000})
 await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:100000})
 await page.keyboard.press('Escape')
 await page.waitForTimeout(800)
 await shot('menu')
 await page.locator('[data-go=controls]').first().click()
 const key=page.locator('[data-bind="3"][data-device=key]')
 await key.click()
 await page.keyboard.press('KeyV')
 await page.waitForFunction(()=>document.querySelector('[data-bind="3"]').textContent==='V')
 await shot('bindings')
 log.keys=await page.evaluate(()=>JSON.parse(localStorage.getItem('vrake.driving.v1')).keys)
 assert.equal(log.keys[3],'KeyV')
 await page.locator('[data-go=reset-layout]').click()
 await page.waitForFunction(()=>document.querySelector('[data-bind="3"]').textContent==='X')
 console.log('reset OK')
 await page.goto(host+'?watch=gap&driver=8',{timeout:90000})
 await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:100000})
 await page.mouse.click(40,400)
 const start=Date.now()
 let next=0
 while(Date.now()-start<150000){
  const row=await page.evaluate(()=>({t:window.vrake.frame().hud.tick,q:document.querySelector('.vr-quote')?.textContent,a:window.vrake.stats().audio}))
  if(row.q&&log.quotes.at(-1)?.q!==row.q){log.quotes.push(row);console.log(row.t,row.q);if(row.q.includes('Mara'))await shot('reply')}
  if(row.t>=[60,1250,2050][next]){console.log(row.t);await shot(['driver','street','approach'][next++])}
  if(row.t>3300)break
  await page.waitForTimeout(120)
 }
 assert(log.quotes.some(q=>q.q.includes('Mara')))
 assert.deepEqual(log.errors,[])
}finally{
 await writeFile(dir+'/review.json',JSON.stringify(log,null,2))
 await browser.close()
}
