import type {Ladder} from './runline'
import type {RunLine} from './types'
import {ruleId} from '../tape'
import {ticket} from './records'

const endpoint=(g:Ladder)=>import.meta.env.BASE_URL+'api/runs/'+g.mode+'/'+g.theme+'/'+g.drive+(g.plateau?'?layout=plateau':'')
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms))
export async function friends(g:Ladder):Promise<RunLine[]>{
 if(g.seed!==42||g.tune)return []
 const r=await fetch(endpoint(g),{signal:AbortSignal.timeout(7500)})
 if(!r.ok)throw Error('Board offline')
 const data=await r.json()
 if(data.rules!==ruleId||!Array.isArray(data.lines))throw Error('Different release')
 return data.lines
}
export async function submit(line:RunLine,alias:string,signal:AbortSignal,progress:(message:string)=>void){
 const tape=await ticket(line)
 if(line.tune||line.source!=='local'||line.seed!==42||!tape||tape.rules!==ruleId)throw Error('This run is only saved on this device.')
 const url=endpoint(line)
 const r=await fetch(url,{method:'POST',signal,headers:{'Content-Type':'application/json'},
  body:JSON.stringify({alias,seed:42,plateau:line.plateau,theme:line.theme,drive:line.drive,driver:line.driver,mode:line.mode,ticks:tape.ticks,rules:ruleId,inputs:tape.inputs})})
 if(r.status===429)throw Error('Verification queue is full. Try again later.')
 if(!r.ok)throw Error('Submission unavailable. Your run is still saved here.')
 const {id,status}=await r.json()
 if(!id)throw Error('Server unavailable')
 let state=status
 for(let i=0;state==='pending'&&i<40;i++){
  progress('Checking the controls on the server… You can leave this screen.')
  await delay(3000)
  state=(await (await fetch(url+(line.plateau?'&':'?')+'receipt='+id+'&only=1',{signal})).json()).status
 }
 if(state==='rejected')throw Error('The replay did not qualify. Your local run is unchanged.')
 if(state!=='verified')throw Error('Check the shared board again in a few minutes.')
 return 'Verified · Run #'+id.slice(0,4).toUpperCase()+' · Top 10 shown'
}
