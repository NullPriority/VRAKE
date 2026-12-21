import type {Pose} from './pose'

/** Motion is evaluated from service time. Seeking or dropping frames never
 * restarts the gesture. A second visit alternates a rider's two performances. */
type Signal = 'hail'|'beckon'|'watch'|'chest'|'shrug'|'high'|'beat'|'sweep'|'toss'|'brim'|'low'|'point'
type Cue = [name:string,lead:Signal,reply:Signal,beats:number,turn:number,side:1|-1,pace:number]
export const greetings:readonly Cue[]=[
 ['Last call','high','beckon',3,.32,-1,1.08],
 ['On the clock','watch','point',2,-.28,1,1.04],
 ['Dock salute','brim','low',1,.19,1,.91],
 ['Haul away','beckon','chest',2,-.23,-1,.97],
 ['Over here','hail','high',2,.27,1,.92],
 ['What took you','shrug','shrug',1,-.32,-1,1.00],
 ['Freeze frame','point','chest',1,.36,-1,.95],
 ['Frame it','brim','sweep',2,.19,1,1.03],
 ['One more take','high','toss',1,-.33,1,1.08],
 ['Cue the jump','sweep','point',1,.39,-1,1.01],
 ['Hot tray','low','low',2,.18,-1,.89],
 ['Kiss the chef','chest','toss',1,-.29,1,.93],
 ['Count in','beat','beat',4,.23,-1,1.12],
 ['Encore','high','high',3,-.28,1,1.08],
 ['Hand signal','sweep','low',2,.43,1,1.12],
 ['Express dispatch','watch','beckon',3,-.37,-1,1.09],
 ['After you','chest','sweep',1,.25,1,.90],
 ['Please proceed','low','point',1,-.23,-1,.95],
 ['Swim over','sweep','beckon',2,.32,-1,.96],
 ['All aboard','hail','low',3,-.16,1,.99],
 ['Objection','point','high',2,-.21,1,1.06],
 ['Billable minutes','watch','shrug',1,.33,-1,1.04],
 ['Now you see it','toss','sweep',2,.31,-1,.97],
 ['Grand reveal','chest','high',2,-.45,1,1.02]
]
export function selectGreeting(rider:number,stage:number,seed=42){
 const second=(Math.floor(stage/12)+seed+rider)&1
 return greetings[rider*2+second]
}
const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
export function greet(p:Pose,cue:Cue,u:number,weight=1){
 // A preparatory dip, leading arm, delayed response and release.
 const reach=ease(u/.24)*(1-ease((u-.58)/.42))*weight
 const dip=Math.sin(Math.PI*ease(u/.22))*weight
 if(!reach&&!dip)return
 const turn=cue[4]*reach,beat=Math.sin(Math.PI*2*cue[3]*u)
 p.twist+=turn
 p.tilt+=turn*.27
 p.look-=turn*.56
 p.lean+=.084*dip+.037*reach*(1+beat)
 p.nod+=reach*(cue[1]==='watch'?-.31:.062*beat)-dip*.085
 p.call=Math.max(p.call,reach*(.63+.31*beat))
 p.cue=cue;p.phase=u;p.intensity=weight
}

// Shoulder lift, outspread, elbow fold, wrist roll and finger curl.
// The open hand trails the elbow. The two hands never mirror mechanically.
export function signal(p:Pose,k:number){
 const cue=p.cue!
 const lead=cue[5]===k
 const u=p.phase!-(lead?0:.1)
 const weight=ease(u/.23)*(1-ease((u-.55)/(lead?.45:.35)))*p.intensity!
 const phase=2*Math.PI*cue[3]*u+(lead?0:Math.PI)
 const s=Math.sin(phase),c=Math.cos(phase)
 const flourish=ease((u-.22)/.35)
 let target:number[]
 switch(lead?cue[1]:cue[2]){
  case 'hail': target=[1.14,.76,.99+.18*c,.42*s,.09];break
  case 'beckon':target=[1.21,.32,.94+.46*s,.24*c,.33+.26*c];break
  case 'watch':target=[.5,-.04,1.49,.61,.55];break
  case 'chest':target=[.22,.11,1.63,.12,.29];break
  case 'shrug':target=[.51,.56+.14*s,1.14,.67,.08];break
  case 'high':target=[2.21,.43+.26*s,.59+.24*c,.29*s,.08];break
  case 'beat':target=[.78+.24*s,.38,.9+.51*c,.15*s,.81];break
  case 'sweep':target=[1.43-.53*flourish,.27+1.01*flourish,.31,.35,.12];break
  case 'toss':target=[.51+1.17*flourish,.29,1.56-1.19*flourish,.37*c,.76-.65*flourish];break
  case 'brim':target=[1.14,.31,1.73,.22,.27];break
  case 'low':target=[.26,.35,.96+.17*s,.49,.35];break
  case 'point':target=[1.52+.12*s,.21,.22,.05,.5];break
 }
 return {target,weight}
}
