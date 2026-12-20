import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const dir='docs/work/evidence/graphics/traces'
await mkdir(dir,{recursive:true})
const server=process.env.VRAKE_URL?null:await createServer({cacheDir:'node_modules/.vite-fx',optimizeDeps:{include:['three/webgpu','three/tsl','three/addons/tsl/display/BloomNode.js','tweakpane','@dimforge/rapier3d-deterministic-compat']},server:{port:5163,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
if(server){await server.listen();process.env.VRAKE_URL='http://127.0.0.1:5163/VRAKE/'}
const {launch}=await import('../../tools/browser.mjs')
const {browser,page,failures}=await launch('?mode=yard&lane=12',1440,900)
const report={browser:browser.version(),failures}
const snap=async key=>{
 const r=report[key]=await page.evaluate(()=>({frame:window.vrake.frame(),stats:window.vrake.stats(),error:document.querySelector('.vr-fault')?.innerText}))
 console.log(key,r.frame.hud.tick,r.stats.render.traces,r.stats.render.sparks,r.error)
 await page.screenshot({path:dir+'/'+key+'.jpg',quality:93})
 assert.equal(r.error,'')
 return r
}
try{
 const ready=()=>page.waitForFunction(()=>window.vrake?.frame()?.hud.tick>30,null,{timeout:11000})
 await ready()
 await page.keyboard.down('w')
 await page.waitForFunction(()=>window.vrake.frame().car.detached?.length>0,null,{timeout:8500})
 await page.keyboard.up('w');await page.waitForTimeout(125)
 const release=await snap('shed')
 assert.equal(release.stats.render.traces.detachedMask,2)
 assert.ok(release.stats.render.sparks.bursts>0)
 await page.waitForTimeout(450);await snap('loose')
 await page.keyboard.press('r')
 await page.waitForFunction(()=>window.vrake.frame()?.hud.tick<100)
 await page.waitForTimeout(200)
 const reset=await snap('retry')
 assert.equal(reset.stats.render.traces.detachedMask,0)
 await page.goto(process.env.VRAKE_URL+'?mode=yard')
 await ready();await page.keyboard.down('w')
 await page.waitForFunction(()=>window.vrake.frame().car.speed>17)
 await page.keyboard.up('w');await page.keyboard.down('Space');await page.keyboard.down('a')
 await page.waitForTimeout(680)
 const slip=await snap('skid')
 assert.ok(slip.stats.render.traces.total>0&&slip.stats.render.traces.puffs>0)
 await page.keyboard.up('a');await page.keyboard.up('Space')
 await page.waitForTimeout(400);await snap('trail')
 await page.goto(process.env.VRAKE_URL+'?mode=yard&lane=12&camera=side')
 await ready();await page.keyboard.down('w')
 await page.waitForFunction(()=>window.vrake.frame().car.detached?.length>0)
 await snap('contact-side')
 await page.waitForTimeout(440);await snap('loose-side')
 assert.deepEqual(failures,[])
 report.pass=true
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
 await browser.close();await server?.close()
}
