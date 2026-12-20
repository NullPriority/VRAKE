import {Builder} from './builder'
import {Head} from './faces/shape'
import {expression} from './faces/expression'
import {locks} from './faces/locks'
import {gear} from './faces/gear'

/** Bake two independent poses on the head joint. The eyelid edges meet
 * over the cornea, and the call raises the brows and drops the lower lip. */
export function portrait(b:Builder,i:number){
 const face=new Head(b,i)
 face.sculpt()
 const start=b.pos.length
 expression(face)
 const morph=(blink:number,call:number)=>{
  const posed=new Builder()
  posed.joint(b.target,b.offset)
  expression(new Head(posed,i),blink,call)
  return {start,delta:posed.pos.map((v,j)=>v-b.pos[start+j])}
 }
 const blink=morph(1,0),call=morph(0,1)
 locks(face)
 gear(face)
 b.finish()
 return {blink,call}
}
