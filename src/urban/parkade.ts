import * as T from 'three/webgpu'
import type {V} from '../contracts'
import type {EndlessStage} from '../world/endless'
import {Batch,generator} from '../art/world/kit'

type Shape='box'|'barrel'
const steel=0x364857,pitchBlack=0x162937,cream=0xede6ce,orange=0xf08537,
 concrete=0xb4aaa0,signal=0x00a59b,taxi=0xf9bf48,galvanized=0x94a0a1
const pi=Math.PI

function canvas(w:number,h:number){
 const sheet=document.createElement('canvas')
 sheet.width=w;sheet.height=h
 return sheet.getContext('2d')!
}
function texture(g:CanvasRenderingContext2D){
 const map=new T.CanvasTexture(g.canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8
 return map
}
function pour(){
 const c=canvas(512,512),rng=generator(131)
 c.fillStyle='#e3dfda';c.fillRect(0,0,512,512)
 for(let i=0;i<4800;i++){
  c.fillStyle=i%3?'#443a3120':'#fff8ed66'
  c.fillRect(rng()*512,rng()*512,1+rng()*5,.4+rng()*2)
 }
 for(let i=0;i<8;i++){
  const y=i*64
  c.fillStyle='#65544829';c.fillRect(0,y,512,1)
  c.fillStyle='#fff3e67a';c.fillRect(0,y+1,512,1)
  for(let j=0;j<8;j++){
   const x=64*j+(i%2)*20
   c.fillStyle='#78645617';c.fillRect(x,y,rng()*17,12+rng()*19)
   c.fillStyle='#71665a66';c.fillRect(x+18,y+27,2.6,2.6)
  }
 }
 const map=texture(c)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(1.5,1.5)
 return map
}
function lettering(title:string,isExit:boolean){
 const c=canvas(1536,224)
 c.fillStyle='#092535';c.fillRect(0,0,1536,224)
 c.fillStyle=isExit?'#008069':'#027591';c.fillRect(7,7,201,210)
 c.fillStyle='#fff7d8'
 c.font='900 177px Arial';c.fillText(isExit?'↑':'P',48,176)
 c.font='900 124px Arial';c.fillText(title,238,156,1030)
 c.fillStyle=isExit?'#95ffb3':'#ffc35b';c.fillRect(1293,10,235,204)
 c.fillStyle='#062134';c.font='900 55px Arial';c.fillText(isExit?'DECK':'LEVEL',1310,77,200)
 c.font='900 100px Arial';c.fillText(isExit?'03':'02',1355,175)
 c.fillStyle='#ffce68';c.fillRect(234,188,1010,7)
 return texture(c)
}
function warning(){
 const c=canvas(1024,108)
 c.fillStyle='#ffbe34';c.fillRect(0,0,1024,108)
 c.fillStyle='#162737'
 for(let x=-50;x<1050;x+=60){
  if(x>100&&x<860)continue
  c.beginPath();c.moveTo(x,0);c.lineTo(x+29,0);c.lineTo(x+76,108);c.lineTo(x+47,108);c.fill()
 }
 c.font='900 69px Arial';c.fillText('CLEARANCE   11′  6″',196,78,620)
 return texture(c)
}

/** All styling is derived from the physical portal columns. Thus lane,
 * entry and corners remain registered when the district mirrors. */
export function parkade(parent:T.Group,s:EndlessStage){
 if(typeof document==='undefined')return
 const f=s.features?.find(o=>o.kind==='roof')
 const pillars=f?.solids?.filter(o=>o.id.includes('/post/'))
 if(!f||!pillars||pillars.length!==22)return
 const shell=new Batch(),detail=new Batch(),lights=new Batch(),metal=new Batch()
 const glow=new T.MeshBasicNodeMaterial({vertexColors:true})
 const cast=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.85,map:pour()})
 const trim=new T.MeshStandardNodeMaterial({vertexColors:true,metalness:.29,roughness:.43})
 const dark=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.62})
 const warn=warning()
 const segment=(obj:T.Object3D,cap?:number)=>{
  obj.userData.station=150;obj.userData.length=169
  if(cap!==undefined)obj.userData.canopy=cap
  parent.add(obj)
 }
 const floorG=canvas(256,128)
 const g=floorG.createRadialGradient(128,64,0,128,64,122)
 g.addColorStop(0,'#00030abd');g.addColorStop(.63,'#00060c9e');g.addColorStop(1,'#00060c00')
 floorG.fillStyle=g;floorG.fillRect(0,0,256,128)
 const shadow=new T.MeshBasicNodeMaterial({map:texture(floorG),transparent:true,depthWrite:false,opacity:.75})
 const cars=f.solids?.filter(o=>o.id.includes('/parked/'))??[]
 for(const car of cars){
  const mesh=new T.Mesh(new T.PlaneGeometry(6.12,4.25),shadow)
  mesh.name='Parkade · contact'
  mesh.position.copy(car.p);mesh.position.y-=car.size.y*.5-.123
  mesh.quaternion.copy(car.q)
  mesh.rotateX(-pi/2)
  mesh.renderOrder=4
  segment(mesh)
 }
 const lampWhite=0xffecad
 for(let i=0;i<11;i++){
  const origin=pillars[i*2]
  const yaw=2*Math.atan2(origin.q.y,origin.q.w)
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  const base={x:origin.p.x+9.78*cos,y:origin.p.y-2.56,z:origin.p.z-9.78*sin}
  const at=(x:number,h:number,z:number):V=>({x:base.x+x*cos-z*sin,y:base.y+h,z:base.z-x*sin-z*cos})
  const cap=new Batch(),lamps=new Batch(),trays=new Batch()
  let portalOffset=0
  const part=(b:Batch,x:number,h:number,z:number,w:number,y:number,d:number,tint:number,roll=0,shape:Shape='box')=>
   b.piece(at(x,h,z+portalOffset),w,y,d,tint,-yaw,0,roll,shape)
  const face=(x:number,h:number,z:number,w:number,y:number,map:T.Texture)=>{
   const m=new T.Mesh(new T.PlaneGeometry(w,y),new T.MeshBasicNodeMaterial({map}))
   m.name='Garage · wayfinding';m.position.copy(at(x,h,z+portalOffset));m.rotation.y=yaw
   segment(m,base.z)
  }
  const end=i===0||i===10
  // Soft shafts of light catch road paint and scuffs on the walking path.
  if(!end&&i%2){
   const c=canvas(192,192)
   const glow=c.createRadialGradient(96,96,8,96,96,94)
   glow.addColorStop(0,'#fffcce4a');glow.addColorStop(.42,'#ffe1a023');glow.addColorStop(1,'#fffbda00')
   c.fillStyle=glow;c.fillRect(0,0,192,192)
   const o=new T.Mesh(new T.PlaneGeometry(17,13),new T.MeshBasicNodeMaterial({map:texture(c),transparent:true,blending:T.AdditiveBlending,opacity:.73,depthWrite:false}))
   o.name='Parkade · pool of light'
   o.position.copy(at(0,.14,0));o.rotation.set(-pi/2,yaw,0,'YXZ')
   segment(o)
  }
  const zone=i<5?signal:orange
  // Continuous upper floor with deep spandrels and a horizontal reveal.
  part(cap,0,5.98,0,22.5,.56,9.4,concrete)
  part(cap,0,5.59,0,21.7,.24,9.6,0x928f89)
  part(cap,0,5.05,0,21.6,.84,1.02,0xc7beb0)
  part(cap,0,4.64,0,21.8,.11,1.13,0x95897e)
  for(const k of [-1,1]){
   part(cap,k*10.8,6.67,0,.72,1.3,9.5,cream)
   part(cap,k*10.85,6.24,0,.87,.26,9.6,zone)
   part(cap,k*10.85,7.34,0,.89,.12,9.6,steel)
   const x=9.78*k
   // Four bevel faces, flared capital, toe guard and a numbered bay band.
   part(shell,x,2.2,0,.89,4.52,.71,cream)
   part(shell,x,2.2,0,.71,4.52,.89,cream)
   part(shell,x,4.2,0,1.22,.82,1.13,concrete)
   part(cap,x,4.52,0,1.94,.57,1.46,0xc2bbb2)
   part(cap,x-k*1.32,4.31,0,2.7,.43,.92,concrete,.34*k)
   part(shell,x,1.76,0,.95,1.35,.95,zone)
   part(shell,x,1.28,0,.98,.15,.97,cream)
   part(shell,x,.42,0,1.1,.87,1.08,slate(i))
   for(const a of [-1,1]){
    part(detail,x+a*.48,.59,-.5,.09,1.25,.088,taxi)
    part(detail,x+a*.48,.35,-.5,.097,.17,.097,pitchBlack)
    part(detail,x+a*.48,.76,-.5,.097,.17,.097,pitchBlack)
   }
   // Layered wall and clerestory. Gaps between precast louvers keep
   // sunlight and the slope outside visible as the car passes.
   part(shell,k*10.49,1.03,0,.4,2.75,8.9,0xa59f97)
   part(shell,k*10.24,1.75,0,.18,.64,8.97,zone)
   part(shell,k*10.24,.47,0,.21,.5,8.96,pitchBlack)
   part(shell,k*10.27,4.54,0,.48,1.1,8.96,concrete)
   for(let j=0;j<4;j++)part(detail,k*10.38,2.55+j*.43,0,.32,.11,8.91,steel)
   // Dual high-output luminaires, supply runs and galvanised cable racks.
   for(const t of [-1,1]){
    const bx=k*(t<0?2.84:6.66)
    part(trays,bx,4.5,0,3.14,.17,.54,pitchBlack)
    for(const j of [-1,1])part(lamps,bx,4.4,j*.116,2.94,.079,.135,lampWhite)
   }
   for(const [j,r] of [.098,.061,.046].entries()){
    const x=k*(1.21+j*.23)
    trays.beam(at(x,4.35,i===0?.2:-4.5),at(x,4.35,i===10?-.2:4.5),r,j===0?0xbf4026:galvanized)
    part(trays,x,4.34,0,r*2.2,r*2.22,.16,pitchBlack)
   }
   for(const j of [-1,1])part(trays,k*5.05+j*.27,4.27,0,.08,.17,8.96,galvanized)
   for(let j=-4;j<=4;j++)part(trays,k*5.05,4.25,j,.54,.06,.12,steel)
   part(trays,k*5.05,4.51,0,.12,.54,.16,galvanized)
   for(const t of [1.5,4.95]){
    part(detail,k*8.78,.15,t,.3,.22,1.63,pitchBlack)
    part(detail,k*8.78,.27,t,.24,.054,1.13,taxi)
   }
   if(end){
    const post=k*4.34
    part(detail,post,.57,0,.53,1.18,.56,steel)
    for(const h of [.25,.67,1.09])part(detail,post,h,0,.56,.135,.61,taxi)
    part(detail,post,1.48,0,.6,.67,.58,0x216576)
    part(detail,post,1.61,-.32,.39,.23,.12,pitchBlack)
    part(lights,post,1.62,-.39,.29,.118,.044,0x37ffe1)
    part(detail,post,1.28,-.328,.27,.055,.12,steel)
    part(detail,post,1.87,0,.66,.088,.65,cream)
    // Massive portal towers around the central clear opening.
    part(shell,k*8.48,3.63,-.8,4.24,7.51,2.75,concrete)
    part(metal,k*8.48,3.72,-2.23,3.65,5.82,.18,steel)
    for(let j=0;j<13;j++)part(detail,k*8.48,1.05+.32*j,-2.36,3.45,.12,.18,galvanized)
    part(detail,k*8.48,5.72,-2.36,3.46,.86,.17,zone)
    part(lights,k*8.48,5.7,-2.46,2.7,.17,.056,0xffea99)
    for(const j of [-1,1]){
     part(detail,k*8.48+j*1.95,3.5,-2.25,.11,6.9,.16,steel)
     part(lights,k*8.48+j*1.82,3.5,-2.26,.082,6.8,.06,0xffeebb)
    }
   }
  }
  if(end){
   // The fascia projects beyond the first slab, viewed from uphill.
   portalOffset=i===0?-2.74:-.3
   part(cap,0,6.26,-1.45,22.44,2.16,2.2,concrete)
   part(trays,0,7.29,-2.57,22.52,.11,.24,orange)
   for(const k of [-1,1]){
    part(cap,k*8.32,3.21,-1.82,4,6.88,1.09,concrete)
    part(trays,k*8.32,2.79,-2.49,3.42,5.27,.23,steel)
    for(let a=0;a<14;a++)part(trays,k*8.32,.43+a*.315,-2.63,3.16,.105,.17,galvanized)
    part(trays,k*8.32,5.98,-2.52,3.64,1.46,.34,zone)
    part(lamps,k*8.32,6.05,-2.71,2.85,.165,.083,0xffe896)
    for(const t of [-1,1]){
     part(lamps,k*8.32+t*1.85,2.6,-2.58,.091,5.23,.09,0xffe896)
     part(trays,k*8.32+t*1.93,2.6,-2.55,.16,5.42,.11,pitchBlack)
    }
    for(let a=0;a<7;a++)part(trays,k*6.33,.16+a*.26,-2.56,.29,.15,.14,a%2?taxi:pitchBlack)
   }
   part(trays,0,7.52,-1.44,22.75,.3,2.7,steel)
   part(trays,0,6.16,-2.59,12.54,2.18,.24,pitchBlack)
   part(trays,0,5.12,-2.63,12.8,.24,.55,zone)
   part(lamps,0,4.99,-2.72,12.72,.076,.14,0xffc75c)
   face(0,6.22,-2.74,12.02,1.79,lettering(i===0?'SUNSET PARKING':'ROOFTOP EXIT',i!==0))
   part(trays,0,4.27,-2.52,6.87,.72,.25,steel)
   face(0,4.27,-2.675,6.72,.667,warn)
   for(const k of [-1,1]){
    part(trays,k*2.8,4.78,-2.52,.04,.52,.05,pitchBlack)
    part(trays,k*4.37,4.28,-2.5,1.22,.75,.29,pitchBlack)
    for(const j of [-1,1])part(lamps,k*4.37+j*.158,4.24,-2.67,.51,.133,.072,0x46ff92,j*.68)
   }
  }
  segment(cap.mesh('Parkade · poured lintels',cast),base.z)
  segment(trays.mesh('Parkade · ceiling mains',trim),base.z)
  segment(lamps.mesh('Parkade · fluorescent strips',glow,false),base.z)
 }
 // A fenced car park roof beyond the exit, with recessed drains, a lift
 // equipment cabinet, wind screens and post shadows stretching into the sky.
 const path=f.guide
 for(let i=12;i<path.length-1;i++){
  const p=path[i],q=path[i+1],direction=Math.sign(p.x-s.pickup.x)
  const x=direction*9.7
  const at=(a:V,h:number,c:number)=>({x:a.x+x+c,y:a.y+h,z:a.z})
  for(const h of [.33,1.03])detail.beam(at(p,h,0),at(q,h,0),.066,galvanized)
  partRoof(at(p,.58,0),.166,1.16,.16,steel)
  if(i%3===0){
   partRoof(at(p,2.65,0),.19,5.3,.2,steel)
   partRoof(at(p,5.26,-direction*.99),2.16,.19,.48,steel)
   partRoof(at(p,5.14,-direction*1.5),1.07,.083,.39,0xffe08e)
  }
  if(i===14||i===17){
   const c=direction*2
   partRoof(at(p,.46,c),2.8,1.06,3,slate(0))
   partRoof(at(p,1.84,c),2.65,1.86,2.7,cream)
   for(let j=0;j<7;j++)partRoof(at(p,1.3+j*.17,c),2.69,.086,2.74,steel)
   partRoof(at(p,2.83,c),2.83,.21,2.86,orange)
  }
 }
 function partRoof(p:V,w:number,h:number,d:number,tint:number){detail.piece(p,w,h,d,tint)}
 segment(shell.mesh('Parkade · concrete',cast))
 segment(detail.mesh('Parkade · guard plates',dark))
 segment(metal.mesh('Parkade · portal louvers',trim))
 segment(lights.mesh('Parkade · markers',glow,false))
}
const slate=(n:number)=>n%2?0x404e57:0x2e434e
