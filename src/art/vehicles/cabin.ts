import type { Add, Part } from './forge'
import { strake } from './spec'
import { sign } from './cabin/sign'
import { shell } from './cabin/shell'
import { mirror, cap, interior } from './cabin/trim'

/** Door panels own their movable glazing, sash and rubber belt seals. */
export function cabin(add:Add,doors:Part[]){
 const frame=add('roof',[0,1.38,.23])
 const trim=add('interior',[0,.51,.17],'trim')
 shell(add,frame,trim,doors)
 for(const s of [-1,1]){
  mirror(frame,s)
  cap(frame,s)
 }
 interior(trim)
 sign(add('taxi_sign',[0,1.46,strake.taxiStation],'lamp'))
}
