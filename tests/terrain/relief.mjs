import {launch} from '../../tools/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const dir=process.argv[2]||'scratch/terrain'
await mkdir(dir,{recursive:true})
const stream=process.argv[3]==='stream'
const shots=stream?[[0,0],[20,0],[74,0],[120,0],[163,0],[231,0],[276,0]]:[[18,0],[298,0],[483,0],[590,0],[824,0],[1068,0],[1240,0],[1410,0],[1420,58],[738,-64],[186,77]]
const {browser,page,failures}=await launch('tests/terrain/relief.html'+(stream?'?stream':''),1280,720)
try{
 await page.waitForFunction(()=>typeof window.ridge==='function',null,{timeout:30000})
 const frames=[]
 for(const [station,angle] of shots){
  frames.push(await page.evaluate(args=>window.ridge(...args),[station,angle]))
  await page.screenshot({path:dir+'/'+station+'.jpg',quality:92,timeout:12000})
 }
 console.log(frames[0].parts,failures)
 await writeFile(dir+'/views.json',JSON.stringify({frames,failures},null,2))
}finally{await browser.close()}
