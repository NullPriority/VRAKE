import type { Add } from './forge'
import { strake } from './spec'
import { sign } from './cabin/sign'
import { shell } from './cabin/shell'
import { mirror, cap, interior } from './cabin/trim'

export function cabin(add:Add){
 const frame=add('roof',[0,1.38,.23])
 const trim=add('interior',[0,.51,.17],'trim')
 shell(add,frame,trim)
 for(const s of [-1,1]){
  mirror(frame,s)
  cap(frame,s)
 }
 interior(trim)
 sign(add('taxi_sign',[0,1.46,strake.taxiStation],'lamp'))
}
