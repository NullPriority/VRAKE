import type {Builder} from './builder'
import {Head} from './faces/shape'
import {expression} from './faces/expression'
import {locks} from './faces/locks'
import {gear} from './faces/gear'

/** One sculpt and one expression per adult. Each vertex remains on the
 * existing head joint, including the hand-shaped locks and facial accents. */
export function portrait(b:Builder,i:number){
 const face=new Head(b,i)
 face.sculpt()
 expression(face)
 locks(face)
 gear(face)
 b.finish()
}
