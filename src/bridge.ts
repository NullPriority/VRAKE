import {neutral,type ReplyFrame,type RequestFrame,type Snapshot} from './contracts'
import {strike} from './sim/strikes'
import {warmStage,stage} from './world/endless'
import {Run} from './run'
import {decode,encode} from './codec'
let current:Run|undefined
let warmed=false
let baking:ReturnType<typeof warmStage>|undefined
let district=-1
const send=(reply:ReplyFrame)=>self.postMessage(reply)
self.onmessage=async({data}:MessageEvent<RequestFrame|{type:'strike';which:string}>)=>{
 try{
  const cost:number[]=[]
  if(data.type==='strike'){
   const history:Snapshot[]=[]
   await strike(data.which,history)
   send({type:'frame',cost,history,frame:history.at(-1)!})
   return
  }
  if(data.type==='start'){
   current?.dispose()
   baking=undefined;district=-1
   if(!warmed){
    // Rapier initializes query structures and compiles lazy paths on the first
    // solve. Do that in a disposable world, leaving the attempt at tick zero.
    const warm=await Run.start(data.mode,data.lane,data.endless,data.options)
    try{for(let i=0;i<3;i++)warm.step(neutral())}finally{warm.dispose()}
    warmed=true
   }
   current=await Run.start(data.mode,data.lane,data.endless,data.options)
  }else if(current){
   // Use the same stage cache the rules read on handoff. No collider
   // changes or trajectory-dependent branches enter the simulation.
   if(current.track.plateau){
    const h=current.frame.hud,i=h.stage??0
    if(i!==district){
     district=i
     const leg=stage(i,h.stageX,current.track.theme,current.track.seed)
     baking=warmStage(i+1,leg.routes[0].nextPickup.x,current.track.theme,current.track.seed)
    }
    if(baking?.next().done)baking=undefined
   }
   const a=decode(encode(data.a))
   const history=[]
   for(let i=0;i<data.count && current.frame.hud.status==='driving';i++){
    const t=performance.now()
    const frame=current.step(data.sequence?decode(encode(data.sequence[i])):a)
    if(i<data.count-1&&data.count<=16)history.push(frame)
    cost.push(performance.now()-t)
    a.kick=a.clamp=a.trim=false
   }
   if(history.at(-1)===current.frame)history.pop()
   send({type:'frame',cost,frame:current.frame,history})
   return
  }
  if(current)send({type:'frame',cost,frame:current.frame})
 }catch(e){send({type:'error',message:e instanceof Error?e.message:String(e)})}
}
