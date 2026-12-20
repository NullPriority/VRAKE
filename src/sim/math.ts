import type {Quat,V} from '../contracts'
export const vec=(x=0,y=0,z=0):V=>({x,y,z})
export const identity:Quat={x:0,y:0,z:0,w:1}
export const sum=(a:V,b:V):V=>vec(a.x+b.x,a.y+b.y,a.z+b.z)
export const sub=(a:V,b:V):V=>vec(a.x-b.x,a.y-b.y,a.z-b.z)
export const scale=(a:V,k:number):V=>vec(a.x*k,a.y*k,a.z*k)
export const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z
export const norm=(a:V)=>Math.sqrt(dot(a,a))
export const unit=(a:V)=>scale(a,1/Math.max(norm(a),1e-8))
export const cross=(a:V,b:V)=>vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
export const invert=(q:Quat):Quat=>({x:-q.x,y:-q.y,z:-q.z,w:q.w})
export const mul=(q:Quat,r:Quat):Quat=>({...sum(cross(q,r),sum(scale(q,r.w),scale(r,q.w))),w:q.w*r.w-dot(q,r)})
export const rotate=(q:Quat,v:V)=>sum(v,scale(cross(q,sum(cross(q,v),scale(v,q.w))),2))
export const clamp=(x:number,m:number)=>Math.max(-m,Math.min(x,m))
export const limit=(v:V,m:number)=>scale(v,Math.min(1,m/Math.max(norm(v),1e-8)))
