import type {ReplyFrame,RequestFrame} from './contracts'
import {Run} from './run'
import {decode,encode} from './codec'
let current:Run|undefined
const send=(reply:ReplyFrame)=>self.postMessage(reply)
self.onmessage=async({data}:MessageEvent<RequestFrame>)=>{
 try{
  const cost:number[]=[]
  if(data.type==='start'){
   current?.dispose()
   current=await Run.start(data.mode,data.lane)
  }else if(current){
   const a=decode(encode(data.a))
   const impacts=[]
   for(let i=0;i<data.count && current.frame.hud.status==='driving';i++){
    const t=performance.now()
    const frame=current.step(data.sequence?decode(encode(data.sequence[i])):a)
    impacts.push(...frame.car.impacts)
    cost.push(performance.now()-t)
    a.kick=a.clamp=a.trim=false
   }
   send({type:'frame',cost,frame:{...current.frame,car:{...current.frame.car,impacts}}})
   return
  }
  if(current)send({type:'frame',cost,frame:current.frame})
 }catch(e){send({type:'error',message:e instanceof Error?e.message:String(e)})}
}
