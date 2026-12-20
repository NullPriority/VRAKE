import {mix,TAU,type P} from '../builder'
import {Head,gold,ash,sides,wave} from './shape'
import {lock} from './locks'
import {palette} from '../style'

function workshop(h:Head){
 const warm=0xff8023,strap=0xb53c12,bronze=0x965a2e
 h.b.finish(.66)
 const headband=(t:number,v:number):P=>{
  const a=TAU*t
  return [(112+4*wave(1,v))*Math.sin(a),128+45*Math.cos(a)+28*v+6*Math.sin(a),4-(104+5*wave(1,v))*Math.cos(a)]
 }
 h.grid(warm,32,4,headband,(_,v)=>.71+.28*Math.sin(v*Math.PI),true)
 for(const v of [0,1])h.trace(strap,23,t=>headband(t,v),()=>1.41,4)
 // Tied bow and paired tapered silk ends above one temple.
 lock(h,[[88,171,-18],[112,192,-31],[119,215,-14],[136,235,14]],[7,19,13,.21],warm,.76)
 lock(h,[[91,167,-14],[118,147,-21],[129,118,-21],[150,109,7]],[7,18,13,.12],warm)
 h.ball(strap,[111,174,-29],[17,16,14])
 lock(h,[[112,158,-34],[124,174,-38],[114,189,-36]],[4,7,4],warm)
 h.b.finish(.39,.44,.16)
 for(const s of sides){
  // Tilt each individual brass barrel along the forehead and outward.
  const at=(x:number,y:number,z:number):P=>[s*(50+x*.923)-.054*y,179+y*.88+s*5-z*.2,-109+z+.32*x+.35*y]
  const sections=[[45,33,24],[49,37,13],[48,36,1],[47,35,-7],[44,32,-9],[41,29,-8],[39,27,-5]]
  const ring=(j:number,t:number):P=>{
   const [w,h,z]=sections[j]
   const p=(a:number)=>Math.sign(a)*Math.pow(Math.abs(a),.69)
   return at(w*p(Math.cos(t*TAU)),h*p(Math.sin(t*TAU)),z)
  }
  for(const [a,b,c] of [[0,2,ash],[2,5,bronze],[5,6,gold]]){
   h.grid(c,24,b-a,(u,v)=>ring(a+Math.round((b-a)*v),u),(_,v)=>.7+.31*v,true)
  }
  h.trace(gold,22,u=>ring(4,u),()=>1.3,4)
  h.b.finish(.189,.45,.48)
  h.grid(0x97441a,24,5,(u,v)=>{
   const outer=ring(6,u),center=at(0,0,-15)
   return [mix(outer[0],center[0],v),mix(outer[1],center[1],v),mix(outer[2],center[2],v)-2.75*wave(1,v)]
  },(t,v)=>.71+.55*v+.47*Math.sin(t*TAU),true)
  h.trace(0xffcf67,7,t=>at(22*s*(t-.82),11+7*wave(1,t),-13),t=>.3+1.9*wave(.5,t),5)
  h.ball(0xffec9f,at(-11*s,6,-14),[4,4,2],8,4)
  h.b.finish(.49,.31,.11)
  h.line(ash,[at(41,1,11),at(57,0,25),[112*s,145,-12]],[9,8,7],7)
 }
 h.line(ash,[[-11,170,-117],[0,178,-121],[10,172,-118]],5,7)
}

