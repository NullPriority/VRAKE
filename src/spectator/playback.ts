import * as T from 'three/webgpu'
import type {RunLine} from '../score/types'
import {HZ} from '../contracts'

export const ink=['#ffd34b','#36f7d0','#fe7192','#82bcff','#df9fff','#ff904d']
export const rates=[.5,1,2,4]
export const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b))
export const time=(tick:number)=>{
 const sec=Math.floor(tick/HZ)
 return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
}

export function sample(line:RunLine,tick:number){
 const keys=line.poses
 let lo=0,hi=keys.length
 while(lo+1<hi){
  const m=(lo+hi)>>1
  if(keys[m][0]<=tick)lo=m
  else hi=m
 }
 const a=keys[lo],b=keys[hi]??a
 const u=clamp((tick-a[0])/Math.max(1,b[0]-a[0]),0,1)
 const p=new T.Vector3(a[1],a[2],a[3]).lerp(new T.Vector3(b[1],b[2],b[3]),u)
 const q=new T.Quaternion(a[4],a[5],a[6],a[7]).normalize().slerp(new T.Quaternion(b[4],b[5],b[6],b[7]).normalize(),u)
 const done=tick>=line.ticks
 return {p,q,done,score:done?line.score:a[8],stage:a[9],origin:a[10],next:a[11],index:lo}
}
export type Pose=ReturnType<typeof sample>

export class Playback{
 readonly lines:RunLine[]
 readonly duration:number
 readonly weights:number[]
 tick=0
 rate=1
 paused=false
 focus=-1
 constructor(lines:RunLine[]){
  this.lines=lines.filter(l=>l.ticks>0&&l.poses.length&&l.mode===lines[0].mode&&l.theme===lines[0].theme).slice(0,6)
  if(!this.lines.length)throw Error('No compatible recordings')
  this.duration=Math.max(...this.lines.map(l=>l.ticks))
  const max=Math.max(1,...this.lines.map(l=>l.score))
  const fastest=Math.min(...this.lines.map(l=>l.ticks))
  this.weights=this.lines.map(l=>1+3*Math.pow(l.mode==='fare'?l.score/max:fastest/l.ticks,2))
 }
 seek(tick:number){this.tick=clamp(tick,0,this.duration)}
 play(){
  if(this.tick>=this.duration){this.seek(0);this.paused=false}
  else this.paused=!this.paused
 }
 advance(dt:number){
  if(this.paused)return
  this.seek(this.tick+dt*HZ*rates[this.rate])
  if(this.tick>=this.duration)this.paused=true
 }
 frame(){
  const poses=this.lines.map(l=>sample(l,this.tick))
  const allDone=this.tick===this.duration
  const eligible=poses.map((p,i)=>this.focus<0?(!p.done||allDone):i===this.focus)
  let anchor=-1
  for(let i=0;i<poses.length;i++)if(eligible[i]&&(anchor<0||this.weights[i]>this.weights[anchor]))anchor=i
  const lead=poses[anchor].p
  const center=new T.Vector3()
  let total=0,nearWeight=0
  // Limit a straggler's leverage over the helicopter. Drivers outside
  // the current district stay selectable in the list and at the edge.
  poses.forEach(({p},i)=>{
   if(!eligible[i])return
   const w=this.weights[i]
   const offset=p.clone().sub(lead)
   const near=1-clamp((offset.length()-350)/220,0,1)
   nearWeight+=near*w
   center.addScaledVector(offset.clampLength(0,128+near*222),w)
   total+=w
  })
  center.multiplyScalar(1/total).clampLength(0,48+116*clamp((nearWeight/total-.55)/.45,0,1)).add(lead)
  let spread=0
  poses.forEach(({p},i)=>{if(eligible[i])spread=Math.max(spread,center.distanceTo(p))})
  return {poses,anchor,center,spread}
 }
}
