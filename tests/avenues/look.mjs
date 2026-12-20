import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const dir='docs/work/evidence/avenues15'+(process.argv[2]?'/'+process.argv[2]:'')
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,strictPort:false,hmr:false},cacheDir:'scratch/avenue-cache',plugins:[{name:'blank',resolveId(id){if(id==='/threewalk.js')return id},load(id){if(id==='/threewalk.js')return "export * from 'three/webgpu'"},configureServer(s){s.middlewares.use('/VRAKE/walk15',(_,r)=>{r.setHeader('content-type','text/html');r.end('<!doctype html><link rel="icon" href="data:,"><body style="margin:0">')})}}]})
await server.listen()
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1500,height:900}})
 p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))})
 await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/VRAKE/walk15')
 const info=await p.evaluate(async()=>{
  const [T,{createDownhill},{createEndlessTrack},{stage,streetPoint,walkDepth},{streetProps},{Scatter}]=await Promise.all(['three/webgpu','/VRAKE/src/art/world/endless.ts','/VRAKE/src/world/index.ts','/VRAKE/src/world/endless.ts','/VRAKE/src/chaos/layout.ts','/VRAKE/src/chaos/scatter.ts'].map(k=>import(k==='three/webgpu'?'/VRAKE/threewalk.js':k)))
  const r=new T.WebGPURenderer({antialias:true})
  await r.init();r.setSize(innerWidth,innerHeight); document.body.append(r.domElement)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,innerWidth/innerHeight,.07,480)
  scene.background=new T.Color(0x8ec9ef);scene.fog=new T.FogExp2(0xbad6ec,.0045)
  const sun=new T.DirectionalLight(0xffe4c1,2.3);sun.position.set(-30,60,50)
  scene.add(sun,new T.HemisphereLight(0xcae3ff,0xffba88,1.65))
  const env=createDownhill(createEndlessTrack())
  scene.add(env.root)
  const leg=stage(0),props=streetProps(0,0,'city',42),fx=new Scatter(scene)
  fx.sync(props,[])
  const shots=[]
  window.shoot=(shot,kind,branch)=>{
    const prop=props.find(p=>!kind||p.kind===kind&&p.id.includes('/'+branch+'/')&&p.z< -60)
    const m=leg.pieces.find(m=>prop.id.startsWith(m.id+'/prop/'))
    const side=m.plaza
    const aim=new T.Vector3(prop.x+side*1.95,prop.y+.66,prop.z)
    const view=new T.Vector3(prop.x+side*2,prop.y+3.8,prop.z+7)
    if(shot==='overview')view.set(prop.x-side*5,prop.y+13.5,prop.z+6.5)
    if(shot==='approach')view.set(prop.x-side*3.2,prop.y+3.7,prop.z+8.9)
    let subject=m
    if(!kind){
     const wall=new Map(leg.solids.filter(s=>s.family==='facade').map(s=>[s.id,s]))
     const mode=shot==='shop'?0:shot==='stoop'?1:shot==='roof'?7:shot==='corner'?4:5
     const b=leg.pieces.find(b=>{
       if(b.plaza!==1||b.station<60||b.station>660||b.widthA<6||!wall.has(b.id+'/facade'))return false
       const n=b.station/6+5+(b.branch==='stunt'?2:0)
       const near=leg.pieces.filter(o=>o.branch===b.branch&&o.plaza===b.plaza&&Math.abs(o.station-b.station)===6&&wall.has(o.id+'/facade')).length
       if(shot==='corner')return near===1
       if(near<2)return false
       if(shot==='roof')return n%3===1
       if(shot==='bay')return n%4===1&&n%5!==0
       return mode===0?n%3===0:n%3===1&&n%8!==4
     })
     if(!b)throw Error('Missing inspection view '+shot)
     subject=b
     const s=wall.get(b.id+'/facade'),top=s.p.y+s.size.y*.5
     const origin=new T.Vector3(s.p.x,(b.a.y+b.b.y)/2,s.p.z)
     const dir=(x,y,z)=>new T.Vector3(z-2.5,y,x).applyQuaternion(s.q).add(origin)
     const y=shot==='roof'?top-origin.y-.35:shot==='bay'?8:2.28
     aim.copy(dir(0,y,0))
     view.copy(dir(shot==='street'?14:2,y+(shot==='roof'?1.2:shot==='street'?2:.4),shot==='street'?-10:shot==='corner'?-8:-5.3))
    }
    camera.position.copy(view)
    camera.lookAt(aim)
    fx.update(1/60,{p:view},[],120)
    window.paint=()=>r.render(scene,camera);if(!shots.length)r.setAnimationLoop(()=>window.paint())
    shots.push({shot,kind,branch:subject.branch,id:kind?prop.id:subject.id,width:walkDepth(subject.widthA)})
    return shots
  }
  return {webgpu:!!r.backend.isWebGPUBackend,props:props.length}
 })
 for(const args of [['overview','hotdog','stunt'],['path','fruit','fast'],['approach','hotdog','stunt'],['shop'],['stoop'],['bay'],['roof'],['corner'],['street']]){
  info.shots=await p.evaluate(a=>window.shoot(...a),args)
  await p.waitForTimeout(350);await p.evaluate(()=>window.paint())
  await p.screenshot({path:dir+'/'+args[0]+'.jpg',quality:91})
 }
 console.log(info)
 await writeFile(dir+'/details.json',JSON.stringify(info,null,2))
}finally{await b.close();await server.close()}
