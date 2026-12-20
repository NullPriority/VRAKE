import {lerp,rect,tau,type P} from '../art/vehicles/forge'
import {Coach,ivory,copper,marine,sides,type Face,type Coat} from './coachwork'

function hood(b:Coach,c:Coat,offset:number,width:number,span:number){
 b.skin(c,2,span,(u,v)=>{
  const [x,y,z]=b.hoodPoint(offset+(u-.5)*width,v*span/20)
  return [x,y+.006,z]
 })
}

/** A pier maintenance truck carries a pair of tied-down equipment cases. */
export function cargo(b:Coach){
 const {deck}=b.recipe
 const face=b.endFace(-1)
 for(const s of sides){
  hood(b,'graphite',.5+s*.087,.157,9)
  const at:Face=(u,v,d)=>[s*.337+u,1.376+v,.424+d]
  b.disc('graphite',at,0,0,.083,.014,.05)
  b.disc('amber',at,0,0,.067,.029)
  b.tube('steel',[[s*.589,1.46,.39],[s*.589,1.352,.596],[s*.589,deck,1.034]],.027,6)
  b.tube('steel',[face(s*.338,.235,.059),face(s*.338,.396,.088),face(s*.338,.523,.081)],.026,6)
  b.round('tread',face,s*.619,.426,.235,.048,.034,.016,.071)
  const side=b.flank(s)
  for(let i=0;i<3;i++)b.skin(i===0?ivory:i===1?copper:0xbf351a,4,5,(u,v)=>
   side(.166+.531*v+.147*i+.135*u,.364+.432*v,.014))
  b.skin('trim',1,1,(u,v)=>side(.38+.012*u,.247+.573*v,.009))
 }
 b.tube('steel',[face(-.336,.512,.079),face(.336,.512,.079)],.023,6)
 for(const s of sides){
  const z=s<0?.913:1.438
  const ring=(y:number,inset:number)=>rect(.031,z,1.005-inset,.483-inset,.053).map(([x,d]):P=>[x,deck+y,d])
  b.band(s<0?marine:0x9f502a,ring(-.16,.056),ring(.139,0))
  b.band('graphite',ring(.137,0),ring(.167,0))
  b.band(s<0?0x48a395:copper,ring(.167,0),ring(.196,.05))
  b.cap(s<0?0x48a395:copper,ring(.196,.05))
  const x=.347*s+.031
  b.slab('belt',[x,deck+.198,1.179],[.053,.012,1.001])
  for(const d of sides)b.slab('belt',[x,deck+.02,1.179+.499*d],[.053,.363,.018])
 }
}

/** Harbour route numbers are built from metal strips. */
export function tram(b:Coach){
 for(const s of sides){
  const at=b.endFace(s)
  b.plaque(ivory,at,[[-.688,.925],[.688,.925],[0,.701]],.019,.024)
  b.disc(marine,at,0,.868,.071,.038,.025)
  b.disc('aluminum',at,0,.868,.047,.047)
  const sign:Face=(u,v,d)=>[s*u,b.y-.149+v,s*(2.242+d)]
  b.round(marine,sign,0,0,1.106,.23,.054,.053,.158)
  const letters=[
   [0,0,0,6,3,6,3,3,0,3],[0,6,3,6],[1.5,6,1.5,0],[0,0,3,0],
   [3,6,0,6,0,0,3,0],[0,3,2.5,3],[0,0,0,6,3,6,3,3,0,3],[.8,3,3,0],[0,6,3,6,1,0]]
  letters.forEach((path,i)=>{
   for(let k=0;k<path.length-2;k+=2){
    const [u,v,x,y]=path.slice(k,k+4)
    const offset=[0,1,1,1,2,2,3,3,4.4][i]*.151-.367
    const p=(t:number,h:number)=>sign(offset+lerp(u,x,t)*.026+(v===y?0:h),(lerp(v,y,t)-3)*.024+(v===y?h:0),.056)
    b.skin('cream',1,1,(u,v)=>p(u,lerp(-.011,.011,v)))
   }
  })
  const flank=b.flank(s)
  for(let i=0;i<5;i++)b.skin(marine,1,1,(u,v)=>flank(2.114+u*.238,.493+i*.067+v*.033,.014))
  // A pair of painted waves swept along the lower sill.
  for(const i of [0,1])b.skin(i?ivory:marine,28,1,(u,v)=>
   flank((u-.5)*2.278,.396+.09*Math.sin(u*tau)+.187*u+i*.089+v*(i?.033:.08),.014))
  b.skin(ivory,1,5,(u,v)=>flank(-.794+u*.054,.283+.576*v,.016))
  b.skin(marine,1,5,(u,v)=>flank(-.81+u*.029,.283+.58*v,.019))
 }
}

