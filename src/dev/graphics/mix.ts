export const labels={
 master:'Master',engine:'Engine',turbo:'Turbo',road:'Tires & road',
 wind:'Wind',impact:'Crashes',voices:'Passengers',cues:'Game cues'
}
export type Channel=keyof typeof labels
export type Levels=Record<Channel,number>
export const channels=Object.keys(labels) as Channel[]
export const defaults:Levels={master:100,engine:100,turbo:100,road:100,wind:100,impact:100,voices:100,cues:100}
const key='vrake.audio.v1'
export function levels(value:unknown):Levels{
 const out={...defaults}
 if(value&&typeof value==='object')for(const name of channels){
  const v=(value as Levels)[name]
  if(Number.isFinite(v))out[name]=Math.round(Math.max(0,Math.min(100,v)))
 }
 return out
}
function read(){
 try{return levels(JSON.parse(localStorage.getItem(key)||'{}'))}catch{return levels(null)}
}
/** The single game and its options panel share a mix independently of
 * graphics presets, so loading a look never changes the player's audio. */
export const mixer={
 values:read(),
 apply:undefined as undefined|((mix:Levels)=>void),
 preview:undefined as undefined|((name?:Channel)=>Promise<string>),
 set(value:Levels){
  this.values=levels(value)
  this.apply?.(this.values)
  try{localStorage.setItem(key,JSON.stringify(this.values));return true}catch{return false}
 }
}
