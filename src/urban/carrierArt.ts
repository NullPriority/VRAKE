import * as T from 'three/webgpu'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Track,Snapshot,V} from '../contracts'
import {bed,transporter} from './carrier'

/** The open upper deck and low cab share the same wheelbase as the contact body.
 * Model parts are baked into a single draw, with no external truck assets. */
export function createCarrierArt(root:T.Group,_track:Track){
 const parts:T.BufferGeometry[]=[]
 const cream=0xffe4ae,amber=0xff8b14,rubber=0x111c27,dark=0x253943,
  alloy=0x759195,brake=0xfb3220,glass=0x134358,cab=0x087677
 function add(mesh:T.BufferGeometry,color:number,x:number,y:number,z:number,pitch=0,yaw=0,roll=0){
  const g=mesh.index?mesh.toNonIndexed():mesh
  if(g!==mesh)mesh.dispose()
  g.deleteAttribute('uv')
  g.rotateZ(roll).rotateX(pitch).rotateY(yaw).translate(x,y,z)
  const t=new T.Color(color)
  const rgb=new Float32Array(g.getAttribute('position').count*3)
  for(let i=0;i<rgb.length;i+=3)t.toArray(rgb,i)
  g.setAttribute('color',new T.BufferAttribute(rgb,3))
  parts.push(g)
 }
 function box(color:number,x:number,y:number,z:number,w:number,h:number,l:number,pitch=0,yaw=0,roll=0){
  const r=Math.min(w,h,l)
  const g=r>=.21?new RoundedBoxGeometry(w,h,l,1,Math.min(.118,r*.23)):new T.BoxGeometry(w,h,l)
  add(g,color,x,y,z,pitch,yaw,roll)
 }
 const R=transporter.radius
 // Cab-over tractor, recessed windows and two-part stainless bumper.
 box(dark,0,.59,-8.52,2.4,.54,6.25)
 box(cab,0,1.12,-10.34,2.86,1.58,2.92)
 box(rubber,0,1.59,-10.8,2.92,.76,2.06)
 box(glass,0,1.62,-11.858,2.66,.63,.07,-.078)
 box(cream,0,2.03,-10.87,2.97,.14,2.3)
 box(cab,0,1.585,-11.92,.056,.67,.064)
 box(cream,0,.5,-11.95,3.02,.28,.28)
 box(rubber,0,.82,-11.84,1.67,.71,.16)
 for(let i=0;i<6;i++)box(alloy,0,.568+i*.102,-11.938,1.57,.027,.034)
 box(cream,0,.91,-11.982,.318,.118,.052)
 box(rubber,0,.31,-11.887,2.92,.089,.22)
 box(dark,0,.495,-12.104,.63,.185,.038)
 box(amber,0,.495,-12.128,.477,.129,.023)
 box(dark,0,1.977,-11.992,2.78,.06,.169)
 for(let j=-2;j<=2;j++)box(amber,j*.528,2.032,-12.025,.109,.088,.073)
 for(const side of [-1,1]){
  box(dark,side*1.11,.85,-11.85,.565,.332,.163)
  box(0x2e3c48,side*1.105,.845,-11.96,.485,.29,.073)
  box(0xfff8cc,side*1.063,.845,-12.005,.387,.186,.04)
  box(rubber,side*.834,.521,-12.082,.15,.368,.133)
  for(let k=0;k<3;k++)box(alloy,side*1.062,.791+.056*k,-12.029,.33,.012,.022)
  box(amber,side*1.323,.845,-11.906,.128,.238,.128)
  box(alloy,side*1.064,1.049,-11.948,.488,.048,.06)
  box(cream,side*1.21,.471,-12.1,.232,.101,.035)
  box(rubber,side*.649,1.442,-11.917,.829,.026,.021,0,0,side*.073)
  box(rubber,side*.792,1.381,-11.915,.049,.208,.02,0,0,-side*.69)
  box(0x4c7792,side*.699,1.793,-11.929,1.054,.115,.022,0,0,.044)
  box(0x82adc3,side*.699,1.852,-11.935,1.054,.016,.022,0,0,.044)
  box(glass,side*1.462,1.577,-10.883,.03,.584,1.495)
  box(0x376078,side*1.487,1.731,-10.883,.016,.148,1.424,-.068)
  box(0x9dbdda,side*1.491,1.534,-11.363,.018,.475,.038,.26)
  box(cream,side*1.44,1.125,-10.615,.064,.082,2.37)
  box(dark,side*1.481,.98,-10.01,.056,.05,.255)
  box(cream,side*1.463,1.622,-10.024,.076,.714,.091)
  box(dark,side*1.436,.737,-9.903,.034,.67,.034)
  box(amber,side*1.466,.971,-11.597,.063,.103,.205)
  box(dark,side*1.415,.446,-9.451,.39,.144,.77)
  for(let j=0;j<5;j++)box(alloy,side*1.422,.907+j*.089,-9.303,.067,.031,.58)
  box(cream,side*1.451,.786,-9.346,.065,.124,.562)
  for(let j=0;j<3;j++)box(dark,side*1.49,.782,-9.22-j*.12,.029,.15,.039,-.28)
  box(dark,side*1.584,1.53,-11.41,.32,.07,.092)
  box(rubber,side*1.73,1.475,-11.43,.074,.348,.21)
  box(alloy,side*1.29,.52,-8.036,.425,.4,1.684)
  for(const d of [7.47,8.48])box(rubber,side*1.3,.521,-d,.446,.42,.061)
  for(const d of [5.95,6.99,10.9]){
   const x=side*1.375
   const cylinder=(r:number,w:number,c:number,shift:number)=>{
    add(new T.CylinderGeometry(r,r,w,24),c,x+side*shift,R,-d,0,0,Math.PI/2)
   }
   cylinder(R,.41,rubber,0)
   cylinder(.27,.035,alloy,.212)
   cylinder(.213,.032,dark,.235)
   cylinder(.139,.05,cream,.253)
   add(new T.TorusGeometry(.379,.037,5,24),0x25353e,x+side*.195,R,-d,0,Math.PI/2)
   add(new T.TorusGeometry(.241,.029,5,24),0xbbc9ca,x+side*.235,R,-d,0,Math.PI/2)
   for(let j=0;j<9;j++){
    const a=Math.PI*(j+.5)/9
    box(d===10.9?0x12565b:alloy,x+side*.162,R+.536*Math.sin(a),-d+.536*Math.cos(a),.226,.071,.207,-a+Math.PI/2)
   }
   for(let j=0;j<7;j++){
    const a=j*Math.PI*2/7
    box(alloy,x+.261*side,R+Math.sin(a)*.179,-d+Math.cos(a)*.179,.037,.046,.046)
   }
  }
  box(dark,side*1.312,.541,-5.414,.54,.68,.042)
  box(brake,side*1.38,.697,-5.365,.289,.123,.075)
  box(amber,side*1.139,.697,-5.365,.14,.122,.075)
  box(cream,side*1.415,1.27,-8.472,.104,.87,.12,.33)
  // Twin hydraulic rams support the rising bed above the rear bogie.
  for(const d of [7.17,8.16]){
   box(0x41596a,side*1.16,.951,-d,.191,.536,.188,-.41)
   box(0xd0dece,side*1.16,1.271,-d-.151,.097,.6,.098,-.41)
  }
  box(0x15232b,side*1.294,.56,-5.813,.159,.14,2.15,.22)
  box(brake,side*1.303,.356,-4.772,.144,.092,.133)
  // Angular pivot cradles run up from the outriggers to the cab visor.
  const pivot=(z:number,y:number,r:number)=>{
   add(new T.CylinderGeometry(r,r,.192,12),0x56616b,side*1.494,y,-z,0,0,Math.PI/2)
   add(new T.CylinderGeometry(r*.6,r*.6,.215,12),0xeeb442,side*1.494,y,-z,0,0,Math.PI/2)
  }
  const link=(d0:number,h0:number,d1:number,h1:number,c:number,g:number)=>{
   box(c,side*1.49,(h0+h1)/2,-(d0+d1)/2,g,g,Math.hypot(h1-h0,d1-d0),Math.atan2(h1-h0,d1-d0))
  }
  link(7.68,.76,9.47,1.824,dark,.148)
  link(8.07,.89,8.74,1.284,amber,.183)
  link(8.82,1.13,9.45,1.83,0x748991,.104)
  link(7.62,1.157,8.83,.84,alloy,.095)
  pivot(7.68,.76,.118);pivot(9.47,1.83,.142);pivot(8.66,1.247,.101)
  link(9.55,1.994,11.59,2.215,0x263844,.124)
  for(const d of [10.02,10.72,11.48])link(d,2.0,d+.17,2.129+.102*(d-10),amber,.077)
  link(4.61,.288,6.03,.775,dark,.12)
  pivot(4.79,.323,.083)
 }
 const along=(p:V,pitch:number,x:number,height:number,f:number)=>({
  x:p.x+x,y:p.y+height*Math.cos(pitch)+f*Math.sin(pitch),z:p.z+height*Math.sin(pitch)-f*Math.cos(pitch)})
 for(const {p,size,pitch} of bed){
  function detail(color:number,x:number,rise:number,f:number,w:number,h:number,length:number,yaw=0){
   const t=along(p,pitch,x,rise,f)
   // Rotate markings in the bed plane before tilting into place.
   if(yaw){
    const geom=new T.BoxGeometry(w,h,length)
    geom.rotateY(yaw);add(geom,color,t.x,t.y,t.z,pitch)
   }else box(color,t.x,t.y,t.z,w,h,length,pitch)
  }
  detail(0x303f49,0,0,0,size.x,size.y,size.z)
  const st=-p.z+size.z*.48
  for(const start of [-.42,0,.42])detail(0x526470,start,.06,0,.035,.016,size.z)
  detail(0x17262d,0,.072,-size.z*.5+.056,3.21,.018,.08)
  if(st>3)for(const t of [-.36,0,.36]){
   detail(dark,0,-.149,t*size.z,3.28,.18,.157)
  }
  for(const side of [-1,1]){
   detail(alloy,side*.87,.062,0,.75,.016,size.z)
   detail(amber,side*1.61,.03,0,.3,.14,size.z)
   detail(rubber,side*1.611,-.05,0,.298,.06,size.z)
   detail(cream,side*1.36,.071,0,.058,.027,size.z)
   if(st>3){
    detail(0x526477,side*1.552,-.161,0,.097,.227,size.z)
    detail(0x202b38,side*1.552,-.246,0,.187,.051,size.z)
   }
   for(let i=-size.z/2+.25;i<size.z/2-.13;i+=.49){
    detail(i<0?dark:rubber,side*1.61,.106,i,.301,.021,.197,side*.26)
    detail(cream,side*1.762,.026,i,.02,.064,.207)
    detail(dark,side*.87,.072,i,.694,.018,.086)
    detail(0x303f49,side*.856,.074,i+.11,.368,.017,.073)
    detail(0xa7b2ae,side*1.337,.093,i,.051,.029,.051)
    if(st>5)detail(rubber,side*.209,.079,i,.303,.025,.067)
   }
   if(st<5||st>11)detail(amber,side*.212,.095,.024,.174,.024,.59,side*.84)
  }
 }
 const geo=mergeGeometries(parts,false)
 for(const part of parts)part.dispose()
 const material=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.64,metalness:.18})
 const truck=new T.Mesh(geo,material)
 truck.name='Tidebreak Recovery · mobile loading bed'
 truck.castShadow=truck.receiveShadow=true
 truck.visible=false
 root.add(truck)
 return {
  update({car}:Snapshot){
   const pose=car.carrier
   truck.visible=!!pose
   if(!pose)return
   truck.position.copy(pose.p)
   truck.quaternion.copy(pose.q)
  },
  dispose(){truck.removeFromParent();geo.dispose();material.dispose()}
 }
}
