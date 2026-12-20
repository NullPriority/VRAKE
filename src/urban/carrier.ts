import {HZ,type POSE,type V} from '../contracts'
import {stage,streetPoint,type EndlessStage} from '../world/endless'
import {mul,vec} from '../sim/math'

/** Local origin is at the flexible tip of the trailing loading plate.
 * Shared between the Rapier box surfaces and the rendered bed. */
export const transporter={
 width:3.52, length:11.9, radius:.448,
 rise:[[-.08,-.09],[2.8,.305],[6.1,1.1],[10,2.34],[11.9,2.49]]
} as const
export const bed=transporter.rise.slice(1).map(([to,top],i)=>{
 const [from,base]=transporter.rise[i]
 const pitch=Math.atan2(top-base,to-from),depth=.125
 const p=vec(0,(top+base)/2-depth*Math.cos(pitch)/2,-(to+from)/2-depth*Math.sin(pitch)/2)
 const size=vec(transporter.width,depth,Math.hypot(top-base,to-from)+.008)
 return {p,size,pitch,q:{x:Math.sin(pitch/2),y:0,z:0,w:Math.cos(pitch/2)}}
})
export const chassis=[
 {p:vec(0,.50,-6.61),size:vec(2.8,.77,2.22)},
 {p:vec(0,.78,-8.16),size:vec(2.83,1.41,1.14)},
 {p:vec(0,1.03,-10.28),size:vec(2.9,1.97,3.16)}
]

/** Drift along the inner lane while the taxi approaches. A single
 * movement into a loading position avoids both loops and despawns. */
export function transportRun(s:EndlessStage,seed:number){
 const hash=Math.imul((s.index+808)^seed,0x74dcb303)>>>0
 const tiles=s.pieces.filter(m=>m.branch==='safe'&&!m.plaza&&!m.crossing&&m.kind!=='launch'&&m.station>=174&&m.station<=204)
 const dir=tiles[0].a.x<s.pickup.x?1:-1
 const offset=dir*(6.85+(hash%19)*.063)
 const start=5.35+((hash>>>8)%51)*.025
 const duration=9+((hash>>>12)%40)*.065
 const point=(u:number):V=>{
  const m=tiles[Math.max(0,Math.floor((u-174)/6))]
  return streetPoint(m,(u-m.station)/6,offset)
 }
 const rear=point(174),front=point(204),yaw=Math.atan2(rear.x-front.x,rear.z-front.z)
 const y={x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}
 return (tick:number):POSE=>{
  const t=Math.max(0,Math.min(1,(tick/HZ-start)/duration))
  const station=174+14*t*t*(3-2*t)
  const p=point(station),q=point(station+9)
  const pitch=Math.atan2(q.y-p.y,Math.hypot(q.x-p.x,q.z-p.z))
  return {p,q:mul(y,{x:Math.sin(pitch/2),y:0,z:0,w:Math.cos(pitch/2)})}
 }
}

export function carrierStage(input:{id:string;points?:V[]}[],seed:number,theme?:EndlessStage['theme']){
 for(const s of input){
  const m=/^endless\/(\d+)\/(?:asphalt|dirt|snow)$/.exec(s.id)
  if(m&&s.points?.[1])return transportRun(stage(Number(m[1]),s.points[1].x,theme),seed)
 }
}
