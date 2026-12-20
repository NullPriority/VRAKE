import {launch,system} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'scratch/kit'
await mkdir(dir,{recursive:true})
const {browser,page,failures}=await launch('?kit',1600,950)
try{
 await page.waitForSelector('#assembly')
 const data={system:await system(page),modules:await page.locator('#assembly option').allTextContents(),failures}
 assert(data.modules.length>=10)
 const snap=async name=>{await page.waitForTimeout(800);await page.screenshot({path:dir+'/'+name+'.jpg',quality:94})}
 await snap('built')
 await page.selectOption('#assembly select','2')
 await page.click('#separate')
 await snap('parts')
 await page.click('#plan')
 await snap('plan')
 await page.click('#isometric')
 await page.click('#separate')
 await snap('reassembled')
 await writeFile(dir+'/kit.json',JSON.stringify(data,null,2))
 console.log(data.modules,failures)
 assert.deepEqual(failures,[])
}finally{await browser.close()}
