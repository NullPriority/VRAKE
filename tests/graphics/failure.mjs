import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
const dir='docs/work/evidence/graphics/failure'
await mkdir(dir,{recursive:true})
const server=process.env.VRAKE_URL?null:await createServer({server:{port:5161,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
if(server){await server.listen();process.env.VRAKE_URL='http://127.0.0.1:5161/VRAKE/'}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const errors=[]
const report={scope:'Fault injection in isolated browser contexts only. No physical device loss induced.',browser:browser.version(),errors}
try{
 for(const test of ['loss','fallback']){
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.on('pageerror',e=>errors.push({test,message:e.message}))
  await page.addInitScript(mode=>{
   if(mode==='fallback'){
    Object.defineProperty(navigator,'gpu',{value:undefined})
   }else{
    const send=GPUAdapter.prototype.requestDevice
    GPUAdapter.prototype.requestDevice=async function(...args){
     const device=await send.apply(this,args)
     Object.defineProperty(device,'lost',{value:new Promise(resolve=>{
      window.notifyLoss=()=>resolve({reason:'unknown',message:'VRAKE test fault'})
     })})
     window.notifyError=()=>device.dispatchEvent(new GPUUncapturedErrorEvent('uncapturederror',{error:new GPUValidationError('Test validation fault')}))
     return device
    }
   }
  },test)
  await page.goto(process.env.VRAKE_URL)
  await page.waitForFunction(()=>window.vrake?.stats().render.frame>=12,null,{timeout:16000})
  const stats=await page.evaluate(()=>window.vrake.stats())
  report[test]={backend:stats.render.backend,version:stats.version}
  assert.equal(stats.render.backend,test==='loss'?'WebGPU':'WebGL2 fallback')
  if(test==='loss'){
   await page.evaluate(()=>window.notifyError())
   const fault=page.locator('.vr-fault')
   await fault.waitFor({state:'visible'})
   report[test].error=await fault.innerText()
   assert.match(report[test].error,/Graphics error/)
   await page.evaluate(()=>window.notifyLoss())
   report[test].device=await fault.innerText()
   assert.match(report[test].device,/device lost/)
   await page.screenshot({path:dir+'/loss.jpg',quality:88})
  }else{
   await page.keyboard.press('F2')
   await page.waitForTimeout(650)
   await page.screenshot({path:dir+'/fallback.jpg',quality:88})
  }
  await page.close()
 }
 assert.equal(errors.length,0)
 report.success=true
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
 console.log(report)
 await browser.close()
 await server?.close()
}
