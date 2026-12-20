import {mkdir,writeFile} from 'node:fs/promises'
import {launch,system} from '../../tools/browser.mjs'
const dir=process.argv[2]??'docs/work/evidence/traffic/review'
const {browser,page,failures}=await launch('tests/traffic/review.html',1232,768)
try{
 await page.waitForFunction(()=>typeof window.show==='function',null,{timeout:14000})
 await mkdir(dir,{recursive:true})
 const facts={system:await system(page),failures,views:[]}
 for(const i of [0,1,2])for(const k of [-1,1]){
  const info=await page.evaluate(([i,k])=>window.show(i,k),[i,k])
  facts.views.push(info)
  await page.waitForTimeout(170)
  await page.screenshot({path:dir+'/traffic'+i+(k===1?'-rear':'-front')+'.jpg',quality:94})
 }
 await writeFile(dir+'/facts.json',JSON.stringify(facts,null,2)+'\n')
 console.log(facts.views,failures)
}finally{await browser.close()}
