import {launch,system} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const dir=process.argv[2]||'scratch/check'
await mkdir(dir,{recursive:true})
const {page,browser,assets,failures}=await launch()
try{
 const run={system:await system(page),assets,failures}
 const shot=async key=>{
  await page.waitForTimeout(720)
  run[key]={stats:await page.evaluate(()=>window.vrake.stats()),f:await page.evaluate(()=>window.vrake.frame())}
  await page.screenshot({path:dir+'/'+key+'.jpg',quality:91})
  console.log(key,run[key].stats.screen,run[key].stats.render.frame,run[key].stats.panel)
 }
 await page.waitForFunction(()=>window.vrake?.stats().ready)
 await shot('title')
 await page.keyboard.press('F2')
 await shot('graphics')
 await page.keyboard.press('Escape')
 for(const mode of ['fare','descent']){
  await page.locator('[data-play="'+mode+'"]').click()
  await page.waitForFunction(m=>window.vrake?.frame()?.mode===m&&window.vrake.frame().hud.tick>66,mode)
  await shot(mode)
  await page.keyboard.down('w');await page.waitForTimeout(2300)
  await page.keyboard.up('w')
  await shot(mode+'-drive')
  await page.keyboard.press('Escape')
  await shot(mode+'-pause')
  await page.locator('[data-go=home]').click()
  await page.waitForFunction(()=>window.vrake.stats().ready&&window.vrake.stats().screen==='home')
 }
 await writeFile(dir+'/check.json',JSON.stringify(run,null,2))
}finally{await browser.close()}
