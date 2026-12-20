import {launch,system} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const dir=process.argv[2]||'scratch/impact'
await mkdir(dir,{recursive:true})
const {browser,page,failures}=await launch('?workshop&impact&view=impact',1440,960)
try{
 await page.waitForFunction(()=>window.physical?.list.length,null,{timeout:20000})
 const keys=await page.evaluate(()=>window.physical.keys)
 const facts={system:await system(page),failures,keys,frames:{}}
 for(const [key,tick] of Object.entries({...keys,Reset:0})){
  const f=await page.evaluate(t=>window.physical.seek(t),tick)
  await page.waitForTimeout(170)
  facts.frames[key]={...f,view:await page.evaluate(()=>window.study.facts())}
  console.log(key,tick,f.car.p,f.car.rails[1].rest,f.car.speed)
  await page.screenshot({path:dir+'/'+key+'.jpg',quality:94})
  if(['Approach','Retained','Drive'].includes(key)){
   await page.uncheck('#show')
   await page.waitForTimeout(120)
   await page.screenshot({path:dir+'/'+key+'-clean.jpg',quality:94})
   await page.check('#show')
  }
 }
 await writeFile(dir+'/impact.json',JSON.stringify(facts,null,2))
}finally{await browser.close()}
