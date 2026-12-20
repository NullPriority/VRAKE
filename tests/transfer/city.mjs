import {createServer} from 'vite'
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import {unpack} from '../../src/tape.ts'
import {Run} from '../../src/run.ts'
const dir=process.argv[2]??'docs/work/evidence/transfer15'
mkdirSync(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:5199,strictPort:true,hmr:false,watch:null},cacheDir:'scratch/transfer-vite'})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:810}})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto('http://127.0.0.1:5199/VRAKE/tests/transfer/city.html')
 await p.waitForFunction(()=>window.failure||window.shoot,null,{timeout:45000})
 const shots={
  carrier:[[1550,'truck-approach'],[1610,'truck'],[1740,'truck-side',[-52,82,-168],[-64,76,-187]],[1840,'air']],
  crossover:[[3230,'viaduct',[-81,115,-317],[-64,48,-400]],[3280,'approach'],[3400,'skyway'],[3550,'flight',[33,53,-401],[-7,42,-424]],[3675,'landing']]
 }
 for(const [id,views] of Object.entries(shots)){
  const tape=JSON.parse(readFileSync('scratch/r15/'+id+'.vrake'))
  const run=await Run.start('fare',0,true,tape.options),inputs=unpack(tape)
  try{
   for(const [tick,name,eye,target] of views){
    while(run.frame.hud.tick<tick&&run.frame.hud.status==='driving')run.step(inputs[run.frame.hud.tick])
    const backend=await p.evaluate(args=>window.shoot(...args),[run.frame,eye,target])
    console.log(backend,name,tick,run.frame.car.p)
    if(backend!=='WebGPU')throw Error(backend)
    await p.waitForTimeout(280)
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
   }
  }finally{run.dispose()}
 }
}finally{await browser.close();await server.close()}
