import {type Add,type UV} from './forge'
import {envelope,across,skin,mirrored} from './fascia/shell'
import {aperture,boot,optics,radiator} from './fascia/optics'
import {valance} from './fascia/valance'

/** Both ends meet the deck, shoulders and side seam in the same datum frame.
 * Grip, damage and collision bounds remain independent of these visual details. */
export function fascias(add:Add){
 for(const s of [-1,1]){
  const front=s<0
  const face=add(front?'bumper_front':'bumper_rear',[0,.5,s*1.995])
  const {point,panel,ledge,edge,brow,skinPoint,columns}=envelope(s)
  const lens=aperture(front)
  const holes=[front?radiator(face,panel):boot(face,panel)]
  for(const k of [-1,1]){
   const cut=mirrored(lens,k)
   holes.push(cut)
   optics(add,face,front,k,panel,cut)
  }
  brow(face)
  skin(face,skinPoint,'petrol',a=>ledge(Math.abs(a)),edge,holes,[...across,...columns],front||face.spec?.livery?undefined:ribbon)
  valance(face,point,front,ledge)
 }
}

/** Continue the raised side paint onto the rear quarter. The upper and lower
 * lines meet the lamp fillet at different stations. Both are cut into it. */
function ribbon(a:number):UV{
 const t=1-Math.abs(a)
 return [.68+.43*t,.742+.594*t]
}
