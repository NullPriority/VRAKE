import {Run} from '../../src/run'
import {neutral, HZ, type Snapshot} from '../../src/contracts'
import {decode,encode} from '../../src/codec'
import {forward} from '../../src/modes/style'
import {direction,v,distance,onRoad} from '../../src/world/streets'
import type {Fare} from '../../src/modes/fare'
import {stuntPilot} from './stunts'

const circuit:[number,number,number,number?][]=[
  [-5,-134,9],[-2,-141,8],[4,-146,8],[13,-147,9],[23,-147,8,1],
  [120,-147,31],[145,-147,21,0],
  [156,-146,9],[163,-141,8],[168,-133,9],[169,-120,9,1],
  [168,-23,26],[166,-10,12],[163,-3,10],[154,3,11],[141,5,13],
  [49,5,30],[18,5,21,0],
  [8,6,8],[2,3,7],[0,-4,7],[4,-10,7],[12,-12,7],
  [31,-4,15],[56,5,20],[113,5,28],[141,5,20,1],
  [154,4,11],[163,-2,10],[168,-12,11],[169,-110,26],
  [166,-131,12],[162,-140,10],[153,-145,10],
  [21,-145,32],[12,-144,13],[5,-141,12],[0,-124,10,0],
]
const clamp=(a:number)=>Math.max(-1,Math.min(1,a))
export function circuitPilot(){
  const initial=stuntPilot()
  let k=0
  return (frame:Snapshot)=>{
    const {car:c,hud:h}=frame
    if(h.service)return {...neutral(),handbrake:true}
    if(!h.score)return initial(c,h.tick)
    const a=neutral()
    while(k<circuit.length){
      const [x,z,vmax,service]=circuit[k]
      if(service!==undefined&&Number(!!h.passenger)===service){k++;continue}
      const target=onRoad(x,z),d=distance(c.p,target)
      if(service===undefined&&d<Math.max(4.2,c.speed*.56)){k++;continue}
      const heading=direction(v(0,0,0),forward(c.q))
      const diff=direction(c.p,target)-heading
      const error=Math.atan2(Math.sin(diff),Math.cos(diff))
      a.steer=clamp(error*2.3+c.omega.y*.16)
      let desired=vmax
      if(service!==undefined){
        if(d<4) return {...neutral(),handbrake:true,brake:c.speed>1?1:0}
        desired=Math.min(vmax,Math.sqrt(2*6*Math.max(0,d-2)))
      }else if(k+1<circuit.length){
        desired=Math.min(vmax,Math.sqrt(circuit[k+1][2]**2+14*Math.max(0,d-10)))
      }
      if(Math.abs(error)>.9)desired=Math.min(6.2,desired)
      a.throttle=Math.max(0,clamp((desired-c.speed)*.65))
      a.brake=Math.max(0,clamp((c.speed-desired)*.45))
      return decode(encode(a))
    }
    return {...neutral(),handbrake:true}
  }
}

if(typeof process!=='undefined'&&process.argv[1]?.endsWith('circuit.ts')){
  const run=await Run.start('fare'),pilot=circuitPilot()
  const series=[]
  while(run.frame.hud.status==='driving'){
    const f=run.step(pilot(run.frame))
    if(f.hud.tick%HZ===0||f.car.impacts.length){
      const row={tick:f.hud.tick,x:f.car.p.x,z:f.car.p.z,speed:f.car.speed,
        score:f.hud.score,message:f.hud.message,damage:f.car.damage,hits:f.car.impacts.map(h=>h.id)}
      if(!process.env.SILENT)console.log(Math.round(row.tick/HZ),Math.round(row.x),Math.round(row.z),row.speed.toFixed(1),row.score,row.message,row.hits.join('/'))
      series.push(row)
    }
  }
  const {ledger}=run.rules as Fare
  console.log(JSON.stringify({ledger,status:run.frame.hud.status,score:run.frame.hud.score,series:process.env.SILENT?series:undefined}))
  run.dispose()
}