function sailor(h:Head){
 const teal=palette[1].coat,band=0x13374c
 h.b.finish(.75)
 // Soft peaked harbor cap with a stitched brim and fouled anchor.
 const rows=[
  [135,112,121,4],[140,113,122,4],[152,115,121,4],[164,117,121,4],
  [174,125,123,-4],[194,122,115,-6],[216,105,103,-1],[232,78,83,-1],
  [242,39,48,-8],[245,3,5,-9]
 ]
 const top=(t:number,v:number):P=>{
  const a=t*TAU
  const [y,x,z,off]=rows[Math.round(v*(rows.length-1))]
  const ripple=wave(1,v)*Math.sin(8*a+3*v)
  return [Math.sin(a)*(x+3*ripple)+12*v,y+5*Math.sin(a)+3*ripple,off-Math.cos(a)*(z+1.6*ripple)]
 }
 h.grid(teal,28,rows.length-1,top,(u,v)=>.8+.21*v+.09*Math.cos(TAU*u*5),true)
 const peak=(t:number,q:number):P=>{
  const x=t*2-1
  return [109*x,150+4*x-14*x*x-9*q,-41-65*(1-x*x)**.6-q*(19+48*Math.sqrt(Math.max(0,1-x*x)))]
 }
 h.grid(teal,22,4,peak)
 h.trace(band,22,u=>peak(u,1),()=>3.61)
 h.trace(gold,22,u=>peak(u,.93),()=>1,4)
 h.grid(band,32,1,(t,v)=>[Math.sin(t*TAU)*116,135+v*18+5*Math.sin(t*TAU),-Math.cos(t*TAU)*125+4],undefined,true)
 h.b.finish(.33,.63,.21)
 h.trace(gold,20,t=>{
  const a=(2*t-1)*1.49
  return [121*Math.sin(a),155+4*Math.sin(a)+8*Math.cos(a)**2,-129*Math.cos(a)+1]
 },()=>2.65,6)
 // The crest is a hand-built raised copper anchor.
 const symbol=(x:number,y:number):P=>[x-1,191+y,-128+y*.33+.22*Math.abs(y)+.001*x*x]
 h.trace(gold,12,t=>symbol(5*Math.cos(t*TAU),14+5*Math.sin(t*TAU)),()=>1.83,5)
 h.line(gold,[symbol(0,9),symbol(0,-16)],2.14)
 h.line(gold,[symbol(-9,3),symbol(9,3)],1.89)
 for(const s of sides){
  h.line(gold,[symbol(0,-16),symbol(s*12,-9),symbol(s*15,-4)],[2.6,2.2,1.64])
  h.line(gold,[symbol(10*s,-5),symbol(s*15,-3),symbol(s*16,-9)],1.56)
  h.ball(gold,[110*s,158+s*4,-32],[5,5.2,5.21])
 }
}

function scarf(h:Head){
 const red=0xbc1918,tangerine=0xe82f27
 h.b.finish(.78)
 const drape=(u:number,v:number):P=>{
  const a=TAU*u,k=Math.cos(a),s=Math.sin(a)
  const end=125+56*k+7*s+3*Math.sin(3*a)
  const y=mix(end,244,Math.sin(v*Math.PI*.5))
  const radius=Math.sqrt(Math.max(0,1-(Math.max(0,y-143)/101)**2))
  const fold=(Math.sin(TAU*v*3+s)*1.6+2.4*Math.sin(6*a-3*v))*wave(.63,v)
  return [s*(114*radius+fold)+6*v,y,15-(128*radius+fold)*k]
 }
 h.grid(red,32,13,drape,(u,v)=>.81+.21*Math.sin(10*TAU*u+8*v)+.15*v,true)
 h.trace(tangerine,36,u=>drape(u,0),()=>3.6)
 // Flower repeats conform to the folds. No image maps or transparency.
 for(const [u,v] of [[.04,.21],[.116,.1],[.185,.32],[.225,.13],[.283,.26],[.354,.36],[.388,.177],[.42,.57],[.52,.25],[.598,.31],[.66,.15],[.729,.32],[.82,.16]]){
  const dx=.017,dy=.063
  const radial=(t:number,f:number):P=>{
   const a=t*TAU,w=(.67+.33*Math.cos(5*a))*f
   const p=drape(u+dx*Math.cos(a)*w,v+dy*Math.sin(a)*w)
   return [p[0]+2.4*Math.sin(TAU*u),p[1]+1.5,p[2]-2.4*Math.cos(TAU*u)]
  }
  h.grid(0xffd595,20,1,radial,undefined,true)
 }
 h.ball(red,[103,82,78],[19,26,24])
 for(const s of sides){
  const path:P[]=[[103,88,78],[125,86+8*s,102],[143,71+25*s,126],[152,55+47*s,145]]
  lock(h,path,[10,17,14,.61],tangerine,.7)
  h.trace(0xffca81,5,u=>[125+15*u,86+8*s-u*(15-17*s),92+23*u],u=>.62+2.3*wave(.67,u),5)
 }
}

function scholar(h:Head){
 const shell=0x2c2020
 h.b.finish(.275,.42,.25)
 for(const s of sides){
  // Dark tortoiseshell circular rims with bronze hinges. Open lens area.
  const rim=(u:number):P=>{
   const c=Math.cos(TAU*u),q=Math.sin(TAU*u)
   return [s*(40+33*c),108+31*q+1.21*c,-119+6.4*c-1.9*q]
  }
  h.trace(shell,26,rim,u=>3.08+.77*Math.sin(TAU*u),7)
  h.line(shell,[[s*70,113,-112],[s*81,115,-108],[s*94,115,-51],[s*95,111,-12],[s*92,104,12]],3.4)
  h.ball(gold,[s*76,115,-114],[3.35,1.83,1.91],7,4)
  h.trace(0x96633b,6,u=>rim(.57+.16*u),u=>.071+.71*wave(.81,u),4)
 }
 h.line(shell,[[-8,111,-125],[0,115,-128],[8,111,-125]],3.54,6)
}

export function gear(h:Head){
 ;[workshop,sailor,scarf,scholar][h.i](h)
 h.b.finish()
}
