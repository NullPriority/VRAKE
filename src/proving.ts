import * as T from 'three/webgpu'
import type {Environment} from './assets'
import type {Track,Solid} from './contracts'
import {Batch,paving,generator} from './art/world/kit'
import {city} from './surfaces'
import {facilities} from './proving-art/facilities'
import {Stencils} from './proving-art/stencils'
import {takeoff} from './proving-art/takeoff'
import {apron,offset} from './proving-art/apron'

const hot=0xff5e18,shell=0xc9c1af,white=0xfff1ce,steel=0x859094,ink=0x17232e,black=0x171a20
const H=Math.PI/2

function crashCell(s:Solid,b:Batch,art:Stencils){
 const {x,y,z}=s.p,{x:w,y:h,z:d}=s.size
 const {piece:p}=b.local(s.p)
 const bays=s.id==='pole'?1:6
 const spacing=w/bays
 p(0,0,0,w-.08,h-.04,d-.045,ink)
 p(0,-h*.5+.06,0,w,.12,d,steel)
 p(0,h*.5-.07,0,w,.14,d,hot)
 for(let i=0;i<bays;i++){
  const mid=spacing*(i+.5)-w*.5
  for(const side of [-1,1]){
   p(mid,0,side*(d*.5-.075),spacing-.065,h-.3,.144,ink)
   for(const edge of [-1,1])p(mid+edge*(spacing*.5-.065),0,side*(d*.5-.045),.091,h-.3,.096,steel)
   art.wall('target',x+mid,y+.11,z+side*(d/2+.005),spacing-.16,1.17,side===1?0:Math.PI)
   for(const j of [-1,1]){
    p(mid,j*.95,side*(d/2-.021),spacing-.14,.08,.05,hot)
    for(const dir of [-1,1])
     p(mid+dir*.41,j*.79,side*(d/2-.013),.052,.067,.071,steel,0,H,0,'barrel')
   }
  }
 }
 for(const side of [-1,1]){
  for(let i=0;i<5;i++){
   p(side*(w*.5-.006),.41*i-.81,0,.028,.365,d-.11,black)
   for(const j of [-1,1])p(side*(w*.5+.011),.41*i-.81,j*.46,.018,.245,.053,steel)
  }
  art.wall('#'+(bays===1?'04':'05'),x+side*(w*.5+.014),y,z,.81,.48,H*side)
  art.wall('stripe',x+side*(w*.5+.014),y+.84,z,d-.12,.33,H*side)
  art.wall('stripe',x+side*(w*.5+.014),y-.84,z,d-.12,.33,H*side)
 }
 // Instrument survey box aligned to the actual collision face.
 for(const direction of [-1,1]){
  art.road('orange',x+direction*(w/2+.38),z,.09,d+1.1)
  art.road('orange',x,z+direction*(d/2+.55),w+.8,.09)
 }
}
function boundary(s:Solid,b:Batch,art:Stencils){
 const side=/^(edge|upper|lower)/.test(s.id),dir=side?s.p.x>0?1:-1:s.p.z<0?1:-1
 const length=side?s.size.z:s.size.x,count=Math.round(length/6),step=length/count
 const yaw=side?-H*dir:dir>0?Math.PI:0
 const {piece:p,at}=b.local(s.p,yaw)
 const half=(side?s.size.x:s.size.z)/2
 const h=s.size.y*.5
 p(0,0,-.04,length,2*h,2*half-.09,ink)
 for(let i=0;i<count;i++){
  const x=(i+.5)*step-length*.5
  const surface=at(x,.14,half+.014)
  p(x,-.06,.02,step-.038,2*h-.2,2*half-.06,i%3===0?0xbfb9ac:shell)
  p(x,-h+.17,half-.038,step-.03,.31,.08,ink)
  p(x,h-.12,half-.07,step-.036,.23,.135,i%4<2?hot:white)
  if(i%4===2)art.wall('#TIDEBREAK',surface.x,surface.y,surface.z,step-.15,.92,-yaw+Math.PI)
  if(!side&&i%4!==2)art.wall('stripe',surface.x,surface.y,surface.z,step-.15,.92,-yaw+Math.PI)
  p(x+step*.5,.13,0,.12,1.71,half*1.82,steel)
  for(const sign of [-1,1]){
   p(x+sign*(step/2-.24),.61,half-.01,.18,.1,.046,white)
   p(x+sign*(step/2-.31),-.49,half-.04,.13,.13,.073,steel)
  }
 }
 // Taller catch fence is outside the physical barrier.
 for(let i=0;i<=count;i++)p(i*step-length*.5,1.46,-.42,.077,1.71,.082,ink)
 for(let j=0;j<4;j++)p(0,1.17+.37*j,-.41,length,.04,.036,ink)
}

