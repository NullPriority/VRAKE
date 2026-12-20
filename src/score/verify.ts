import {isStockTune} from '../garage/build'
import {Run} from '../run'
import {unpack,type Recording,defaultSetup} from '../tape'
import {Trail} from './runline'
import type {RunLine} from './types'

/** Treat a recording as controls only. Discard all supplied poses, scores,
 * statuses and claimed destinations. A shift can cash out after any drop. */
export async function verifyRun(tape:Recording,id:string,source:RunLine['source']='verified'){
 if(!tape||!isStockTune(tape.options?.tune)||tape.lane!==0||tape.mode!=='descent'&&tape.mode!=='fare'||!!tape.endless!==(tape.mode==='fare')||tape.options?.sandbox||tape.options?.showcase)throw Error('Only timed runs qualify')
 const controls=unpack(tape)
 const start=tape.options??defaultSetup
 const options={plateau:start.plateau,seed:start.seed,drivetrain:start.drivetrain,driver:start.driver??0,theme:tape.endless?start.theme??'city':'city' as const}
 const run=await Run.start(tape.mode,0,!!tape.endless,options)
 const line=new Trail()
 try{
  line.append(run.frame)
  for(const action of controls){
   if(run.frame.hud.status!=='driving')throw Error('Inputs after finish')
   line.append(run.step(action))
  }
  return line.finish(run.frame,options,id,source,0)
 }finally{run.dispose()}
}
