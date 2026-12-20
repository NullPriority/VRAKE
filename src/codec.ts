import type {Actions} from './contracts'
export const FRAME_BYTES=11
const flags=['handbrake','kick','clamp','trim','recover'] as const
const axes=['steer','pitch','roll'] as const
const pedals=['throttle','brake'] as const
/** v1 local practice recorder, little-endian. Reject malformed floats and reserved bits. */
export function encode(a:Actions){
 const view=new DataView(new ArrayBuffer(FRAME_BYTES))
 for(const k of [...axes,...pedals]) if(!Number.isFinite(a[k]))throw Error('Invalid vehicle axis')
 axes.forEach((k,i)=>view.setInt16(2*i,Math.round(Math.max(-1,Math.min(1,a[k]))*32767),true))
 pedals.forEach((k,i)=>view.setUint16(6+2*i,Math.round(Math.max(0,Math.min(1,a[k]))*65535),true))
 view.setUint8(10,flags.reduce((mask,k,i)=>mask|(+a[k]<<i),0))
 return view
}
export function decode(view:DataView){
 if(view.byteLength!==FRAME_BYTES||view.getUint8(10)>31)throw Error('Invalid practice input')
 const a={} as Actions
 axes.forEach((k,i)=>{a[k]=view.getInt16(2*i,true)/32767;if(a[k]<-1)throw Error('Invalid signed axis')})
 pedals.forEach((k,i)=>a[k]=view.getUint16(6+2*i,true)/65535)
 flags.forEach((k,i)=>a[k]=!!(view.getUint8(10)&1<<i))
 return a
}
