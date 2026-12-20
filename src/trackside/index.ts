import * as T from 'three/webgpu'
import type {Track} from '../contracts'
import {at,type Streets} from '../world/streets'
import {printAtlas,catchNet} from './graphics'
import {Pack} from './mesh'
import {wall,tires,concrete} from './obstacles'
import {chicane,flag,sign,truss} from './signals'

/** Trackside rendering has no authority over collision. Hardware follows
 * the OBB records from the simulation. Signage remains outside the guards. */
export function createTrackside(track:Track):T.Group{
 const t=track as Streets,root=new T.Group()
 root.name='Tidebreak RX · course equipment'
 if(track.mode!=='descent')return root
 const sections=new Map<number,Pack>()
 const section=(s:number)=>{
  const i=Math.floor(s/216)
  if(!sections.has(i))sections.set(i,new Pack())
  return sections.get(i)!
 }
 const links=new Map(t.links.map((l,i)=>[l.id,{l,i}]))
 const seen=new Set<string>()
 for(const solid of track.solids)if(solid.kind==='wall'){
  const [family,id,k]=solid.id.split('/')
  if(family==='rail'){
   const match=links.get(id)
   if(!match)throw Error('Rail requires a matching road link: '+solid.id)
   wall(section(match.l.start),solid,match.l,Number(k),match.i)
  }else if(family==='tire'||family==='concrete'){
   const s=Number(id),b=section(s)
   if(family==='tire')tires(b,solid)
   else concrete(b,solid)
   if(s>20&&s<t.finish)chicane(b,t,s)
  }else continue
  seen.add(solid.id)
 }
 const arcs=new Map<string,number[]>()
 for(const l of t.links)if(l.bend){
  const key=l.id.split('.')[0]
  if(!arcs.has(key))arcs.set(key,[l.start,l.start,Math.sign(l.bend)])
  arcs.get(key)![1]=l.start+l.length
 }
 const clear=(s:number)=>s<700||s>830
 let lastEnd=0
 for(const [s,end,direction] of arcs.values()){
  const length=end-s
  const count=Math.max(3,Math.floor(length/10))
  for(let i=0;i<count;i++){
   const station=s+length*(i+.36)/count
   if(clear(station))sign(section(station),t,station,-direction,direction>0?'right':'left')
  }
  for(const remaining of [100,50]){
   const pos=s-remaining
   if(pos>34&&pos>lastEnd+4&&clear(pos)&&!at(t,pos).l.bend)sign(section(pos),t,pos,-direction,remaining===100?'brake100':'brake50')
  }
  lastEnd=end
 }
 for(const station of [38,t.finish])truss(section(station),t,station,station===t.finish)
 for(const station of [8,27,66,98,315,426,572,672,852,1034,1206,1456,1484,1506]){
  const a=at(t,station)
  if(a.l.bend)continue
  for(const k of [-1,1])flag(section(station),t,station,k,station%3===0?'flag3':k>0?'flag2':'flag')
 }
 const metal=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.46,metalness:.39})
 const rubber=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.765,metalness:.055,side:T.DoubleSide})
 const print=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.706,metalness:.05,side:T.DoubleSide})
 const net=new T.MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.68,depthWrite:false,forceSinglePass:true})
 if(typeof document!=='undefined'){print.map=printAtlas();net.map=catchNet()}
 for(const [n,b] of sections){
  root.add(b.metal.mesh('Truss and iron '+n,metal))
  b.rubber.append(root,rubber,'Rubber and cladding '+n)
  b.signs.append(root,print,'Enamel and twill '+n)
  b.wire.append(root,net,'Catch mesh '+n,false)
 }
 root.userData.wallIds=[...seen]
 return root
}
