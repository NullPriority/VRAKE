import * as T from 'three/webgpu'
import type {Solid} from '../../contracts'
import {Batch,iron,navy,amber,concrete} from './kit'

/** Galvanized traffic barriers and quay rails share the physical OBB.
 * Raised lights and braces stay inside its plan, out of the driving lanes. */
export function barrier(b:Batch,s:Solid){
 const quat=new T.Quaternion().copy(s.q),size=s.size
 const wall=size.x>size.z
 const length=wall?size.x:size.z,width=wall?size.z:size.x
 const at=(x:number,y:number,d:number)=>new T.Vector3(wall?d:x,y,wall?-x:d).applyQuaternion(quat).add(s.p)
 const half=size.y*.5
 const from=-length*.5, to=length*.5
 const count=Math.max(1,Math.round(length/2.48)), stride=length/count
 const band=s.p.y>9?0xab5035:s.p.y>6?0xbf7c39:0x1d6975
 b.beam(at(0,-.214,from),at(0,-.214,to),width,concrete,size.y-.42)
 b.beam(at(0,half-.36,from),at(0,half-.36,to),width+.019,0xcfbda2,.097)
 b.beam(at(0,half-.21,from),at(0,half-.21,to),.083,navy,.095)
 b.beam(at(0,half-.061,from),at(0,half-.061,to),.136,iron,.106)
 const q=wall?quat.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2)):quat
 const e=new T.Euler().setFromQuaternion(q,'YXZ')
 for(let i=0;i<count;i++){
  const d=from+stride*(i+.5)
  b.piece(at(0,half-.254,d),.136,.508,.123,iron,-e.y,e.x,e.z)
  b.piece(at(0,half-.51,d),width+.015,.153,stride-.021,i%3===1?0xdfd9c9:band,-e.y,e.x,e.z)
  if(i%2===0)b.piece(at(0,half-.118,d),.159,.086,.193,amber,-e.y,e.x,e.z)
 }
}
