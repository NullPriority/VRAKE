import {DurableObject} from 'cloudflare:workers'
import {challenge,grid,type Submission} from './challenge'
import {Run} from '../src/run'
import {Trail} from '../src/score/runline'
import type {RunLine} from '../src/score/types'
import {ruleId,type Recording} from '../src/tape'
import {decode,FRAME_BYTES} from '../src/codec'

interface Env{
 BOARDS:DurableObjectNamespace<Scoreboard>
 JUDGES:DurableObjectNamespace<ReplayJudge>
 ASSETS:Fetcher
}
const expiry=24*3600*1000
const batch=2400
const memo={headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}}
const respond=(obj:unknown,status=200)=>Response.json(obj,{...memo,status})

// The durable inbox is the source of truth. Each individual solver is
// disposable. Losing a warm instance restarts its check from input zero.
export class ReplayJudge extends DurableObject<Env>{
 private run?:Run
 private trail?:Trail
 private tape?:Recording
 private input?:Uint8Array
 private key=''
 private clear(){
  this.run?.dispose()
  this.run=this.tape=this.trail=this.input=undefined
 }
 async step(id:string,tape?:Recording){
  if(tape){
   this.clear()
   this.tape=tape;this.key=id
   this.input=Uint8Array.from(atob(tape.inputs),s=>s.charCodeAt(0))
   this.run=await Run.start(tape.mode,0,!!tape.endless,tape.options)
   this.trail=new Trail()
   this.trail.append(this.run.frame)
  }
  const {run,trail,input}=this
  if(!run||!trail||!input||!this.tape||this.key!==id)throw Error('Replay interrupted')
  const stop=Math.min(this.tape.ticks,run.frame.hud.tick+batch)
  try{
   while(run.frame.hud.tick<stop){
    if(run.frame.hud.status!=='driving'){this.clear();return false}
    const offset=run.frame.hud.tick*FRAME_BYTES
    const action=decode(new DataView(input.buffer,offset,FRAME_BYTES))
    trail.append(run.step(action))
   }
   if(stop!==this.tape.ticks)return null
   const line=trail.finish(run.frame,this.tape.options!,id,'verified')
   this.clear()
   return JSON.stringify(line)
  }catch{this.clear();return false}
 }
}

