import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const server=await createServer({
 cacheDir:'node_modules/.vite-garage',
 server:{host:'127.0.0.1',port:5293,open:false,hmr:false},
 plugins:[{name:'garage-studio',configureServer(s){
  s.middlewares.use('/VRAKE/fixture.html',(_,r)=>{
   r.setHeader('content-type','text/html')
   r.end('<link rel="icon" href="data:,"><style>body{margin:0;background:#1d3f54;overflow:hidden}</style><body></body>')
  })
 }}]
})
const dir='docs/work/evidence/garage15/'
await mkdir(dir,{recursive:true})
let browser
const report={scope:'WebGPU studio with actual Strake, Adapter, emulated touch, no physical controller.',errors:[],shots:[]}
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
 const p=await browser.newPage({viewport:{width:1440,height:810},hasTouch:true})
 p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
 await p.goto('http://127.0.0.1:5293/VRAKE/fixture.html')
 await p.evaluate(async()=>{
  const T=await import('/VRAKE/node_modules/.vite-garage/deps/three_webgpu.js')
  const {createSedan}=await import('/VRAKE/src/art/vehicles/index.ts')
  const {createGarage}=await import('/VRAKE/src/garage/index.ts')
  const {loadBuild}=await import('/VRAKE/src/garage/build.ts')
  const {Adapter}=await import('/VRAKE/src/input/index.ts')
  await import('/VRAKE/src/ui/hud.css')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,16/9,.03,80)
  const r=new T.WebGPURenderer({antialias:true})
  r.setSize(innerWidth,innerHeight);await r.init()
  if(!r.backend.isWebGPUBackend)throw Error('WebGPU unavailable')
  document.body.append(r.domElement)
  scene.background=new T.Color(0x90aeba)
  scene.add(new T.HemisphereLight(0xfbffff,0xef9d56,1.4))
  for(const [color,pos,gain] of [[0xffeadd,[-5,7,-4],2.6],[0xb0ecff,[1,2,5],1.4],[0xffffff,[0,5,-1],1]]){
   const key=new T.DirectionalLight(color,gain)
   key.position.set(...pos)
   scene.add(key)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(55,55),new T.MeshStandardNodeMaterial({color:0x406879}))
  floor.rotateX(-Math.PI/2);scene.add(floor)
  const grid=new T.GridHelper(54,54,0x85b9c2,0x6494a2)
  grid.position.y=.01;scene.add(grid)
  let car,ui
  const preview=build=>{
   car?.dispose()
   car=createSedan(build)
   car.root.position.y=build.tune.height*.04+build.tune.tires*.02
   scene.add(car.root)
   window.current=build
  }
  window.openShop=()=>{
   const initial=loadBuild();preview(initial)
   ui=createGarage({app:document.body,camera,initial,preview,close(b){window.chosen=b;ui.dispose();ui=undefined},root:()=>car.root})
  }
  window.openShop()
  new Adapter(()=>false,n=>ui?.nav(n)).connect()
  window.nav=n=>ui.nav(n)
  window.addEventListener('resize',()=>r.setSize(innerWidth,innerHeight))
  r.setAnimationLoop(()=>{ui?.update(1/60);r.render(scene,camera)})
 })
 const b=id=>p.locator('[data-id="'+id+'"]')
 const shot=async name=>{
  await p.waitForTimeout(770)
  const state=await p.evaluate(()=>{
   const panel=document.querySelector('.g15-panel'),bounds=panel.getBoundingClientRect()
   return {dims:[innerWidth,innerHeight],current:window.current,width:panel.clientWidth,overflow:panel.scrollWidth-panel.clientWidth,
    footer:document.querySelector('[data-id=save]').getBoundingClientRect().bottom,edge:bounds.right}
  })
  console.log(name,state.dims,state.overflow,state.footer)
  await p.screenshot({path:dir+name+'.jpg',quality:92})
  report.shots.push({name,...state})
  assert(state.footer<=state.dims[1]+.5&&state.edge<=state.dims[0]+.5&&state.overflow<3)
 }
 await shot('stock')
 await b('look3').click()
 await shot('poolside')
 await p.keyboard.press('ArrowRight')
 await b('tab1').click()
 await p.keyboard.press('ArrowDown')
 await p.keyboard.press('ArrowRight')
 assert.equal(await p.evaluate(()=>window.current.bumper),1)
 await b('spoiler').click()
 await shot('spoiler')
 await b('tab2').click()
 await b('ink-rim').click()
 await b('sw17').click()
 await shot('wheels')
 await b('mix').click()
 await p.evaluate(()=>window.nav('left'))
 assert.equal(await p.evaluate(()=>window.current.paint.rim),'#efe144')
 await p.evaluate(()=>window.nav('right'))
 await shot('mixer')
 await b('mix').click()
 await b('tab3').tap()
 for(const k of ['height','roll','tires'])await b(k).locator('b i').last().tap()
 await shot('setup')
 await b('tab0').tap()
 await b('write').tap()
 await b('reset').tap()
 await b('recall').tap()
 await b('save').tap()
 const chosen=await p.evaluate(()=>window.chosen)
 assert.equal(chosen.paint.rim,'#ffe144')
 assert.deepEqual(chosen.tune,{height:1,roll:1,tires:1})
 await p.evaluate(()=>window.openShop())
 assert.deepEqual(await p.evaluate(()=>window.current),chosen)
 await p.setViewportSize({width:390,height:844})
 await b('look2').tap()
 await shot('portrait')
 await p.setViewportSize({width:568,height:320})
 await b('tab2').tap()
 await shot('compact')
 await p.setViewportSize({width:844,height:390})
 await b('tab1').tap()
 await b('hood').tap()
 await shot('mobile')
 await p.keyboard.press('Escape')
 assert.deepEqual(await p.evaluate(()=>window.chosen),chosen)
 assert.deepEqual(report.errors,[])
 report.pass=true
}finally{
 await writeFile(dir+'report.json',JSON.stringify(report,null,2))
 await browser?.close()
 await server.close()
}
