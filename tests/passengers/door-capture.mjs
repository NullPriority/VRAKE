import {launch,system} from '../../tools/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const dir='docs/work/evidence/door'
await mkdir(dir,{recursive:true})
const {page,browser,failures}=await launch('tests/passengers/door.html',1280,820)
try{
 await page.waitForFunction(()=>window.fixture?.facts().frame>0,null,{timeout:20000})
 const facts={system:await system(page),failures,frames:[]}
 for(const [title,side,fraction,view] of [
  ['closed',1,0,0],['ajar',1,.53,0],['open',1,1,0],['cabin',1,1,1],['left',-1,1,0],['port',-1,1,1],['reset',1,0,0]
 ]){
  await page.evaluate(([s,f,v])=>window.fixture.show(s,f,v),[side,fraction,view])
  await page.waitForTimeout(170)
  facts.frames.push({title,...await page.evaluate(()=>window.fixture.facts())})
  await page.screenshot({path:dir+'/'+title+'.jpg',quality:93})
 }
 await page.click('#open')
 await page.waitForFunction(()=>window.fixture.facts().fraction===1)
 await page.click('#close')
 await page.waitForFunction(()=>window.fixture.facts().fraction===0)
 facts.end=await page.evaluate(()=>window.fixture.facts())
 await writeFile(dir+'/browser.json',JSON.stringify(facts,null,2)+'\n')
 console.log(facts.frames[0],facts.end,failures)
 assert.equal(failures.length,0)
}finally{await browser.close()}
