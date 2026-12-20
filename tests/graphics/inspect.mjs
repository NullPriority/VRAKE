import {launch} from '../../tools/browser.mjs'
import {mkdir} from 'node:fs/promises'
const dir='docs/work/evidence/graphics/check'
await mkdir(dir,{recursive:true})
const w=Number(process.argv[2]||1440),h=Number(process.argv[3]||900)
const {browser,page,failures}=await launch('',w,h)
try{
 await page.waitForFunction(()=>window.vrake?.stats().render.frame>=10,null,{timeout:12000})
 await page.waitForTimeout(600)
 const snap=async(name)=>page.screenshot({path:dir+'/'+name+'-'+w+'.jpg',quality:92})
 console.log(await page.evaluate(()=>[document.body.innerText,window.vrake.stats()]))
 await snap('menu')
 if(!process.argv[4]){
  await page.keyboard.press('F2')
  await page.waitForTimeout(400)
  await snap('F2')
  await page.keyboard.press('F2')
  await page.locator('[data-play=descent]').click()
  await page.waitForFunction(()=>window.vrake.stats().screen==='driving'&&window.vrake.frame()?.hud.tick>45)
  await page.keyboard.down('w');await page.waitForTimeout(1600)
  await snap('descent')
  await page.keyboard.up('w');await page.keyboard.press('Escape')
  await snap('pause')
  console.log(await page.evaluate(()=>window.vrake.stats()))
 }
 console.log({failures})
}catch(e){console.log(e.message,await page.evaluate(()=>document.body.innerText))}finally{await browser.close()}
