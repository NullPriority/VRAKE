import {launch} from '../../tools/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const folder='docs/work/evidence/world/'
await mkdir(folder,{recursive:true})
const info={}
for(const mode of ['descent','fare']){
 const {browser,page}=await launch('tests/world/scene.html?mode='+mode,1152,648)
 try{
   await page.waitForFunction(()=>typeof window.shot==='function')
   for(const s of mode==='fare'?[0]:[18,149,804]){
     info[mode]=await page.evaluate(d=>window.shot(d),s)
     console.log(mode,s,info[mode])
     await page.screenshot({path:folder+mode+s+'.jpg',quality:90})
   }
 }finally{await browser.close()}
}
await writeFile(folder+'geometry.json',JSON.stringify(info,null,2))
