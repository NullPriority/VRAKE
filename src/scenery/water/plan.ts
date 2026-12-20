import {v} from '../../world/streets'

export type Pier=[x:number,z:number,bearing:number]
export type Lane=[x:number,z:number,rx:number,rz:number,phase:number,rate:number]
export type Berth=[x:number,z:number]
/** Layout coordinates in the same metres as the ribbon. Routes remain entirely offshore. */
export function shipping(fare:boolean){
 const piers:Pier[]=fare?[[76,-218,.11],[261,-41,1.59]]:[
  [148,-44,1.23],[254,-511,.22],[476,-249,2.37],[716,-397,1.57]
 ]
 const beacons:Berth[]=fare?[[-77,-234],[210,-267]]:[
  [155,-143],[240,-445],[433,-162],[746,-512],[581,-543]
 ]
 const lanes:Lane[]=fare?[[85,-301,72,24,.3,.075],[254,-232,27,37,2.4,-.095]]:[
  [274,-60,78,32,.55,.062],
  [299,-384,58,21,1.65,-.077],
  [581,-193,78,39,2.83,.064],
  [800,-396,34,65,4.39,-.072]
 ]
 const slips:Berth[]=fare?[[137,-265],[32,-257],[253,-157]]:[
  [170,-117],[373,-32],[235,-345],[345,-345],[523,-524],[596,-292],[810,-278]
 ]
 return {piers,beacons,lanes,slips}
}

export function passage([x,z,rx,rz,phase,rate]:Lane,t:number){
 const a=phase+t*rate,s=Math.sin(a),c=Math.cos(a)
 const dx=-rx*s*rate,dz=rz*c*rate, speed=Math.hypot(dx,dz)
 return {p:v(x+rx*c,0,z+rz*s),h:Math.atan2(dx,-dz),sx:-dz/speed,sz:dx/speed,speed}
}
