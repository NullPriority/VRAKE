import {createServer} from 'vite'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'

const dir='docs/work/evidence/graphics/matched'
await mkdir(dir,{recursive:true})
const server=process.env.VRAKE_URL?null:await createServer({server:{port:5159,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
if(server){await server.listen();process.env.VRAKE_URL='http://127.0.0.1:5159/VRAKE/'}
const {launch}=await import('../../tools/browser.mjs')
const {browser,page,failures}=await launch('?mode=yard&lane=12',1440,900)
const get=()=>page.evaluate(()=>window.vrake.stats())
const frame=()=>page.evaluate(()=>window.vrake.frame())
const log={browser:browser.version(),viewport:[1440,900],failures,comparison:[]}
try{
 await page.waitForFunction(()=>window.vrake?.frame()?.hud.tick>=50)
 await page.keyboard.down('w')
 await page.waitForFunction(()=>window.vrake.frame().car.severity>.6)
 await page.keyboard.up('w')
 await page.waitForTimeout(290)
 await page.screenshot({path:dir+'/impact.jpg',quality:93})
 await page.keyboard.down('s');await page.waitForTimeout(1200);await page.keyboard.up('s')
 await page.keyboard.press('Escape')
 await page.waitForTimeout(400)
 assert.equal((await get()).screen,'pause')
 const paused=await frame()
 log.baseline=paused
 log.source=await get()
 assert.ok(paused.car.damage[1]>.6)
 const dl=page.waitForEvent('download')
 await page.keyboard.press('p')
 const r=await dl
 const file=dir+'/pole.vrake'
 await r.saveAs(file)
 assert.equal(JSON.parse(await readFile(file,'utf8')).ticks,paused.hud.tick)
 for(const preset of ['Tidebreak Daylight','Performance','Apricot Hour']){
  await page.keyboard.press('F2')
  await page.locator('select[aria-label=Preset]').selectOption(preset)
  if(preset==='Apricot Hour'){
   await page.locator('[data-tab="0"]').click()
   await page.keyboard.press('ArrowDown')
   await page.keyboard.press('ArrowRight')
  }
  await page.waitForTimeout(300)
  const preflight=await get()
  assert.ok(!preflight.render.pending)
  if(preset==='Apricot Hour')assert.ok(preflight.render.modified)
  await page.locator('[data-op=close]').click()
  assert.equal((await get()).panel,false)
  // The game's drop handler uses the same importer as L, without opening a native picker.
  await page.evaluate(data=>{
   const dt=new DataTransfer()
   dt.items.add(new File([data],'pole.vrake',{type:'application/json'}))
   window.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,cancelable:true}))
  },await readFile(file,'utf8'))
  await page.waitForFunction(()=>window.vrake.stats().screen==='driving'&&window.vrake.stats().playback)
  await page.waitForFunction(()=>window.vrake.stats().screen==='pause')
  const stats=await get(),f=await frame()
  const observation={profile:stats.render.preset,edited:stats.render.modified,tick:f.hud.tick,frameSha256:createHash('sha256').update(JSON.stringify(f)).digest('hex'),frameMs:stats.frameMs,tickMs:stats.tickMs,sparks:stats.render.sparks,settings:stats.render.settings}
  log.comparison.push(observation)
  assert.deepEqual(f,paused)
  assert.equal(stats.render.preset,preset)
 }
 assert.deepEqual(failures,[])
 log.equal=true
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(log,null,2))
 console.log(log.comparison.map(({profile,edited,tick,frameSha256})=>({profile,edited,tick,frameSha256})),log.equal)
 await browser.close()
 await server?.close()
}
