import type {RunLine} from './types'
import {ladderKey,unique,type Ladder} from './runline'
import {ruleId,type Recording} from '../tape'
type RecordEntry={line:RunLine;tape:Recording|null}
const memory=new Map<string,RecordEntry[]>()
const club=new Map<string,Promise<RunLine[]>>()
let db:Promise<IDBDatabase>|undefined
function open(){
 return db??=new Promise((resolve,reject)=>{
  const r=indexedDB.open('vrake-scorebook',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('grids')
  r.onsuccess=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
 })
}
async function shelf(b:Ladder){
 const k=ladderKey(b)
 if(memory.has(k))return memory.get(k)!
 const idb=await open()
 return new Promise<RecordEntry[]>((resolve,reject)=>{
  const r=idb.transaction('grids').objectStore('grids').get(k)
  r.onsuccess=()=>{
   if(!memory.has(k))memory.set(k,r.result??[])
   resolve(memory.get(k)!)
  }
  r.onerror=()=>reject(r.error)
 })
}
export async function remember(line:RunLine,tape:Recording|null){
 const k=ladderKey(line),current=await shelf(line).catch(()=>memory.get(k)??[])
 const dict=new Map(current.map(entry=>[entry.line.id,entry]))
 dict.set(line.id,{line,tape})
 const list=unique([...dict.values()].map(e=>e.line),line).slice(0,10).map(l=>dict.get(l.id)!)
 memory.set(k,list)
 const idb=await open()
 await new Promise<void>((resolve,reject)=>{
  const tx=idb.transaction('grids','readwrite')
  tx.oncomplete=()=>resolve()
  tx.onabort=()=>reject(tx.error)
  tx.objectStore('grids').put(list,k)
 })
}
export async function ticket(line:RunLine){
 return (await shelf(line)).find(r=>r.line.id===line.id)?.tape
}
export async function scores(b:Ladder,includeDemos=true){
 const k=ladderKey(b)
 const list=shelf(b).catch(()=>memory.get(k)??[])
 const rwdCity=b.drive==='rwd'&&b.mode==='fare'&&b.plateau&&b.theme==='city'
 if(includeDemos&&!b.tune&&b.seed===42&&(b.drive==='awd'||rwdCity)&&!club.has(k)){
  const url=import.meta.env.BASE_URL+'ghosts/'+(rwdCity?'rwd-':'')+(b.mode==='fare'?(b.plateau?'plateau-':'')+b.theme:'descent')+'.json'
  club.set(k,fetch(url).then(r=>r.json()).then(r=>r.rules===ruleId?r.lines:[]).catch(()=>[]))
 }
 const demos=includeDemos?await club.get(k):[]
 return unique([...(await list).map(r=>r.line),...demos??[]],b)
}
