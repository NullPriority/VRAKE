import type {V} from '../contracts'
import type {EndlessPiece} from './endless'

export type Flank=-1|1
export type JumpStreet='safe'|'stunt'
const ease=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)

/** The original receiving decks keep priority on the jump streets.
 * A short row beyond the fork and a longer one past the drop merge
 * into those decks. Stagger the outlooks on the downtown slopes and
 * open each outer connector to the bay at the last hairpin. */
export type Row=[start:number,end:number,width:number]
export function cityRows(branch:JumpStreet|'fast',flank:Flank,blue:number,alley:Flank):Row[]{
  if(branch==='fast'){
    // Leave the two diagonal movements completely clear, including
    // the tight triangular lot at the first split.
    return flank===blue
      ?[[186,294,4.8],[330,894,4.8]]
      :[[138,402,4.8],[456,558,4.8],[594,894,4.8]]
  }
  const outer=flank===(branch==='safe'?blue:-blue)
  const spans:Row[]=outer?[[42,186,5.6]]:[]
  if(flank===alley)spans.push([612,894,4.8])
  else spans.push([612,786,4.8],[834,894,4.8])
  return spans
}
export function rowWidth([start,end,width]:Row,s:number){
  return .16+(width-.16)*ease((s-start)/30)*ease((end-s)/30)
}
export function cornice([start,end]:[number,number,number?],s:number):number|undefined{
  return [11,16,20,23][Math.min(s-start,end-s-6)/6]
}

/** Reserve the straight flight corridors, not just a fixed offset along
 * a curving street. Cover approaches 12 m before each lip, departure at
 * either edge and moderate steering error. Extreme misses encounter a
 * building bank. Keep the overshoot area open through the far landing
 * before tapering the street back towards its normal width. */
export function landingPlan(street:JumpStreet,outer:number,lips:number[],line:(s:number)=>number,
                            downtown:(s:number)=>number){
  const half=street==='safe'?12:9
  const flights=lips.map(s=>{
    const start=line(s-12),h=Math.atan2(line(s)-start,12)
    const spread=12*Math.PI/180
    return {s,start,left:Math.tan(h-spread),right:Math.tan(h+spread)}
  })
  return (side:Flank,s:number)=>{
    const inside=side!==outer
    const meadow=inside&&street==='stunt'
    const begin=meadow&&s>=402?402:126
    const end=meadow&&s<=330?330:666
    const edge=line(s)+side*half
    const room=inside?side*(downtown(s)-edge)-18:284-side*edge
    let width=8
    for(const f of flights){
      const d=s-f.s
      if(d<=-96||d>=174)continue
      const projected=f.start+(d+12)*(side<0?f.left:f.right)
      const reach=half+4+side*(projected-edge)
      // The first yellow road turns back underneath the flight, so its
      // high side needs extra room for a fast straight departure.
      const limit=street==='safe'?25:f.s===228&&!inside?43:28
      const extent=13+(limit-13)*Math.tanh(Math.max(0,reach-13)/(limit-13))
      const blend=ease((d+96)/66)*ease((174-d)/72)
      width=Math.max(width,8+(extent-8)*blend)
    }
    return .16+Math.min(room,width)*ease((s-begin)/60)*ease((end-s)/54)
  }
}

/** Close the exposed vertical faces of the raised lane. At the approach
 * both decks meet, so that first side cut is a triangle, not a box.
 * The downhill face stops precisely at the lip, leaving the deck beyond
 * it clear for a short hop or a turn back in from the lower bypass. */
export function rampFaces(faces:V[],lane:EndlessPiece,ramp:EndlessPiece,last:boolean){
  const edge=(p:V,k:number)=>({...p,x:p.x+k*ramp.width/2})
  for(const k of [-1,1]){
    const a=edge(lane.a,k),b=edge(lane.b,k),p=edge(ramp.a,k),q=edge(ramp.b,k)
    if(k>0)faces.push(a,b,q)
    else faces.push(a,q,b)
    if(p.y>a.y){
      if(k>0)faces.push(a,q,p)
      else faces.push(a,p,q)
    }
  }
  if(last){
    const l=edge(lane.b,-1),r=edge(lane.b,1),p=edge(ramp.b,-1),q=edge(ramp.b,1)
    faces.push(l,p,q,l,q,r)
  }
}