type Job={id:string;tape:string;queued:number}
export class Scoreboard extends DurableObject<Env>{
 private sql:SqlStorage
 constructor(ctx:DurableObjectState,env:Env){
  super(ctx,env)
  this.sql=ctx.storage.sql
  ctx.blockConcurrencyWhile(async()=>{
   this.sql.exec(`
    CREATE TABLE IF NOT EXISTS inbox(id TEXT PRIMARY KEY,tape TEXT,queued INTEGER);
    CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY,points INTEGER,ticks INTEGER,line TEXT,received INTEGER);
    CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY,status TEXT,received INTEGER);
   `)
  })
 }
 read(id:string,only=false){
  const lines=only?[]:this.sql.exec<{line:string}>('SELECT line FROM results ORDER BY points DESC,ticks ASC,received ASC LIMIT 10').toArray().map(x=>JSON.parse(x.line))
  const status=id?this.sql.exec<{status:string}>('SELECT status FROM receipts WHERE id=?',id).toArray()[0]?.status:undefined
  return {rules:ruleId,lines,status}
 }
 async enter(tape:Submission,reference=false){
  // The input path identifies a run. Swapping drivers cannot duplicate a score.
  const bytes=new TextEncoder().encode(tape.inputs)
  const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
  // Deployment probes only accept specific shipped input logs. They use
  // isolated tables and cannot place a synthetic result on a player's grid.
  if(reference){
   const fixtures=tape.options?.plateau?['879df8f4b01b4263010ab416818da064368523a376398b111c5f29cfce9d30cd','c97891e3888021961fde44244b76e82f60ef5d1e6d99d7af540511c01c952b5c','e8140e98fe88005c57c08c9967811c1e28fa08ee2ca05525757bcf133201b252']:tape.mode==='fare'?['fa5d8dda60317a007aaaa397202109da5b0866b73b64a64686fee69e5375c155','c04ab56405a1b7080e252434eadf3e3964757a13653158f27458e3bec4552fc3']:['bb0b054979a64762fb93432eec6d9400026ca6b278abb4dc8caa9eba5f3797e3']
   if(!fixtures.includes(id))return {status:'wrong-fixture'}
  }
  const now=Date.now(),s=this.sql
  const prev=s.exec<{status:string}>('SELECT status FROM receipts WHERE id=?',id).toArray()[0]
  if(prev)return {id,status:prev.status}
  if(s.exec('SELECT 1 FROM results WHERE id=?',id).toArray().length)return {id,status:'verified'}
  s.exec('DELETE FROM receipts WHERE received<? AND status<>?',now-expiry,'pending')
  if(s.exec('SELECT count(*) n FROM inbox').one().n as number>=4||s.exec('SELECT count(*) n FROM receipts').one().n as number>=75)return {status:'busy'}
  s.exec('INSERT INTO inbox VALUES (?,?,?)',id,JSON.stringify(tape),now)
  s.exec('INSERT INTO receipts VALUES (?,?,?)',id,'pending',now)
  if((await this.ctx.storage.getAlarm())===null)await this.ctx.storage.setAlarm(Date.now()+20)
  return {id,status:'pending'}
 }
 async alarm(info:AlarmInvocationInfo){
  const job=this.sql.exec<Job>('SELECT * FROM inbox ORDER BY queued LIMIT 1').toArray()[0]
  if(!job)return
  let result:RunLine|false|null=false
  if(info.retryCount<2){
   const tape=JSON.parse(job.tape) as Submission
   const solver=this.env.JUDGES.getByName(this.ctx.id.toString()+'/'+job.id)
   let first=true
   do{
    const reply=await solver.step(job.id,first?tape:undefined)
    result=typeof reply==='string'?JSON.parse(reply) as RunLine:reply
    first=false
   }while(result===null)
   if(result&&tape.alias)result.name=tape.alias
  }
  const s=this.sql
  if(result){
   const score=result.mode==='fare'?result.score:0
   s.exec('INSERT OR REPLACE INTO results VALUES (?,?,?,?,?)',job.id,score,result.ticks,JSON.stringify(result),job.queued)
   s.exec('DELETE FROM results WHERE id NOT IN (SELECT id FROM results ORDER BY points DESC,ticks ASC,received ASC LIMIT 10)')
  }
  s.exec('DELETE FROM inbox WHERE id=?',job.id)
  s.exec('UPDATE receipts SET status=? WHERE id=?',result?'verified':'rejected',job.id)
  if(s.exec('SELECT 1 FROM inbox LIMIT 1').toArray().length)await this.ctx.storage.setAlarm(Date.now()+50)
 }
}
export default {
 async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url)
  if(!url.pathname.startsWith('/VRAKE/api/'))return env.ASSETS.fetch(request)
  const path=/^\/VRAKE\/api\/runs\/(fare|descent)\/(city|dirt|snow)\/(awd|rwd)$/.exec(url.pathname)
  if(!path||path[1]==='descent'&&path[2]!=='city')return respond({error:'Unknown grid'},404)
  const key=grid(path[1],path[2],path[3],url.searchParams.get('layout')==='plateau')
  const reference=url.searchParams.get('check')==='fixture'&&path[2]==='city'&&path[3]==='awd'
  const board=env.BOARDS.getByName(key+(reference?'/fixtures':''))
  if(request.method==='GET'){
   const id=url.searchParams.get('receipt')||''
   return respond(await board.read(/^[0-9a-f]{64}$/.test(id)?id:'',url.searchParams.get('only')==='1'))
  }
  if(request.method!=='POST')return respond({},405)
  if(request.headers.get('Origin')!==url.origin||request.headers.get('Content-Type')!=='application/json')return respond({},403)
  const size=Number(request.headers.get('Content-Length'))
  if(!size||size>1_080_000)return respond({},413)
  let tape:Submission
  try{tape=challenge(await request.json(),key)}catch{return respond({error:'Invalid controls or rules'},400)}
  const answer=await board.enter(tape,reference)
  if(answer.status==='wrong-fixture')return respond({},400)
  return respond(answer,answer.status==='busy'?429:202)
 }
} satisfies ExportedHandler<Env>
