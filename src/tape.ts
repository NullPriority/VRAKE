import {isStockTune,normalizeTune} from './garage/build'
import {encode,decode,FRAME_BYTES} from './codec'
import type {Actions,Mode,Snapshot,SetupOptions} from './contracts'
import {HZ} from './contracts'
import {DRIVERS} from './drivers/roster'
import {profile} from './sim/profile'
export const ruleId='tidebreak-13.0/'+profile.id+'/'+profile.engine+'/h'+HZ+'s'+profile.substeps+'/practice-input-v1'
// Isolate changed physics and routes without invalidating unaffected
// AWD Descent and classic boards. Legacy tapes lacking options were AWD.
export const courseSlot=(plateau:boolean,drive:string)=>drive==='rwd'?(plateau?'/plateau/grip-23':'/power-23'):plateau?'/plateau/curb-22':''
export const defaultSetup:SetupOptions={seed:42,drivetrain:'awd'}
const key=(m:Mode,endless=false,opts=defaultSetup)=>'vrake.run.'+m+(endless?'.endless.':'.')+ruleId+'/'+opts.seed+'/'+opts.drivetrain+
 (isStockTune(opts.tune)?'':'/tune/'+Object.values(normalizeTune(opts.tune)).join('.'))+
 courseSlot(!!(endless&&opts.plateau),opts.drivetrain)+
 (endless?'/'+ (opts.theme??'city')+(opts.sandbox?'/free':'/timed'):'')
type PoseSample=[number,number,number,number,number,number,number,number]
export type Recording={rules:string; mode:Mode; options?:SetupOptions;endless?:boolean;lane:number; scope:'personal/local';ticks:number;score:number;status:string;inputs:string;poses:PoseSample[]}
function to64(data:Uint8Array){
 let str=''
 for(let at=0;at<data.length;at+=4096)str+=String.fromCharCode(...data.subarray(at,at+4096))
 return btoa(str)
}
const maxTicks=(mode:Mode,endless=false)=>(mode==='fare'?(endless?600:90):180)*HZ
export function unpack(r:Recording){
 if(r.options!==undefined){
  const o=r.options
  if(o?.plateau!==undefined&&(typeof o.plateau!=='boolean'||o.plateau&&!r.endless))throw Error('Invalid street layout')
  if(o?.tune!==undefined&&(!o.tune||(['height','roll','tires'] as const).some(k=>![-1,0,1].includes(o.tune![k]))))throw Error('Invalid suspension setup')
  if(o?.driver!==undefined&&(!Number.isInteger(o.driver)||o.driver<0||o.driver>=DRIVERS.length)||o?.guidance!==undefined&&!['street','full'].includes(o.guidance))throw Error('Invalid presentation profile')
  if(o?.theme!==undefined&&!['city','dirt','snow'].includes(o.theme)||o?.sandbox!==undefined&&typeof o.sandbox!=='boolean')throw Error('Invalid district setup')
  if(!o||!Number.isInteger(o.seed)||o.seed<0||o.seed>999999||!['awd','rwd'].includes(o.drivetrain)||
    (o.showcase!==undefined&&(typeof o.showcase!=='boolean'||o.showcase&&r.mode!=='yard')))throw Error('Invalid drive profile')
 }
 if(!['yard','descent','fare'].includes(r.mode)||r.rules!==ruleId||r.scope!=='personal/local'||!Number.isInteger(r.ticks)||r.ticks<1||r.ticks>maxTicks(r.mode,r.endless)||typeof r.inputs!=='string'||r.inputs.length>1056000||r.endless!==undefined&&typeof r.endless!=='boolean')throw Error('Incompatible VRAKE replay')
 const raw=Uint8Array.from(atob(r.inputs),c=>c.charCodeAt(0))
 if(raw.length!==r.ticks*FRAME_BYTES)throw Error('Incomplete input log')
 return Array.from({length:r.ticks},(_,i)=>decode(new DataView(raw.buffer,i*FRAME_BYTES,FRAME_BYTES)))
}
const memory=new Map<string,Recording>()
export function personal(mode:Mode,endless=false,opts=defaultSetup){
 const cached=memory.get(key(mode,endless,opts))
 if(cached)return cached
 try{
  const str=localStorage.getItem(key(mode,endless,opts))
  if(!str||str.length>1_600_000)return null
  const data=JSON.parse(str) as Recording
  if(data.mode!==mode||!Array.isArray(data.poses)||data.poses.length>5402||data.poses.some((p,i)=>!Array.isArray(p)||p.length!==8||!p.every(Number.isFinite)||p[0]<0||p[0]>data.ticks||(i>0&&p[0]<=data.poses[i-1][0])))return null
  unpack(data)
  if(key(mode,endless,data.options)!==key(mode,endless,opts))return null
  memory.set(key(mode,endless,opts),data)
  return data
 }catch{return null}
}
export class Tape{
 private ticks=0
 private bytes:Uint8Array
 private poses:PoseSample[]=[]
 constructor(readonly mode:Mode,readonly lane:number,readonly endless=false,readonly options=defaultSetup){
  this.bytes=new Uint8Array(maxTicks(mode,endless)*FRAME_BYTES)
 }
 append(sequence:Actions[],s:Snapshot){
  if(s.hud.tick>maxTicks(this.mode,this.endless))return
  for(const a of sequence){
   if(this.ticks>=s.hud.tick)break
   this.bytes.set(new Uint8Array(encode(a).buffer),this.ticks++*FRAME_BYTES)
  }
  const {p,q}=s.car
  if(this.mode==='descent'&&(!this.poses.length||this.ticks-this.poses.at(-1)![0]>=5||s.hud.status==='finished')){
   this.poses.push([this.ticks,p.x,p.y,p.z,q.x,q.y,q.z,q.w])
  }
 }
 finish(s:Snapshot,save:boolean){
  if(this.ticks===0||this.ticks!==s.hud.tick)return null
  const {ticks,mode,lane,poses}=this
  const r:Recording={mode,lane,scope:'personal/local',ticks,score:s.hud.score,status:s.hud.status,rules:ruleId,inputs:to64(this.bytes.slice(0,ticks*FRAME_BYTES)),poses}
  if(this.endless)r.endless=true
  r.options={...this.options}
  const old=personal(mode,this.endless,this.options)
  if(save&&(mode==='descent'?r.status==='finished'&&(!old||ticks<old.ticks):mode==='fare'&&r.status!=='driving'&&(!old||r.score>old.score))){
   memory.set(key(mode,this.endless,this.options),r)
   try{localStorage.setItem(key(mode,this.endless,this.options),JSON.stringify(r))}catch{/* Session PB remains usable. */}
  }
  return r
 }
}

