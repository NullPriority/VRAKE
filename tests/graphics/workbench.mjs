import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const dir='docs/work/evidence/graphics/workbench'
await mkdir(dir,{recursive:true})
const server=process.env.VRAKE_URL?null:await createServer({server:{port:5158,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
if(server){await server.listen();process.env.VRAKE_URL='http://127.0.0.1:5158/VRAKE/'}
const {launch,system}=await import('../../tools/browser.mjs')
const {browser,page,failures}=await launch('',1440,900)
const get=()=>page.evaluate(()=>window.vrake.stats())
const frame=()=>page.evaluate(()=>window.vrake.frame())
const press=async key=>{await page.keyboard.press(key);await page.waitForTimeout(90)}
const op=async what=>{await page.locator('[data-op="'+what+'"]').click();await page.waitForTimeout(140)}
const snap=async name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:92})
const fps=async duration=>page.evaluate(ms=>new Promise(resolve=>{
 const results=[];const start=performance.now();let last=start
 function sample(now){
  if(now>last)results.push(now-last)
  last=now
  if(now-start<ms)requestAnimationFrame(sample)
  else{
   results.sort((a,b)=>a-b)
   const q=p=>Math.round(results[Math.floor(p*(results.length-1))]*100)/100
   resolve({frames:results.length,p50ms:q(.5),p95ms:q(.95),p99ms:q(.99),maxMs:q(1)})
  }
 }
 requestAnimationFrame(sample)
}),duration)
const report={hardware:'Windows / RTX 4090 / Chrome via Playwright',viewport:[1440,900],failures}
try{
 await page.waitForFunction(()=>window.vrake?.stats().render.frame>=25)
 report.system=await system(page);report.chrome=browser.version()
 await page.waitForTimeout(1700)
 await snap('home')
 report.closed=await fps(1100)
 await press('F2')
 assert.equal((await get()).panel,true)
 assert.equal((await get()).render.preset,'Tidebreak Daylight')
 report.before=(await get()).render
 await snap('daylight')
 report.open=await fps(1100)
 const p=page.locator('[data-key=exposure]')
 const target=await p.boundingBox()
 assert.ok(target)
 const x=target.x+target.width*.54,y=target.y+target.height*.5
 const drag=fps(1350)
 await page.mouse.move(x,y);await page.mouse.down()
 for(let i=0;i<48;i++){await page.mouse.move(x+63*(i/47),y);await page.waitForTimeout(14)}
 await page.mouse.up()
 report.drag=await drag
 report.edited=(await get()).render
 assert.ok(report.edited.modified)
 await snap('modified')
 await op('save');assert.equal((await get()).render.preset,'Local 1')
 const download=page.waitForEvent('download')
 await op('export')
 const filename=await (await download).path()
 await op('default')
 assert.equal((await get()).render.settings.exposure,0)
 const chooser=page.waitForEvent('filechooser');await op('import')
 await (await chooser).setFiles(filename)
 await page.waitForTimeout(120)
 assert.deepEqual((await get()).render.settings,report.edited.settings)
 const bad=page.waitForEvent('filechooser');await op('import')
 await (await bad).setFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"schemaVersion":500,"payload":"bad"}')})
 await page.waitForTimeout(160)
 report.rejected=await page.locator('[data-alert]').innerText()
 assert.match(report.rejected,/Invalid/);assert.deepEqual((await get()).render.settings,report.edited.settings)
 await snap('invalid')
 for(const name of ['Performance','High','Apricot Hour','Tidebreak Daylight']){
  const sample=fps(1200)
  await page.locator('select[aria-label=Preset]').selectOption(name)
  const costs=await sample
  report[name]={costs,render:(await get()).render}
  if(name==='Apricot Hour')await snap('apricot')
 }
 await press('Escape')
 assert.ok(!(await get()).panel)
 await page.locator('[data-play=yard]').click()
 await page.waitForFunction(()=>window.vrake?.frame()?.mode==='yard'&&window.vrake.frame().hud.tick>30)
 await page.keyboard.down('w');await page.waitForTimeout(820)
 await press('F2')
 const paused=await frame()
 await page.keyboard.up('w')
 await page.locator('[data-tab="4"]').click()
 await press('ArrowDown');await press('ArrowRight')
 assert.deepEqual(await frame(),paused)
 report.freeze={tick:paused.hud.tick,tools:paused.car.tools,camera:(await get()).render.settings.fov}
 await snap('camera')
 await press('Escape');await press('Escape')
 assert.equal((await get()).screen,'pause')
 await page.mouse.move(1430,840)
 // Synthetic standard mapping, introduced after actual baseline checks.
 await page.evaluate(()=>{
  const pad={index:2,id:'Synthetic Xbox test',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[null,null,pad]})
  window.testPad=pad
 })
 const tap=async i=>{
  await page.evaluate(i=>{window.testPad.buttons[i]={value:1,pressed:true}},i)
  await page.waitForTimeout(85)
  await page.evaluate(i=>{window.testPad.buttons[i]={value:0,pressed:false}},i)
  await page.waitForTimeout(85)
 }
 await page.waitForTimeout(100)
 await tap(0)
 for(let i=0;i<4;i++)await tap(13)
 await tap(0)
 assert.ok((await get()).panel)
 const tools=(await frame()).car.tools
 const tab=await page.locator('[aria-pressed=true]').innerText()
 await tap(15)
 const group=await page.locator('[aria-pressed=true]').innerText()
 assert.notEqual(group,tab)
 await tap(13);await tap(15)
 report.syntheticPad={tab,group,render:(await get()).render}
 for(let i=0;i<8;i++)await tap(13)
 await tap(0)
 assert.equal((await get()).render.preset,'Local 2')
 report.syntheticPad.saved=true
 await snap('pad')
 await tap(1)
 assert.ok(!(await get()).panel)
 assert.deepEqual((await frame()).car.tools,tools)
 await tap(9)
 assert.equal((await get()).screen,'driving')
 await page.waitForTimeout(180)
 assert.deepEqual((await frame()).car.tools,tools)
 await tap(0)
 assert.ok(!(await frame()).car.tools.kick)
 report.syntheticPad.action=(await frame()).car.tools
 await page.reload({waitUntil:'load'})
 await page.waitForFunction(()=>window.vrake?.stats().render.frame>25)
 await press('F2')
 await page.locator('select[aria-label=Preset]').selectOption('Local 1')
 await page.waitForTimeout(200)
 assert.deepEqual((await get()).render.settings,report.edited.settings)
 report.roundTrip=true
 assert.deepEqual(failures,[])
 report.success=true
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
 console.log({closed:report.closed,open:report.open,drag:report.drag,modified:report.edited?.settings.exposure,freeze:report.freeze,pad:report.syntheticPad?.group,success:report.success})
 await browser.close()
 await server?.close()
}