function markings(st:Stencils){
 const r=generator(8894)
 for(let i=-2;i<=2;i++){
  const x=i*12
  const stencil=['+KERB','+BUMP','+LAUNCH','!OFFSET','!CRASH'][i+2]
  const tape=i>0?'orange':'light'
  for(const dir of [-1,1]){
   st.road(tape,x+dir*3.64,-1,.14,9.1)
   st.road(tape,x+dir*3.29,3.5,.72,.16)
   st.road(tape,x+dir*3.29,-5.5,.72,.16)
   st.road(tape,x+dir*3.64,-10,.14,4.4)
  }
  st.road(tape,x,-5.5,7.41,.16)
  st.road(stencil,x,-16.9,6.74,4.9)
  for(const z of [-21.7,-24])st.road(i>0?'!arrow':'+arrow',x,z,2.6,1.76)
 }
 for(const sign of [-1,1]){
  for(const x of [6,18,30]){
   for(let j=0;j<53;j++)st.road('light',x*sign,28-6*j,.133,2.34)
  }
  st.road('light',sign*4.35,-49.5,.19,53)
  st.road('orange',sign*4.65,-49.5,.125,53)
  st.road('light',sign*5.5,-196,.2,171)
  st.road('orange',sign*5.88,-196,.14,171)
  st.road('orange',sign*42,-125,.22,325)
  st.road('light',sign*43,-125,.12,325)
  for(let j=0;j<80;j++){
   st.road('light',sign*45.5,32-j*4,.16,5.65,.009,.61*sign)
   st.road(j%5===0?'orange':'light',sign*38,32-j*4,j%5===0?7.3:2.8,.17)
  }
  for(let j=0;j<25;j++)st.road('light',sign*4.86,-114-6.8*j,.55,1.97)
  for(let j=0;j<13;j++)st.road('orange',sign*4.93,-51.3-j*1.98,.17,1.12,.01,sign*.53)
  for(let j=0;j<11;j++)st.road('orange',sign*3.14,-198-3.9*j,3.18,.4)
 }
 // Braking scales mark actual metres remaining to the end stop.
 for(const [z,t] of [[-189,'+100'],[-239,'+50'],[-264,'+25']] as const){
  for(const dir of [-1,1])st.road(t,dir*8.3,z,3.4,5.6)
  st.road('light',0,z+.91,10.81,.25)
 }
 st.road('!BRAKE',0,-211,5.18,4.68)
 for(let j=0;j<4;j++)st.road('+arrow',0,-60-j*3.45,4.12,2.32)
 for(let j=0;j<6;j++)st.road('orange',0,-267-3.5*j,11.41,.39+r()*.72)
 for(let i=0;i<8;i++)st.road(i%2?'orange':'light',-24.8,-27.83-i*.611,.59,.592,.115)
}
export function proving(track:Track):Environment{
 const root=new T.Group(),b=new Batch(),art=new Stencils()
 const pavement=city()
 root.name='Tidebreak / S4 proving ground'
 function deck(s:Solid){
  const {x:w,y:h,z:d}=s.size,top=h*.5
  const geom=new T.PlaneGeometry(w,d)
  geom.rotateX(-H).translate(0,top,0)
  const pos=geom.getAttribute('position'),uv=geom.getAttribute('uv')
  geom.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.count*3).fill(1),3))
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)+s.p.x,-pos.getZ(i)-s.p.z)
  const plane=new T.Mesh(geom,pavement)
  plane.position.copy(s.p);plane.quaternion.copy(s.q)
  plane.name='Yard / '+s.id;plane.receiveShadow=true
  root.add(plane)
  if(s.id==='testbed'||s.id==='landing')return
  const pitch=2*Math.atan2(s.q.x,s.q.w)
  const {piece:p,at}=b.local(s.p,0,pitch)
  p(0,-.009,0,w,h-.018,d,ink)
  for(const dir of [-1,1]){
   p(dir*(w/2-.13),top+.005,0,.26,.01,d,hot)
   p(dir*(w/2-.39),top+.006,0,.11,.012,d,white)
  }
  if(s.id!=='curb')art.face('+arrow',(u,f)=>at(u*2.92,top+.011,f*1.49))
 }
 const launch=track.solids.filter(s=>s.id.startsWith('launch'))
 const landing=track.solids.find(s=>s.id==='landing')
 const block=track.solids.find(s=>s.id==='catch')
 takeoff(root,launch,art,block,landing)
 for(const s of track.solids){
  if(s.id.startsWith('launch'))continue
  if(s.kind==='road')deck(s)
  else if(s.id==='catch')offset(s,b,art,root)
  else if(s.id==='crash'||s.id==='pole')crashCell(s,b,art)
  else boundary(s,b,art)
 }
 if(track.showcase&&landing&&block)apron(track.solids.find(s=>s.id==='testbed')!,landing,block,b,art)
 else markings(art)
 facilities(root,b,art,landing)
 art.add(root)
 const hardware=new T.MeshStandardNodeMaterial({map:paving(),vertexColors:true,roughness:.64,metalness:.19})
 root.add(b.mesh('Proving ground / structures',hardware,true))
 return {root,apply(){},dispose(){
  root.removeFromParent()
  const materials=new Set<T.MeshStandardNodeMaterial>()
  root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();materials.add(o.material)}})
  for(const m of materials){
   m.map?.dispose();m.alphaMap?.dispose();m.normalMap?.dispose();m.roughnessMap?.dispose();m.dispose()
  }
 }}
}
