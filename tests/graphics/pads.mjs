import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
const dir='docs/work/evidence/graphics/controller'
await mkdir(dir,{recursive:true})
const server=process.env.VRAKE_URL?null:await createServer({cacheDir:'node_modules/.vite-controller',optimizeDeps:{include:['three/webgpu','three/tsl','three/addons/tsl/display/BloomNode.js','tweakpane','@dimforge/rapier3d-deterministic-compat']},server:{port:5162,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
if(server){await server.listen();process.env.VRAKE_URL='http://127.0.0.1:5162/VRAKE/'}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const report={scope:'Synthetic Gamepad API. No physical device actions.',browser:browser.version(),errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
await page.addInitScript(()=>{
 const device=(id,index,mapping='standard')=>({id,index,mapping,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))})
 const pads=[device('Synthetic Xbox controller',0),null,device('Synthetic DualSense',2),device('Unmapped USB device',3,'')]
 window.testPads=pads
 Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
})
const read=()=>page.evaluate(()=>window.vrake.stats().render.pad)
const frame=()=>page.evaluate(()=>window.vrake.frame())
const action=async name=>{await page.locator('[data-pad="'+name+'"]').click();await page.waitForTimeout(120)}
try{
 await page.goto(process.env.VRAKE_URL)
 await page.waitForFunction(()=>window.vrake?.stats()?.render?.pad?.profiles===3)
 await page.locator('[data-go="controls"]').click()
 await action('slot');assert.equal((await read()).device,2)
 await page.evaluate(()=>{window.testPads[2].axes[0]=.09})
 await action('rest');assert.ok(Math.abs((await read()).axes[0])<.0001)
 await action('test')
 await page.evaluate(()=>{
  const p=window.testPads[2]
  p.axes=[.68,-.34,-.82,.49]
  p.buttons[7].value=.84;p.buttons[6].value=.22;p.buttons[3].pressed=true;p.buttons[3].value=1
 })
 await page.waitForTimeout(210)
 report.diagnostics=await read()
 await page.screenshot({path:dir+'/live.jpg',quality:92})
 await page.evaluate(()=>{const p=window.testPads[2];p.axes=[.09,0,0,0];p.buttons.forEach(b=>{b.value=0;b.pressed=false})})
 await page.keyboard.press('Escape')
 await action('slot');await action('map')
 await page.screenshot({path:dir+'/map.jpg',quality:92})
 await page.keyboard.press('Escape');await action('slot')
 await page.locator('[data-go="back"]').click()
 await page.locator('[data-play=yard]').click()
 await page.waitForFunction(()=>window.vrake.frame()?.mode==='yard'&&window.vrake.frame()?.hud.tick>24)
 await page.evaluate(()=>{window.testPads[0].buttons[7].value=.87})
 await page.waitForTimeout(970)
 report.running={pad:await read(),car:(await frame()).car}
 assert.ok(report.running.car.speed>3)
 await page.evaluate(()=>{window.testPads[0].connected=false;window.testPads[2].connected=false;window.testPads[3].connected=false})
 await page.waitForTimeout(160)
 report.unplugged=await read();assert.equal(report.unplugged.source,'keyboard')
 await page.evaluate(()=>{const p=window.testPads[0];p.connected=true;p.buttons[0]={pressed:true,value:1}})
 await page.waitForTimeout(160)
 assert.ok(!(await read()).armed&&(await frame()).car.tools.kick)
 await page.evaluate(()=>{const p=window.testPads[0];p.buttons[0]={pressed:false,value:0};p.buttons[7].value=0})
 await page.waitForTimeout(210)
 assert.ok((await read()).armed)
 await page.evaluate(()=>{window.testPads[0].buttons[7].value=.4})
 await page.waitForTimeout(200)
 report.reconnected=await read()
 assert.equal(report.reconnected.source,'pad')
 assert.deepEqual(report.errors,[])
 report.pass=true
}finally{
 console.log(report.pass,report.diagnostics,report.unplugged,report.reconnected,report.errors)
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
 await browser.close();await server?.close()
}
