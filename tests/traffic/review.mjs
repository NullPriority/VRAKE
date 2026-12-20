import {mkdir,writeFile} from 'node:fs/promises'
import {launch,system} from '../../tools/browser.mjs'
const dir=process.argv[2]??'docs/work/evidence/fleet-r10'
const {browser,page,failures}=await launch('tests/traffic/review.html',1232,768)
try{
 // Freeze this inspection page while adjacent demos are being edited in Vite.
 await page.routeWebSocket(/.+/,()=>{})
 await page.reload()
 await page.waitForFunction(()=>typeof window.show==='function',null,{timeout:14000})
 await mkdir(dir,{recursive:true})
 const facts={system:await system(page),failures,views:[]}
 for(const i of [0,1,2,3,4])for(const k of [-1,1]){
  const info=await page.evaluate(([i,k])=>window.show(i,k),[i,k])
  facts.views.push(info)
  await page.waitForTimeout(170)
  await page.screenshot({path:dir+'/traffic'+i+(k===1?'-rear':'-front')+'.jpg',quality:94})
 }
 facts.fleet=await page.evaluate(()=>window.loadFleet())
 await page.screenshot({path:dir+'/fleet.jpg',quality:94})
 facts.retirement=await page.evaluate(()=>window.retire())
 if(failures.length||facts.views.some(v=>v.backend!=='WebGPUBackend'))throw Error('WebGPU review failed '+JSON.stringify(failures))
 await writeFile(dir+'/facts.json',JSON.stringify(facts,null,2)+'\n')
 console.log(facts.fleet,facts.retirement,failures)
}finally{await browser.close()}
