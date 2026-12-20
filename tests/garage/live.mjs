import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]?process.argv[2]+'/':'docs/work/evidence/garage15/live/'
await mkdir(dir,{recursive:true})
const server=process.env.VRAKE_URL?null:await createServer({
 cacheDir:'node_modules/.vite-garage-live',
 server:{host:'127.0.0.1',port:5295,open:false,hmr:false}
})
await server?.listen()
const url=process.env.VRAKE_URL??'http://127.0.0.1:5295/VRAKE/'
const report={url,samples:[],errors:[],browser:'Chrome with touch emulation'}
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await browser.newPage({hasTouch:true,viewport:{width:1440,height:810}})
 p.on('pageerror',e=>{console.log(e.message);report.errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,240))})
 const b=id=>p.locator('[data-id="'+id+'"]')
 const ready=()=>p.waitForFunction(()=>window.vrake?.stats()?.ready&&window.vrake.stats().screen==='home',null,{timeout:50000})
 const shoot=async id=>{
  await p.waitForTimeout(1000)
  await p.screenshot({path:dir+id+'.jpg',quality:92})
  const sample=await p.evaluate(()=>{
   const s=window.vrake.stats()
   return {screen:s.screen,driver:s.driver,backend:s.render.backend,overlay:s.overlay,viewport:[innerWidth,innerHeight],stage:document.querySelector('.g15-brand small')?.textContent,
    saved:JSON.parse(localStorage.getItem('vrake.strake.build.1')||'null')}
  })
  report.samples.push({id,...sample});console.log(id,sample.stage,sample.overlay)
  assert.equal(sample.backend,'WebGPU')
  return sample
 }
 await p.goto(url)
 await ready()
 await p.locator('[data-go=garage]').click()
 await shoot('original')
 await b('look4').tap()
 await shoot('night')
 await p.mouse.move(410,255);await p.mouse.down();await p.mouse.move(825,385,{steps:11});await p.mouse.up()
 await shoot('orbit')
 await b('tab1').tap()
 await b('wheels').locator('b i').last().click()
 await b('tab2').tap()
 await b('ink-rim').tap()
 await b('sw16').tap()
 await shoot('rim')
 await b('tab3').tap()
 await b('tires').locator('b i').last().tap()
 await shoot('tires')
 await b('save').click()
 await ready()
 const first=await shoot('applied')
 assert.equal(first.saved.paint.rim,'#ffbd23')
 assert.equal(first.saved.tune.tires,1)
 await p.reload();await ready()
 await p.locator('[data-go=garage]').click()
 await p.setViewportSize({width:390,height:844})
 await b('tab3').tap();await shoot('loaded')
 await b('tuneReset').click()
 await p.keyboard.press('Escape')
 await ready()
 assert.deepEqual((await shoot('cancel')).saved,first.saved)
 assert.deepEqual(report.errors,[])
 report.pass=true
}finally{
 await writeFile(dir+'report.json',JSON.stringify(report,null,2))
 await browser.close();await server?.close()
}
