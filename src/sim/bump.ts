const rise=(t:number)=>Math.max(0,Math.min(1,t))

type Stroke={tick:number,pressure:number}
export type SpringState={edges?:Record<number,Stroke>}

/** Secondary spring for a wheel compressing over a steep curb face.
 * Latch only the struck corner for one stroke so the spring can return
 * load after the tire rolls onto the flat. The extension damper arrests
 * the follow-up oscillation. No impulse is applied without wheel contact. */
export function edgeSpring(state:SpringState,corner:number,tick:number,alignment:number,approach:number,length:number,speedSq:number){
 const impact=rise((.93-alignment)/.08)*rise((approach-3.8)/.5)*rise((speedSq-144)/217)
 let stroke=state.edges?.[corner]
 if(impact>0&&(!stroke||impact>=stroke.pressure||tick-stroke.tick>=24)){
  const edges=state.edges??={}
  stroke=edges[corner]={tick,pressure:impact}
 }
 if(!stroke)return 0
 const age=tick-stroke.tick
 if(age<0||age>=62)return 0
 const depth=rise((.345-length)/.082)
 const settle=rise((age-20)/12)*rise((62-age)/16)
 return stroke.pressure*(rise((24-age)/18)*depth*24500+Math.min(0,approach)*settle*1350)
}
