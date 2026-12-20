import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import {build,preview} from 'vite'
import {resolve} from 'node:path'
const dir='docs/work/evidence/integration/r20/lookout'
await mkdir(dir,{recursive:true})
const config={configFile:false,base:'/VRAKE/',publicDir:false,cacheDir:'scratch/r20/inspection-cache',build:{outDir:'scratch/r20/inspection',rollupOptions:{input:resolve('tests/plateau20/lookout.html')}},preview:{host:'127.0.0.1',port:8871,strictPort:true}}
await build(config)
const server=await preview(config)
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1060,height:648}})
 p.on('pageerror',e=>console.error(e))
 await p.goto('http://127.0.0.1:8871/VRAKE/tests/plateau20/lookout.html',{timeout:100000})
 await p.waitForFunction(()=>!!window.lookout,null,{timeout:90000})
 for(let i=0;i<4;i++){
  await p.evaluate(n=>window.lookout(n),i)
  await p.waitForTimeout(450)
  await p.screenshot({path:dir+'/'+i+'.jpg',quality:93,timeout:60000})
 }
}finally{await browser.close();await server.close()}
