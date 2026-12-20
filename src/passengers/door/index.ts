import type {V} from '../../contracts'

export type DoorSide=-1|1
export const swing=78*Math.PI/180
export const hinge=(side:DoorSide):V=>({x:side*.805,y:.64,z:.175})
export const seat=(side:DoorSide):V=>({x:side*.388,y:.522,z:.677})
export const sill=(side:DoorSide):V=>({x:side*.83,y:.31,z:.61})
export const doorway=(side:DoorSide):V=>({x:side*1.31,y:0,z:.973})
export const bounded=(n:number)=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0

// The easing clock is shared by the latch, wrist and moving car panels.
const ease=(t:number)=>{
 const f=bounded(t)
 return f*f*(3-2*f)
}
export const doorFraction=(t:number)=>t<.53?ease((t-.4)/.13):1-ease((t-.85)/.10)
export function handle(side:DoorSide,fraction=0):V{
 const h=hinge(side), angle=bounded(fraction)*swing
 return {
  x:h.x+side*(.084*Math.cos(angle)+.543*Math.sin(angle)),
  y:.828,
  z:h.z+.543*Math.cos(angle)-.084*Math.sin(angle),
 }
}