export function rally(b:Coach){
 const {color}=b.recipe
 for(const s of sides){
  hood(b,ivory,.5+s*.09,.096,8)
  b.slab(color,[s*.127,b.y-.007,.261],[.122,.008,1.117])
  const side=b.flank(s)
  b.disc(marine,side,-.204,.551,.211,.023,.061)
  b.disc(ivory,side,-.204,.551,.19,.031,.021)
  for(const y of [.476,.612]){
   b.disc(marine,side,-.204,y,.079,.036)
   b.disc(ivory,side,-.204,y,.04,.041)
  }
  for(let j=0;j<8;j++)b.skin(marine,1,1,(u,v)=>
   side(.057+(j%4+u)*.114,.391+(Math.floor(j/4)*2+j%2+v)*.064,.012))
  const at=b.endFace(-1)
  b.disc('graphite',at,.285*s,.409,.096,.088,.102)
  b.disc('amber',at,.285*s,.409,.076,.1,.017)
  b.round('graphite',side,s*1.582,.606,.112,.057,.024,.022,.044)
 }
 b.slab(marine,[0,b.y-.047,.952],[1.198,.056,.151])
 b.slab('ruby',[0,b.y-.048,1.031],[.46,.021,.009])
}

export function touring(b:Coach){
 const {deck,color,accent}=b.recipe
 for(const s of sides){
  const side=b.flank(s)
  // Quarter duct on the leading edge of the haunch.
  const duct=[[.514,.581],[.91,.689],[.776,.391],[.614,.428]]
  b.plaque('trim',side,duct.map(([z,y])=>[z,y]),.024,.073)
  for(let i=0;i<3;i++)b.skin('tread',3,1,(u,v)=>side(.557+.19*u+.045*v+.026*i,.559-.043*i+.057*u+.026*v,.056))
  for(let i=0;i<4;i++)b.skin('graphite',3,1,(u,v)=>{
   const [x,y,z]=b.hoodPoint(.5+s*(.066+.128*u),.226+.023*i+.013*v)
   return [x,y+.012,z]
  })
  const plate=(x:number)=>[[1.596,deck],[1.731,deck],[1.97,1.073],[1.799,1.073]].map(([z,y]):P=>[x*s,y,z])
  b.solid('graphite',plate(.486),plate(.531))
  b.slab(accent,[.746*s,1.069,1.876],[.032,.107,.331])
  for(let i=0;i<3;i++)b.slab('rubber',[s*(.152+i*.132),.17,1.992],[.025,.111,.252])
 }
 b.slab(color,[0,1.079,1.883],[1.489,.046,.261])
 b.slab('ruby',[0,1.076,2.017],[.451,.017,.012])
 b.slab(accent,[0,.162,-2.052],[1.568,.047,.227])
}

/** A shortboard follows the wagon's two roof rails. The rolled oval rails,
 * carrier pads and woven straps all stay below the same box roof. */
export function surf(b:Coach){
 for(const s of sides){
  const side=b.flank(s)
  b.skin(0x794129,18,4,(u,v)=>side(-.998+1.947*u,.432+.242*v,.011))
  for(let i=0;i<4;i++)b.skin(i%2?0xc98951:0xaf623d,18,2,(u,v)=>side(-.991+1.929*u,.437+.059*i+.051*v,.015))
  for(const y of [.423,.676])b.skin(ivory,18,1,(u,v)=>side(-1+1.959*u,y+.017*v,.019))
  for(const z of [-.02,1.188])b.tube('graphite',[[s*.486,b.y-.033,z],[s*.486,b.y+.038,z],[0,b.y+.038,z]],.025,6)
 }
 const outline=(u:number,v:number):P=>{
  const a=tau*u,r=Math.sin(Math.PI*v)
  return [.276*r*Math.cos(a),b.y+.092-.026*Math.cos(Math.PI*v)+.025*r*Math.sin(a)**4,.55+1.411*r*Math.sin(a)]
 }
 b.skin(ivory,22,6,outline)
 b.skin(0xe43d1c,22,2,(u,v)=>{const [x,y,z]=outline(u,.341+.308*v);return [x*1.013,y,z]})
 for(const z of [-.02,1.188]){
  b.slab('soft',[0,b.y+.123,z],[.506,.009,.049])
  for(const s of sides)b.slab('soft',[s*.249,b.y+.088,z],[.017,.078,.05])
 }
}
