/** Browser-only mapping. Standard indices remain the interchange format of this adapter. */
export type Assignment={type:'axis'|'button';index:number;rest:number;range:number}
export interface Profile {version:1;bindings:Record<string,Assignment>;deadzone:number;triggerZone:number;custom:boolean}
export const targets=[
 ['x','Move left stick right'],['y','Pull left stick down'],
 ['7','Press throttle · RT / R2'],['6','Press brake · LT / L2'],
 ['0','Press bottom face · A / Cross'],['1','Press right face · B / Circle'],
 ['2','Press left face · X / Square'],['3','Press top face · Y / Triangle'],
 ['4','Press left bumper · LB / L1'],['5','Press right bumper · RB / R1'],
 ['9','Press Menu / Options'],['12','Press D-pad up'],['13','Press D-pad down'],
 ['14','Press D-pad left'],['15','Press D-pad right'],['10','Press left stick for horn · Optional']
] as const
const ids:string[]=targets.map(t=>t[0])
export const identity=(g:Gamepad)=>[g.id,g.mapping,g.axes.length,g.buttons.length].join('/')
export const keyFor=(g:Gamepad)=>'vrake.pad.v1/'+identity(g).slice(0,256)
const clamp=(n:number,l=0,h=1)=>Math.min(h,Math.max(l,n))
const magnitude=(n:number)=>Math.abs(n)
const ordinary=(b:GamepadButton)=>b?.pressed&&b.value===0?1:b?.value
export function standard():Profile{
 const bindings:Profile['bindings']={}
 for(const key of ids)bindings[key]={type:key==='x'||key==='y'?'axis':'button',index:key==='x'?0:key==='y'?1:+key,rest:0,range:1}
 return {version:1,bindings,deadzone:.12,triggerZone:.02,custom:false}
}
export function value(g:Gamepad,a:Assignment){
 const v=a.type==='axis'?g.axes[a.index]:ordinary(g.buttons[a.index])
 return Number.isFinite(v)&&v>= (a.type==='axis'?-1:0)&&v<=1?v:NaN
}
function validProfile(p:Profile,g:Gamepad){
 if(!p||p.version!==1||typeof p.custom!=='boolean'||!p.bindings||(!p.custom&&g.mapping!=='standard'))return false
 if(!Number.isFinite(p.deadzone)||p.deadzone<.03||p.deadzone>.42||!Number.isFinite(p.triggerZone)||p.triggerZone<0||p.triggerZone>.25)return false
 for(const id of ids){
  const a=p.bindings[id]
  if(!a&&id==='10')continue
  if(!a||!['axis','button'].includes(a.type)||!Number.isInteger(a.index)||!Number.isFinite(value(g,a)))return false
  if(!Number.isFinite(a.rest)||Math.abs(a.rest)>1||!Number.isFinite(a.range)||Math.abs(a.range)<.25||Math.abs(a.range)>2)return false
 }
 return true
}
export function load(g:Gamepad):Profile|null{
 try{
  const data=localStorage.getItem(keyFor(g))
  if(data&&data.length<5000){
   const p:Profile=JSON.parse(data)
   if(validProfile(p,g))return p
  }
 }catch{/* Private browsing may deny storage. */}
 if(g.mapping==='standard')return standard()
 return null
}
export function save(g:Gamepad,p:Profile|null){
 try{
  if(p)localStorage.setItem(keyFor(g),JSON.stringify(p))
  else localStorage.removeItem(keyFor(g))
  return true
 }catch{return false}
}
export function normalize(raw:Gamepad,p:Profile):Gamepad|null{
 const axes=[0,0]
 const buttons=Array.from({length:16},()=>({pressed:false,touched:false,value:0}))
 for(const id of ids){
  const a=p.bindings[id]
  if(!a&&id==='10')continue
  if(!a)return null
  const v=(value(raw,a)-a.rest)/a.range
  if(!Number.isFinite(v))return null
  if(id==='x'||id==='y')axes[id==='x'?0:1]=clamp(v,-1,1)
  else{
   const b=buttons[Number(id)]
   b.value=clamp(v)
   b.pressed=b.value>.5||a.type==='button'&&raw.buttons[a.index].pressed
  }
 }
 return {id:raw.id,index:raw.index,connected:raw.connected,mapping:'standard',axes,buttons,timestamp:raw.timestamp} as unknown as Gamepad
}
export class Mapper{
 readonly profile:Profile={...standard(),custom:true,bindings:{}}
 private step=0
 private rest:number[]
 private candidate:Assignment|null=null
 private settled=0
 constructor(g:Gamepad){this.rest=Array.from(g.axes)}
 get prompt(){
  if(this.candidate)return 'Release to continue'
  return 'Step '+(this.step+1)+' / '+targets.length+' · '+targets[this.step]?.[1]
 }
 get optional(){return this.step===targets.length-1}
 read(g:Gamepad){
  if(this.candidate){
   if(Math.abs(value(g,this.candidate)-this.candidate.rest)<.18){
    const id=targets[this.step][0]
    this.profile.bindings[id]=this.candidate
    this.step++;this.candidate=null;this.settled=0
    return this.step===targets.length
   }
   return false
  }
  let best:Assignment|null=null
  const wantStick=this.step<2
  if(!wantStick){
   for(let i=0;i<g.buttons.length;i++){
    const v=ordinary(g.buttons[i])
    if(v>.58){best={type:'button',index:i,rest:0,range:v};break}
   }
  }
  if(!best)for(let i=0;i<g.axes.length;i++){
   const delta=g.axes[i]-this.rest[i]
   if(Math.abs(delta)>.53&&(!best||Math.abs(delta)>Math.abs(best.range)))best={type:'axis',index:i,rest:this.rest[i],range:delta}
  }
  if(!best){if(!g.buttons.some(b=>b.pressed))this.settled++;return false}
  if(!this.settled)return false
  const a=best
  const conflict=Object.values(this.profile.bindings).some(b=>b.type===a.type&&b.index===a.index&&(wantStick||Math.sign(b.range)===Math.sign(a.range)))
  if(!conflict)this.candidate=a
  return false
 }
}
/** Reject steering, held face buttons and pressed pedals when measuring rest. */
export function centered(g:Gamepad,p:Profile){
 const mapped=normalize(g,p)
 if(!mapped||mapped.axes.some(n=>magnitude(n)>.28)||mapped.buttons.some(b=>b.pressed||b.value>.2))return null
 const copy=structuredClone(p)
 for(const id of ['x','y','6','7']){
  const binding=copy.bindings[id]
  const rest=value(g,binding)
  binding.range=clamp(Math.abs(binding.range+binding.rest-rest),.35,2)*Math.sign(binding.range)
  binding.rest=rest
 }
 return copy
}
