import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
const dir='docs/work/evidence/vertical15/details'
await mkdir(dir,{recursive:true})
const srv=await createServer({cacheDir:'scratch/r15/park-vite',server:{port:8902,host:'127.0.0.1',strictPort:true,hmr:false},logLevel:'error'})
await srv.listen()
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const page=await b.newPage({viewport:{width:1536,height:864}})
page.on('pageerror',e=>console.log(e.message))
try{
 await page.route('**/sky.html',route=>route.fulfill({contentType:'text/html',body:'<script type="module" src="/VRAKE/tests/vertical/frame.ts"></script>'}))
 await page.goto('http://127.0.0.1:8902/VRAKE/sky.html')
 await page.waitForFunction(()=>!!window.inspectDeck,null,{timeout:60000})
 for(const k of ['gate','portal','cabin','bay','ceiling','deck','stairs','switchback','roofAccess','slide','edge','bank','valet']){
  await page.evaluate(k=>window.inspectDeck(k),k)
  await page.waitForTimeout(330)
  await page.screenshot({path:dir+'/'+k+'.jpg',quality:92})
 }
}finally{await b.close();await srv.close()}
