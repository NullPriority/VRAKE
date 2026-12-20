// Browser smoke test on the development server, using only ordinary UI controls.
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const out=process.argv[2]??'scratch/cockpit-live'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
let server
try{
 if(!process.env.VRAKE_URL){
  server=await createServer({cacheDir:'node_modules/.vite-cockpit-live',
   server:{host:'127.0.0.1',port:0,strictPort:false,watch:null,hmr:false}})
  await server.listen()
 }
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e);errors.push(String(e))})
 page.on('console',e=>{if(e.type()==='error')console.error(e.text())})
 const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:93})
 await page.goto(process.env.VRAKE_URL??server.resolvedUrls.local[0])
 await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:60000})
 await page.evaluate(()=>document.fonts.ready.then(()=>true))
 await page.waitForTimeout(500)
 await shot('home')
 if(process.argv.includes('--fare')){
  await page.locator('[data-play=fare]').click()
  await page.waitForFunction(()=>vrake.frame()?.hud.passenger&&vrake.stats().ready)
  await page.locator('.vr-route:visible').nth(2).waitFor()
  await shot('routes')
  assert.equal(await page.locator('.vr-tools').isVisible(),false)
  assert.equal(await page.locator('.vr-thrust').isVisible(),true)
  const preview=await page.evaluate(()=>vrake.frame().hud.routes.map(r=>r.title))
  assert.equal(new Set(preview).size,3)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>vrake.frame()?.hud.locked)
  await page.keyboard.press('1')
  await page.waitForTimeout(220)
  await shot('locked')
  await page.keyboard.up('w')
  const status=await page.evaluate(()=>{
   const {car,hud}=vrake.frame()
   return {preview:!hud.locked,choice:hud.choice,destination:hud.targets[0].label,
    charge:car.boostCharge,tick:hud.tick,backend:vrake.stats().render.backend}
  })
  assert.equal(status.preview,false)
  assert.equal(await page.locator('[data-v=title]').textContent(),status.destination)
  assert.equal(await page.locator('.vr-route:visible').count(),1)
  assert.ok(status.charge<1)
  console.log('Live route preview and lock',preview,status)
 }else{
 await page.locator('[data-go=setup]').click()
 await page.locator('[data-drive=rwd]').click()
 await page.locator('#vr-seed').fill('927')
 await shot('garage')
 await page.locator('[data-go=apply]').click()
 assert.match(await page.locator('[data-go=setup]').textContent(),/RWD.*927/)
 await page.locator('[data-go=ramp]').click()
 await page.waitForFunction(()=>vrake.stats().ready&&vrake.stats().screen==='driving')
 const status=await page.evaluate(()=>{
  const {drivetrain,seed,showcase}=vrake.frame().car
  return {drivetrain,seed,showcase,backend:vrake.stats().render.backend}
 })
 console.log(browser.version(),status)
 assert.equal(status.drivetrain,'rwd')
 assert.equal(status.seed,927)
 assert.equal(status.showcase,true)
 await page.keyboard.down('w')
 await page.waitForFunction(()=>vrake.frame().car.speed>10)
 await shot('ramp')
 await page.waitForFunction(()=>vrake.frame().car.airborne&&vrake.frame().car.p.z< -135)
 await page.keyboard.up('w')
 await shot('air')
 await page.waitForFunction(()=>!vrake.frame().car.airborne)
 await page.waitForTimeout(500)
 await shot('land')
 await page.keyboard.press('Escape')
 await page.locator('[data-title]').waitFor()
 await page.waitForTimeout(500)
 await shot('pause')
 // Offset post on the right. Wait for a real retained strike before pausing.
 await page.goto(new URL('?mode=yard&lane=12',page.url()).href)
 await page.waitForFunction(()=>window.vrake?.stats().ready,null,{timeout:60000})
 await page.keyboard.down('w')
 await page.waitForFunction(()=>vrake.frame().car.dents?.length>0)
 await page.keyboard.up('w')
 await page.waitForTimeout(300)
 await shot('impact')
 if(await page.evaluate(()=>vrake.stats().screen==='driving'))await page.keyboard.press('Escape')
 await page.locator('.vr-report li').first().waitFor()
 await page.waitForTimeout(500)
 await shot('damage')
 const damage=await page.evaluate(()=>{
  const {sections,dents}=vrake.frame().car
  return {tick:vrake.frame().hud.tick,panels:sections.length,damaged:sections.filter(x=>x>0).length,
   dents:dents.length,heading:document.querySelector('.vr-impact p').textContent}
 })
 assert.equal(damage.panels,19)
 assert.equal(await page.locator('.vr-report li').count(),19)
 assert.equal(await page.locator('.vr-report li:not([data-level=""])').count(),damage.damaged)
 assert.match(damage.heading,/Hit from/)
 console.log('Offset contact',damage)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await server?.close()}
