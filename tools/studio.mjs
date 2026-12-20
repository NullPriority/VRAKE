import {launch,system} from './browser.mjs'
import {mkdir, writeFile} from 'node:fs/promises'
const dir=process.argv[2]||'scratch/studio'
await mkdir(dir,{recursive:true})
const {browser,page,failures}=await launch('?workshop',1440,960)
try{
 await page.waitForFunction(()=>window.study?.facts().stamp>4,null,{timeout:20000})
 const facts={system:await system(page),failures,frames:{}}
 for (const view of (process.argv.slice(3).length?process.argv.slice(3):['hero','tail','port','stern','profile','right','front','rear','overhead','floor','detail','arch','clay','taxi','probe'])){
  const stamp=await page.evaluate(v=>{window.study.select(['clay','probe','taxi'].includes(v)?'hero':v);return window.study.facts().stamp},view)
  await page.selectOption('#mat',view==='clay'?'Clay':'Paint')
  await page.locator('#cab').setChecked(view==='taxi')
  if(view==='probe')await page.locator('#probe').fill('74')
  await page.waitForFunction(s=>window.study.facts().stamp>s+3,stamp)
  await page.waitForTimeout(150)
  facts.frames[view]=await page.evaluate(()=>window.study.facts())
  await page.screenshot({path:dir+'/'+view+'.jpg',quality:94})
 }
 console.log(Object.keys(facts.frames),facts.frames[Object.keys(facts.frames)[0]].size,failures)
 await writeFile(dir+'/views.json',JSON.stringify(facts,null,2))
}finally{await browser.close()}

