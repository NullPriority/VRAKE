import * as T from 'three/webgpu'
import {neutral,type ReplyFrame,type Snapshot} from './contracts'
/** Re-simulate from the stock yard, recording every outer tick. No injected poses. */
export async function timeline(ui:HTMLElement,anchor:T.Group,play:(s:Snapshot)=>void){
 const release=new URLSearchParams(location.search).has('loss')
 const list:Snapshot[]=[]
 const aside=ui.querySelector('aside')!
 aside.textContent='Recording 120 Hz Rapier fixture…'
 const worker=new Worker(new URL('./bridge.ts',import.meta.url),{type:'module'})
 const collect=new Promise<void>((resolve,reject)=>{
  worker.onerror=e=>reject(Error(e.message))
  worker.onmessage=({data}:MessageEvent<ReplyFrame>)=>{
   if(data.type==='error'){reject(Error(data.message));return}
   const f=data.frame
   list.push(f)
   if(f.hud.tick>=(release?1120:1530)||f.hud.status!=='driving'){resolve();return}
   const a=neutral()
   if(release){
    if(f.hud.tick<385)a.throttle=1
    else if(f.hud.tick>=480&&f.hud.tick<835)a.brake=1
    else if(f.hud.tick>=835){a.steer=-.71;a.throttle=1}
   }
   else if(f.hud.tick<895)a.throttle=.2
   else if(f.hud.tick<1210)a.brake=1
   else{a.throttle=1;a.steer=-.57}
   worker.postMessage({type:'step',a,count:1})
  }
  worker.postMessage({type:'start',mode:'yard',lane:12})
 })
 try{await collect}catch(e){aside.textContent=String(e);return}finally{worker.terminate()}
 const overlay=new T.Group()
 anchor.children[0].add(overlay)
 const rails:T.LineSegments[]=[], hubs:T.Mesh[]=[]
 const edges=new T.EdgesGeometry(new T.BoxGeometry(.888,.62,1.16))
 for(let i=0;i<4;i++){
  const rail=new T.LineSegments(edges,new T.LineBasicNodeMaterial({color:0x39f2f2,depthTest:false,transparent:true}))
  const hub=new T.Mesh(new T.SphereGeometry(.06),new T.MeshBasicNodeMaterial({color:0xff7a30,depthTest:false,transparent:true}))
  rail.renderOrder=hub.renderOrder=100
  overlay.add(rail,hub)
  rails.push(rail);hubs.push(hub)
 }
 const contact=list.findIndex(f=>f.car.impacts.some(i=>i.id==='pole'))
 const peak=list.reduce((best,f,i)=>((f.car.rails?.[1].compression??0)>(list[best].car.rails?.[1].compression??0))?i:best,0)
 aside.innerHTML='<a href="?workshop" style="font-size:15px;color:white;letter-spacing:0">Studio</a><label><input id="show" type=checkbox checked> Rails & hubs</label><label>Tick <input id="tick" type="range" min="0" value="0" max="'+(list.length-1)+'" style="width:25vw;max-width:25vw"></label><output></output>'
 const slider=ui.querySelector<HTMLInputElement>('#tick')!
 const read=aside.querySelector('output')!
 const show=ui.querySelector<HTMLInputElement>('#show')!
 show.onchange=()=>overlay.visible=show.checked
 const seek=(tick:number)=>{
  const f=list[Math.max(0,Math.min(list.length-1,tick))]
  slider.value=String(f.hud.tick)
  play(f)
  const c=f.car
  c.rails?.forEach((r,i)=>{
   rails[i].position.copy(r.center)
   rails[i].material instanceof T.LineBasicNodeMaterial&&rails[i].material.color.set(r.rest>.03?0xff4111:0x00a5ae)
   hubs[i].position.copy(c.wheels[i].center)
   const m=hubs[i].material as T.MeshBasicNodeMaterial
   m.color.set(c.wheels[i].contact?0x28ff7a:0xff5311)
  })
  read.textContent='FR '+((c.rails?.[1].rest??0)*1000).toFixed(0)+' mm · '+c.speed.toFixed(1)+' m/s · '+c.wheels.filter(w=>w.contact).length+' contacts'
  return f
 }
 slider.oninput=()=>seek(+slider.value)
 const keys=release?{Approach:contact-35,Contact:contact,Peak:peak,Retained:426,Drive:1050}:{Approach:Math.max(0,contact-65),Contact:Math.max(0,contact),Peak:peak,Retained:1100,Drive:1450}
 for(const [key,t] of Object.entries(keys)){
  const b=document.createElement('button')
  b.textContent=release&&key==='Retained'?'Wheel off':key;b.onclick=()=>seek(t);aside.append(b)
 }
 const other=document.createElement('a')
 other.textContent=release?'Mild impact':'Lose wheel'
 other.style.cssText='font-size:14px;border:0;letter-spacing:0;color:white;padding:5px'
 other.href='?workshop&impact&view=impact'+(release?'':'&loss')
 aside.append(other)
 Object.assign(window,{physical:{seek,keys,list}})
 seek(release?keys.Retained:peak)
}
