import type {Track,Rules,Solid,HUD} from './contracts'
/** Distances in metres. + pitch lifts the -Z end. Render and contact use the same OBB records. */
export function createYard(showcase=false):Track{
 const solids:Solid[]=[]
 const box=(id:string,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,kind:Solid['kind']='road')=>{
  solids.push({id,p:{x,y,z},q:{x:Math.sin(angle/2),y:0,z:0,w:Math.cos(angle/2)},size:{x:w,y:h,z:d},kind})
 }
 let height=0
 const ramp=(id:string,x:number,z:number,w:number,length:number,slope:number)=>{
  const a=Math.atan(slope),t=.22
  box(id,x,height+length*slope*.5-t*Math.cos(a),z-length*.5-t*Math.sin(a),w,2*t,length/Math.cos(a)+.005,a)
  height+=length*slope
 }
 if(showcase){
  box('testbed',0,-.5,-47,96,1,174)
  box('landing',0,-9.5,-282,96,1,300)
  const grades=[.024,.062,.096,.134,.176,.217,.26,.303,.344,.382,.414,.437]
  grades.forEach((s,i)=>ramp('launch'+i,0,-86-4*i,15,4,s))
  // Replaceable concrete pad, just beneath the descending right-front corner.
  box('catch',.877,-9+2.931/2,-227.068,1.849,2.931,2.192,0,'wall')
  for(const sign of [-1,1]){
   box('upper'+sign,sign*48,.8,-47,.45,1.6,174,0,'wall')
   box('lower'+sign,sign*48,-8.2,-282,.45,1.6,300,0,'wall')
  }
  box('stop',0,-8,-431,96,2,.75,0,'wall')
  return {mode:'yard',showcase:true,solids,spawn:{p:{x:0,y:.04,z:0},q:{x:0,y:0,z:0,w:1}}}
 }
 box('testbed',0,-.5,-125,100,1,330)
 for(const side of [-1,1]){
  box('edge'+side,side*49.9,1,-125,.4,2,330,0,'wall')
  box('end'+side,0,1,-125+side*164.8,100,2,.4,0,'wall')
 }
 for(const [i,s] of [.06,.13,.21,.28].entries()) ramp('launch'+i,0,-78-6*i,12,6,s)
 height=0
 for(const [i,s] of [.045,.08,0,-.08,-.045].entries()) ramp('bump'+i,-12,-35-2*i,7,2,s)
 box('curb',-24.8,.055,-30,.6,.11,5)
 box('pole',12.85,1.2,-38,1.3,2.4,1.2,0,'wall')
 box('crash',24,1.2,-91,8,2.4,1.2,0,'wall')
 return {mode:'yard',solids,spawn:{p:{x:0,y:.04,z:0},q:{x:0,y:0,z:0,w:1}}}
}
export function yardRules(): Rules {
 const hud:HUD={tick:0,limit:0,status:'driving',message:'Proving ground',score:0,pending:0,targets:[],progress:0,dwell:0,fareTicks:0,recovery:0}
 return {initial:()=>({...hud}),traffic:()=>[],advance(car){
  hud.tick++
  if(car.wreck) hud.status='wrecked'
  hud.message=car.airborne?'A / D   Roll   ·   3   Trim':car.showcase?(car.p.z>-134?'Launch ramp':'Runout'):car.p.z>-78?'Jump ahead   ·   Crash lane right':'Brake before the barrier'
  return {hud:{...hud}}
 }}
}

