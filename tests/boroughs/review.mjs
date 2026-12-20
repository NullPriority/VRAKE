import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const v=await createServer({server:{port:8789,host:'127.0.0.1',hmr:false}})
const out='docs/work/evidence/boroughs15'
const log={errors:[],shots:[],scope:'Static art comparison using game WebGPU renderer and stage geometry, no injected player poses.'}
try{
 await v.listen()
 await mkdir(out,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
 try{
  for(const [theme,index] of [['city',0],['snow',0],['city',2]]){
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   page.on('pageerror',e=>{log.errors.push(e.message);console.error(e.message)})
   page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,175))})
   await page.goto(v.resolvedUrls.local[0]+'tests/boroughs/?theme='+theme+'&index='+index)
   await page.waitForFunction(()=>!!window.shoot,null,{timeout:40000})
   const shots=await page.evaluate(()=>window.sites)
   console.log(theme,index,shots)
   for(const what of index?['wheel']:theme==='city'?['street','clock','market','freight','villa','dome']:['street','resort']){
    const at=shots.indexOf(what)
    if(at<0&&what!=='street')continue
    const backend=await page.evaluate(i=>window.shoot(i),at)
    const name=theme+index+'-'+what
    await page.screenshot({path:out+'/'+name+'.jpg',quality:89})
    log.shots.push({name,backend})
    if(at>=0||theme==='snow'){
     await page.evaluate(i=>window.shoot(i),at<0?-2:at+100)
     await page.screenshot({path:out+'/detail-'+name+'.jpg',quality:91})
     log.shots.push({name:'detail-'+name,backend})
    }
   }
   await page.close()
  }
 }finally{await browser.close()}
}finally{
 await writeFile(out+'/capture.json',JSON.stringify(log,null,2))
 await v.close()
}
