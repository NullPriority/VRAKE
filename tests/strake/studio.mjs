import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
const output='docs/work/evidence/strake15/final'
await mkdir(output,{recursive:true})
const server=await createServer({
 cacheDir:'node_modules/.vite-strake15',server:{host:'127.0.0.1',port:5342,open:false,hmr:false},
 plugins:[{name:'strake',configureServer(vite){
  vite.middlewares.use('/VRAKE/studio15',(_req,res)=>{
   res.setHeader('Content-Type','text/html')
   res.end('<link rel=icon href=data:,><style>body{margin:0;background:#152236}</style><body></body>')
  })
 }}]
})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
 const p=await browser.newPage({viewport:{width:1280,height:760}})
 p.on('console',m=>console.log(m.text().slice(0,170)))
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:5342/VRAKE/studio15')
 await p.exposeFunction('snap',name=>p.screenshot({path:output+'/'+name+'.jpg',quality:95}).then(()=>{}))
 await p.evaluate(async()=>{
  const T=await import('/VRAKE/node_modules/.vite-strake15/deps/three_webgpu.js')
  const {stock}=await import('/VRAKE/src/garage/build.ts')
  const {createSedan}=await import('/VRAKE/src/art/vehicles/index.ts')
  const r=new T.WebGPURenderer({antialias:true})
  r.setSize(1280,760)
  r.shadowMap.enabled=true
  r.shadowMap.type=T.PCFShadowMap
  document.body.append(r.domElement)
  await r.init()
  if(!r.backend.isWebGPUBackend)throw Error('WebGPU required')
  const scene=new T.Scene()
  scene.background=new T.Color(0x142338)
  scene.fog=new T.Fog(0x142338,9,18)
  const camera=new T.PerspectiveCamera(27.8,1280/760,.05,60)
  const floor=new T.Mesh(new T.PlaneGeometry(140,140),new T.MeshStandardNodeMaterial({color:0x546372}))
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
  scene.add(new T.HemisphereLight(0xe4f6ff,0xb08064,1.46))
  for(const [x,y,z,c,t] of [[-4,6,-3,0xffefd2,2.2],[3,3,4,0x8fecff,3.1],[2,4,-3,0xffac82,1.4],[-3,2,4,0xffeddb,1.15]]){
   const light=new T.DirectionalLight(c,t)
   light.position.set(x,y,z);scene.add(light)
   light.castShadow=x===-4
   light.shadow.mapSize.set(2048,2048)
   light.shadow.normalBias=.004
  }
  for(const [i,[bumper,hood,arches,spoiler,wheels,finish,livery,tune,palette]] of [
   [0,0,0,0,0,0,0,0,'294d60 ffdfb4 ffdfb4 ff670b 434047 92897e'],
   [1,1,1,1,1,3,2,-1,'86202e c73b32 f7f2dd ffe885 272132 c6c4bc'],
   [2,3,3,2,4,1,3,1,'00686e ffcc63 ffedc5 ff6136 434047 faf8e8'],
   [3,4,2,3,2,2,4,0,'573798 342851 ffce7f e45ac2 343035 e9ad50'],
   [3,2,2,4,3,0,1,-1,'fca128 30282a 323033 db2a13 322831 995944'],
   [1,0,1,5,1,0,0,0,'e7e4d0 567446 e5f1fc 6a9540 353738 383a4b']
  ].entries()){
   const [main,hoodColor,accent,stripe,trim,rim]=palette.split(' ').map(c=>'#'+c)
   const car=createSedan({...stock,bumper,hood,arches,spoiler,wheels,finish,livery,paint:{main,hood:hoodColor,accent,stripe,trim,rim},tune:{roll:0,tires:tune,height:tune}})
   car.root.position.y=.06*tune
   scene.add(car.root)
   for(const [j,position] of [[-4.72,2.85,-5.27],[-5.04,2.62,4.8]].entries()){
    camera.position.set(...position);camera.lookAt(0,.582,0)
    r.render(scene,camera)
    await window.snap(i+'-'+j)
   }
   if(i===3){
    car.probe(.93);car.door(-1,1)
    camera.position.set(-4.4,2.2,-6);camera.lookAt(0,.68,0)
    r.render(scene,camera)
    await window.snap('probe')
   }
   if([1,2,4,5].includes(i)){
    const close=async (id,loc,at)=>{
     camera.position.set(...loc)
     camera.lookAt(...at)
     r.render(scene,camera)
     await window.snap(id)
    }
    if(i!==5)await close(i+'-intake',[-.94,1.55,-3.4],[0,1.038,-1.6])
    if(i===2)await close('bridge',[-1.9,1.66,3.52],[-.17,1.112,1.993])
    if(i===4)await close('fan',[-2.92,.46,-1.92],[-.867,.36,-1.35])
    if(i===5)await close('number',[-2.29,1.052,-.867],[-.867,.71,-.487])
   }
   let triangles=0
   car.root.traverseVisible(mesh=>{if(mesh.isMesh)triangles+=mesh.geometry.index.count/3})
   console.log(i,triangles)
   car.dispose()
  }
  r.dispose()
 })
}finally{await browser?.close();await server.close()}
