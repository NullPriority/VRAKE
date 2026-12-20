import {HZ,type Car,type Service,type Solid,type V,type POSE} from '../contracts'
import {bays,direction,distance,mix,pickupZone,point,streetHeight,v,waiting} from '../world/streets'
import {forward} from './style'

export const serviceTicks=4*HZ
type Side=-1|1
const zero=v(0,0,0)
const heading=(car:POSE)=>direction(zero,forward(car.q))
export function atPickup(p:V,i:number){
  const b=bays[i],x=Math.abs(b.x-p.x),z=Math.abs(b.z-p.z)
  return Math.abs(b.y-p.y)<.8&&(i%2?z:x)<=pickupZone.halfWidth&&(i%2?x:z)<=pickupZone.halfLength
}

// The same local hinge-side and seat datums as the render rig. Only the
// passenger presentation uses this path; it is never a car transform.
function anchors(car:POSE,side:Side,ground?:number){
  const {x,y,z,w}=car.q
  const u=.388*side,h=.522,d=.677
  const seat=v(
    car.p.x+(1-2*(y*y+z*z))*u+2*(x*y-z*w)*h+2*(x*z+y*w)*d,
    car.p.y+2*(x*y+z*w)*u+(1-2*(x*x+z*z))*h+2*(y*z-x*w)*d,
    car.p.z+2*(x*z-y*w)*u+2*(y*z+x*w)*h+(1-2*(x*x+y*y))*d)
  const door=point(car.p,heading(car),side*1.31,-.973)
  door.y=ground??streetHeight(door.x,door.z)
  return {seat,door}
}
function inSolid(p:V,s:Solid,margin:number) {
  const h=-2*Math.atan2(s.q.y,s.q.w),dx=p.x-s.p.x,dz=p.z-s.p.z
  return Math.abs(dx*Math.cos(h)+dz*Math.sin(h))<s.size.x/2+margin&&
    Math.abs(dx*Math.sin(h)-dz*Math.cos(h))<s.size.z/2+margin
}
function clearPath(car:POSE,path:V[],objects:Solid[],ignore:string){
  const h=heading(car)
  for(let k=1;k<path.length;k++){
    const segments=Math.max(1,Math.ceil(distance(path[k-1],path[k])/.18))
    for(let j=0;j<=segments;j++){
      const p=mix(path[k-1],path[k],j/segments)
      const x=p.x-car.p.x,z=p.z-car.p.z
      if(Math.abs(x*Math.cos(h)+z*Math.sin(h))<1.15&&Math.abs(-x*Math.sin(h)+z*Math.cos(h))<2.48)return false
      if(objects.some(s=>s.id!==ignore&&inSolid(p,s,.26)))return false
    }
  }
  return true
}
export function planService(car:POSE,objects:Solid[],start:number,rider:number,name:string,bay:number,exitSide?:Side,stop?:{curb:V;ground:number}):Service|undefined{
  const h=heading(car)
  const refuge=stop?.curb??waiting[bay]
  const approach=(side:Side)=>point(car.p,h,side*1.62,-.97)
  const boarding=exitSide===undefined
  const sides:Side[]=boarding?[-1,1]:[exitSide]
  if(boarding)sides.sort((a,b)=>distance(approach(a),refuge)-distance(approach(b),refuge))
  for(const side of sides){
    const {seat,door}=anchors(car,side,stop?.ground)
    if(objects.some(o=>inSolid(approach(side),o,.54)))continue
    const curb=boarding?refuge:point(car.p,h,side*4.13,-1.35)
    const ignore=boarding?'waiting/'+bay:''
    const paths:V[][]=[]
    if(boarding){
      paths.push([curb,door])
      for(const end of [-2.85,2.85]){
        paths.push([curb,point(car.p,h,side*1.7,end),door])
        paths.push([curb,point(car.p,h,-side*1.65,end),point(car.p,h,side*1.65,end),door])
      }
    }else{
      for(const target of [curb,point(car.p,h,side*3.25,1.5),point(car.p,h,side*2,-3.56)]){
        target.y=stop?.ground??streetHeight(target.x,target.z)
        paths.push([door,target])
      }
    }
    for(const path of paths){
      if(!clearPath(car,path,objects,ignore))continue
      const length=path.slice(1).reduce((total,p,i)=>total+distance(path[i],p),0)
      if(length>(stop?14:7.35))continue
      return {phase:boarding?'boarding':'alighting',rider,name,bay,start,duration:serviceTicks,elapsed:0,side,
        curb:boarding?curb:path.at(-1)!,door,seat,path}
    }
  }
}
export function updateService(s:Service,car:Car,tick:number,ground?:number):Service{
  const {seat,door}=anchors(car,s.side,ground)
  const path=s.path.slice()
  path[s.phase==='boarding'?path.length-1:0]=door
  return {...s,elapsed:tick-s.start,door,seat,path}
}
