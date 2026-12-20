import type {Service} from '../contracts'
import {HZ} from '../contracts'
const smooth=(v:number)=>{const x=Math.max(0,Math.min(1,v));return x*x*(3-2*x)}
const pulse=(t:number,center:number,width:number)=>smooth(1-Math.abs(t-center)/width)
const wave=(u:number)=>Math.sin(2*Math.PI*u)

/** The door animation owns time. The pose is sampled, never integrated,
 * so skipping a render frame or pausing doesn't double a hand movement. */
export function beckon(i:number,service?:Service){
 const t=service?.phase==='boarding'?service.elapsed/HZ:0
 const side=service?.side??1
 const look=smooth(t/.29)*smooth((1.89-t)/.49)
 const e=smooth((t-.12)/.34)*smooth((1.66-t)/.39)
 let lift=.47,swipe=0,invite=0,wristRoll=0,nod=0
 switch(i){
  case 0: // Poppy cuts two upbeat accents, then drops her hand.
   invite=pulse(t,.57,.17)+pulse(t,.99,.18)
   swipe=.45*wave((t-.46)*2.3);wristRoll=-.32*invite
   nod=-.115*(pulse(t,.68,.17)+pulse(t,1.1,.17));break
  case 1: // Gus impatiently winds an imaginary timer.
   invite=.8*pulse(t,.89,.42);swipe=.28*wave(t*1.55)
   wristRoll=.64*wave(t*1.55+.24);nod=-.14*pulse(t,.51,.19);break
  case 2: // Dot traces a small orbit with her fingertips.
   lift+=.084*wave(t*1.15);swipe=.32*wave(t*1.15+.25)
   invite=pulse(t,1.15,.31);wristRoll=.38;nod=.083*wave(t*1.15);break
  case 3: // Kip rides a breaking wave.
   invite=pulse(t,.75,.29);swipe=.55*wave((t-.49)*.97)
   wristRoll=-.49*wave(t*1.1);lift+=.075*wave(t*.98);nod=.076*wave(t-.1);break
  case 4: // Velvet presents her palm, flourishes and bows.
   invite=pulse(t,1.08,.26);swipe=-.34*wave(t*.9)
   wristRoll=.75*wave((t-.38)*1.12);nod=-.19*pulse(t,1.22,.29);break
  case 5: // Brick closes a fist and pulls it upward.
   invite=smooth((t-.48)/.17);lift+=.105*pulse(t,.85,.27)-.054
   wristRoll=-.8;nod=-.105*pulse(t,.55,.22)+.088*pulse(t,.91,.24);break
  case 6: // Pip scoops three times, each one a little higher.
   invite=pulse(t,.49,.14)+pulse(t,.81,.14)+pulse(t,1.13,.14)
   lift+=.068*invite+.075*(t-.86);swipe=.12*wave(t*3.125);nod=-.088*invite;break
  case 8: // Mara calls twice before taking the wheel.
   invite=pulse(t,.745,.22)+pulse(t,1.02,.215)
   break
  case 7: // Remo salutes, then gives a sharp all-clear.
   invite=pulse(t,1.13,.18);swipe=.4-.82*smooth((t-.67)/.28)
   wristRoll=-.39;lift+=.075-.12*smooth((t-.79)/.19)
   nod=-.12*pulse(t,1.18,.16);break
 }
 return {time:t,side,e,wristRoll,swipe:e*swipe,lift:e*lift,invite,look,lean:look*(.027+.024*invite),nod:e*nod}
}
