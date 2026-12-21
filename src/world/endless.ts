import {urbanize} from '../urban'
import type {Feature} from '../urban/types'
import {prepareBrief} from '../plateau/brief'
import {buildPlateau,plateauSteps} from '../plateau/geometry'
import type {DistrictTheme,RouteOption,Solid,V} from '../contracts'
import {moduleAt,type Risk,type StreetModule,type Zone,type Connection} from './kit'
import {cityRows,cornice,landingPlan,rampFaces,rowWidth,type Flank,type Row} from './landing'

import {crossStreets,type Crossing} from './crossings'
export type {Crossing} from './crossings'

export type Branch=Risk|'shared'
/** Cuts face downhill (-Z). Width includes the projection needed to give
 * a turning car room, measured along world X. */
export type EndlessPiece=StreetModule & {
  widthA:number; widthB:number; station:number; endStation:number
  bankA:number; bankB:number; branch:Branch; leftWall:boolean; rightWall:boolean; h:number
  surface:'asphalt'|'grass'|'dirt'|'snow'; shortcut:boolean; plaza?:Flank; access?:boolean; alley?:Flank; crossing?:Crossing['branch']
}
type FareRoute=RouteOption & Required<Pick<RouteOption,'destination'|'nextPickup'|'connector'|'title'|'multiplier'>>
export type EndlessStage={
  plateau?:boolean; seed?:number;
  features?:Feature[]
  index:number; pickup:V; curb:V; heading:number; drop:V; routes:FareRoute[]
  rideSeconds:number; nextSeconds:number; base:number; title:string; solids:Solid[]; pieces:EndlessPiece[]
  connections:Connection[]; crossings:Crossing[]; theme:DistrictTheme
}
export const spacing=936,dropStation=720,commitStation=90,stageFall=120
const split=30,step=6,tail=spacing-24,opening=8
const widths={safe:24,fast:14,stunt:18,shared:3*opening}
const pi=Math.PI
const v=(x:number,y:number,z:number):V=>({x,y,z})
function ease(u:number){u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
/** Clear sidewalk measured in the same horizontal cut as a plaza.
 * Flared landing wings retain their extra asphalt beyond the curb. */
export function walkDepth(width:number){
 return Math.min(width*.89,6.7+3.1*Math.tanh(width*.055))
}
export function streetPoint(m:EndlessPiece,fraction:number,offset=0,up=0):V{
  // Each half-deck meets at a diagonal. The two diagonals originate
  // on opposite cuts, including when a banked plaza flares outward.
  const slope=Math.tan(m.bankA)
  const exit=offset>=0?Math.min(offset,fraction*m.widthB*.5):Math.min(0,offset+(1-fraction)*m.widthA*.5)
  const height=offset*slope+exit*(Math.tan(m.bankB)-slope)
  return v(mix(m.a.x,m.b.x,fraction)+offset,mix(m.a.y,m.b.y,fraction)+height+up,mix(m.a.z,m.b.z,fraction))
}

function hash(i:number,salt:number){
  let h=Math.imul((i^(i/4294967296))^salt,0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)/4294967296
}
const quarters=['Tangerine Row','Bellfoundry','Shell Steps','Canal Exchange','Lantern Market','Pearl Wharf','Cliffside','Signal Hill']
const names={
  safe:['Coast Road','Tram Loop','Sea Wall','Viaduct'],
  fast:['Kiln Cut','Freight Alley','Gate Slalom','Tannery Cut'],
  stunt:['Dry Dock Leap','Sky Ramp','Tram Jump','Rooftop Run']
}
const destinations={
  safe:['Cape Observatory','High Tide Pier','Beacon Gardens','Sunset Baths'],
  fast:['Canal Cinema','Clocktower Plaza','Exchange Hall','Central Station'],
  stunt:['Quarry Steps','Foundry Hill','Smuggler’s Point','Breakwater Fort']
}
const routes:Risk[]=['safe','fast','stunt']
function orientation(h:number,g:number){
  const s=Math.sin(-h*.5),c=Math.cos(h*.5),a=Math.sin(g*.5),b=Math.cos(g*.5)
  return {x:c*a,y:s*b,z:-s*a,w:c*b}
}

// Hermite controls are station, displacement (or descent), and optional
// derivative. Adjacent straight controls of equal slope give each ramp a
// true constant bearing across takeoff and the intended free flight.
type Control=[number,number,number?]
function profile(...points:Control[]){
  return (s:number)=>{
    if(s<=points[0][0])return points[0][1]
    for(let i=1;i<points.length;i++)if(s<=points[i][0]){
      const [a,x,m=0]=points[i-1],[b,y,n=0]=points[i]
      const t=(s-a)/(b-a)
      return mix(x,y,ease(t))+(b-a)*t*(1-t)*(m*(1-t)-n*t)
    }
    return points.at(-1)![1]
  }
}

function build(index:number,originX:number,theme:DistrictTheme):EndlessStage{
  if(!Number.isSafeInteger(index)||index<0||!Number.isFinite(originX))throw Error('Invalid downhill stage')
  const root='endless/'+index+'/'
  const pickup=v(originX,90-stageFall*index,-spacing*index)
  const curb=v(pickup.x+6.45,pickup.y+.14,pickup.z+.7)
  const pieces:EndlessPiece[]=[],solids:Solid[]=[],connections:Connection[]=[]
  const asphalt:V[]=[],grass:V[]=[],faces:V[]=[]
  const zone:Zone=(['market','canal','harbor'] as const)[index%3]
  const surface=theme==='city'?'asphalt':theme
  const variant=theme==='city'?0:theme==='dirt'?19283:45289
  const random=(salt:number)=>hash(index,salt^variant)
  const roll=(salt:number,a:number,b:number)=>mix(a,b,random(salt))
  const side=index===0||random(97)<.5?-1:1
  const out={safe:side,fast:0,stunt:-side,shared:0}
  const arrival={safe:side*Math.round(roll(12,154,204)),fast:Math.round(roll(18,-26,26)),stunt:-side*Math.round(roll(19,154,202))}
  const a=roll(23,.22,.38),b=roll(31,.23,.43)
  const c=roll(38,.26,.42),d=roll(42,.24,.38)
  const left=random(52)<.5?1:-1
  const meadow=roll(55,14,20)
  const redOffset=left*roll(56,theme==='dirt'?14:9,theme==='snow'?12:17)
  const rides={
    safe:profile([90,20],[174,69,a],[282,69+108*a,a],[360,roll(10,128,158)],
      [432,111,b],[552,111+120*b,b],[630,roll(11,172,215)],[702,Math.abs(arrival.safe)]),
    fast:profile([144,0],[210,redOffset],[288,-.85*redOffset],[366,.55*redOffset],
      [432,-left*roll(58,5,14)],[492,left*roll(59,9,15)],[564,-.71*redOffset],[624,arrival.fast]),
    stunt:profile([90,17],[168,62,c],[258,62+90*c,c],[294,94],[330,78],
      [366,78+meadow],[402,78],[432,91,d],[516,91+84*d,d],[552,91+102*d],
      [594,roll(20,132,147)],[636,roll(21,106,130)],[702,Math.abs(arrival.stunt)])
  }
  // Positive values are metres below the common pickup. Blue has two
  // troughs followed by climbs. Red trades the jumps for a direct run.
  const grade={
    safe:profile([90,7,.12],[150,19],[198,14],[222,15,.08],[270,26,.34],
      [336,43],[408,34],[462,43,.06],[486,45,.1],[540,60,.36],
      [594,81,.27],[660,96,.17],[702,102]),
    fast:profile([90,7,.12],[198,22,.16],[306,44,.19],[438,56,.07],
      [546,76,.21],[654,97,.12],[702,102]),
    stunt:profile([90,7,.12],[156,19,.14],[204,23,.04],[228,24,.07],[270,34,.38],
      [330,46,.11],[402,54,.12],[456,60,.08],[480,62,.09],[522,73,.4],
      [588,86,.14],[660,98,.13],[702,102])
  }
  const startGrade=profile([12,0],[90,7,.12])
  const endGrade=profile([738,102],[816,111,.18],[906,stageFall])
  const connectors=routes.map((risk,i)=>{
    const x=arrival[risk],sign=random(70+i)<.5?-1:1
    const end=x-sign*Math.round(roll(80+i,8,24))
    return profile([738,x],[810,x+sign*roll(90+i,18,29)],[906,end])
  })
  const lips={safe:[222,486],stunt:[228,480],fast:[],shared:[]}
  function width(branch:Branch,s:number){
    if(branch==='shared')return widths.shared
    const full=branch==='fast'?16-2*ease((s-144)/30)*ease((624-s)/30):widths[branch]
    return mix(mix(opening,full,ease((s-split)/(commitStation-split))),24,ease((s-666)/36))
  }
  function center(branch:Branch,s:number){
    if(branch==='shared')return 0
    if(s<=commitStation)return out[branch]*(width(branch,s)+width('fast',s))/2
    if(s>=dropStation)return connectors[routes.indexOf(branch)](s)
    return (out[branch]||1)*rides[branch](s)
  }
  function altitude(branch:Branch,s:number){
    const fall=branch==='shared'||s<=commitStation?startGrade(s):s>=dropStation?endGrade(s):grade[branch](s)
    return pickup.y-fall
  }
  function point(branch:Branch,s:number){return v(originX+center(branch,s),altitude(branch,s),pickup.z-s)}
  function bank(branch:Branch,s:number){
    if(branch==='shared')return 0
    // Rolling a wide street by even a few degrees at a single cut raises
    // its outer rail by a metre. Average the bend over several cuts and
    // wind the bank out well ahead of every changing-width section.
    const [start,end]=s>=738?[738,906]:branch==='fast'?[174,594]:[commitStation,666]
    if(s<=start||s>=end)return 0
    const x=(t:number)=>center(branch,t)
    const curve=(t:number)=>Math.tanh((x(t+12)-2*x(t)+x(t-12))*42/144)
    const k=(curve(s-12)+4*curve(s-6)+6*curve(s)+4*curve(s+6)+curve(s+12))/16
    const gain=branch==='stunt'?.095-.055*ease((s-558)/36)*ease((702-s)/36):.095
    let roll=-gain*k*ease((s-start)/36)*ease((end-s)/36)
    // The grass chord and paved switchback must share a level seam.
    // Avoid a brief reverse bank between its exit and the second ramp.
    if(branch==='stunt'&&s>=228&&s<=480)roll=0
    for(const lip of lips[branch]){
      if(s<=lip)roll*=ease((lip-30-s)/36)
      if(s>lip&&s<lip+96){
        const landing=branch==='stunt'?32:54
        const direction=branch==='safe'&&lip===222?-1:1
        const receiver=direction*out[branch]*(branch==='stunt'?.19:.105)*ease((s-lip)/landing)
        return mix(receiver,roll,ease((s-lip-54)/42))
      }
    }
    return roll
  }
  function block(id:string,family:string,kind:'wall'|'prop',p:V,size:V,h=0,g=0){
    solids.push({id,kind,p,size,q:orientation(h,g),family})
  }
  function rail(m:EndlessPiece,side:number){
    const a=streetPoint(m,0,side*m.widthA/2,.55)
    const b=streetPoint(m,1,side*m.widthB/2,.55)
    const dx=b.x-a.x,dz=a.z-b.z,dy=b.y-a.y
    block(m.id+'/edge/'+side,'rail','wall',v((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2),
      v(.34,1.32,Math.hypot(dx,dy,dz)+.13),Math.atan2(dx,dz),Math.atan2(dy,Math.hypot(dx,dz)))
  }
  function facade(m:EndlessPiece,k:Flank,height?:number){
    const a=streetPoint(m,0,k*m.widthA/2),b=streetPoint(m,1,k*m.widthB/2)
    const dx=b.x-a.x,dz=a.z-b.z,h=Math.atan2(dx,dz)
    const depth=5,push=k*(depth/2-.18)
    // Upright store fronts overlap at their ends and extend below the
    // lower corner. The visible building and its collider share this OBB.
    const bottom=Math.min(a.y,b.y)-2
    const top=Math.max(a.y,b.y)+(height??(24+(Math.floor(m.station/42)+index)%3*3))
    const p=v((a.x+b.x)/2+push*Math.cos(h),(top+bottom)/2,(a.z+b.z)/2+push*Math.sin(h))
    block(m.id+'/facade','facade','wall',p,v(depth,top-bottom,Math.hypot(dx,dz)+.85),h)
  }
  const inside=(risk:Risk):Flank=>center(risk,810)>arrival[risk]?-1:1
  const lots=new Map<string,Row[]>()
  if(theme==='city')for(const risk of routes)for(const k of [-1,1] as const){
    lots.set(risk+'/'+k,cityRows(risk,k,side,inside(risk)))
  }
  function row(branch:Branch,s:number,k:number){
    return lots.get(branch+'/'+k)?.find(([start,end])=>s>=start&&s<end)
  }
  function openSide(branch:Branch,s:number,side:number){
    if(row(branch,s,side))return true
    if(branch==='shared'||branch==='fast'||s<126||s>=666)return false
    return branch==='safe'||side===out.stunt||s<330||s>=402
  }
  function piece(s:number,branch:Branch,layer:'road'|'jump'|'grass'='road',lift=0,finish=0){
    const end=s+step,common=branch==='shared',split=s>=commitStation
    const jump=layer==='jump',shortcut=layer==='grass'
    const a=point(branch,s),b=point(branch,end)
    let widthA=width(branch,s),widthB=width(branch,end)
    const outside=out[branch]
    const inMeadow=branch==='stunt'&&s>=330&&end<=402
    if(shortcut){
      // The straight inside chord and the paved bend share an edge. The
      // verge tapers to a rail thickness, avoiding zero-area triangles.
      const chord=originX+outside*(78-9-.16)
      widthA=Math.abs(a.x-chord)-widthA/2
      widthB=Math.abs(b.x-chord)-widthB/2
      a.x=chord+outside*widthA/2;b.x=chord+outside*widthB/2
    }
    a.y+=lift;b.y+=finish
    const h=Math.atan2(b.x-a.x,step)
    const id=root+branch+'/'+(layer==='road'?'':layer+'/')+s
    const base=moduleAt(id,a,h,{width:(widthA+widthB)/2,kind:jump?'launch':a.y===b.y?'straight':'grade',
      length:Math.hypot(b.x-a.x,b.z-a.z),rise:b.y-a.y,risk:common?'safe':branch,zone})
    base.b=b
    base.ports[0]={id:id+'/entry',p:a,heading:pi,width:widthA}
    base.ports[1]={id:id+'/exit',p:b,heading:0,width:widthB}
    const wall=(k:number)=>!jump&&(shortcut?k===-outside:!inMeadow&&!openSide(branch,s,k)&&(common||split||k===outside))
    const m:EndlessPiece={...base,widthA,widthB,station:s,endStation:end,h,branch,bankA:bank(branch,s),bankB:bank(branch,end),
      leftWall:wall(-1),rightWall:wall(1),shortcut,surface:shortcut?'grass':surface}
    pieces.push(m)
    const l=streetPoint(m,0,-widthA/2),r=streetPoint(m,0,widthA/2)
    const left=streetPoint(m,1,-widthB/2),right=streetPoint(m,1,widthB/2)
    const deck=shortcut?grass:asphalt
    deck.push(l,a,b,l,b,left,a,r,right,a,right,b)
    if(m.leftWall)rail(m,-1)
    if(m.rightWall)rail(m,1)
    return m
  }
  function link(from:EndlessPiece,to:EndlessPiece,extra=''){
    const port=extra?{...to.ports[0],heading:0,id:from.id+'/'+extra}:from.ports[1]
    if(extra)from.ports.push(port)
    connections.push({from:port.id,to:to.ports[0].id})
  }
  function plaza(road:EndlessPiece,k:Flank,widthA:number,widthB:number,height?:number){
    const {branch,station,endStation,zone}=road
    const cut=(f:number,width:number,bank:number)=>{
      const p=streetPoint(road,f,k*(f?road.widthB:road.widthA)/2)
      // Match the actual edge of the original deck. Carry its camber
      // onto the apron, capping added rise on very wide runouts.
      const rise=5*Math.tanh(width/5)*Math.tan(bank)
      return {p:v(p.x+k*width/2,p.y+k*rise/2,p.z),roll:Math.atan(rise/width)}
    }
    const {p:a,roll:bankA}=cut(0,widthA,road.bankA),{p:b,roll:bankB}=cut(1,widthB,road.bankB)
    const h=Math.atan2(b.x-a.x,step),id=road.id+'/plaza/'+k
    const base=moduleAt(id,a,h,{width:(widthA+widthB)/2,kind:'grade',risk:road.risk,zone,
      length:Math.hypot(b.x-a.x,step),rise:b.y-a.y})
    const m:EndlessPiece={...base,b,branch,station,endStation,h,widthA,widthB,bankA,bankB,
      leftWall:k<0,rightWall:k>0,shortcut:false,surface,plaza:k}
    m.ports=[{id:id+'/entry',p:a,heading:pi,width:widthA},{id:id+'/exit',p:b,heading:0,width:widthB}]
    pieces.push(m)
    const l=streetPoint(m,0,-widthA/2),r=streetPoint(m,0,widthA/2)
    const left=streetPoint(m,1,-widthB/2),right=streetPoint(m,1,widthB/2)
    asphalt.push(l,a,b,l,b,left,a,r,right,a,right,b)
    facade(m,k,height)
    return m
  }
  let apron=piece(-24,'shared')
  for(let s=-18;s<split;s+=step){
    const next=piece(s,'shared')
    link(apron,next)
    apron=next
  }
  const options=routes.map((risk,i):FareRoute=>{
    const via=[pickup,v(originX,pickup.y,pickup.z-12)]
    const connector:V[]=[]
    const path=new Map<number,EndlessPiece>()
    let prev=apron
    for(let s=split;s<tail;s+=step){
      const m=piece(s,risk)
      path.set(s,m)
      link(prev,m,s===split?risk:'')
      prev=m
      if(s<=dropStation){
        const p={...m.a}
        if(s<commitStation)p.x=mix(originX,p.x,ease((s-12)/60))
        via.push(p)
      }
      if(s>=dropStation)connector.push(m.a)
      if(risk==='fast'){
        const crate=[192,306,384,534,606].indexOf(s)
        if(crate>=0){
          const x=(crate%2?-1:1)*(m.width/2-roll(112+crate,1.6,2.8))
          block(m.id+'/crate','crate','prop',streetPoint(m,.5,x,.49),v(1,.98,1),m.h)
        }
      }
    }
    connector.push(prev.b)
    const nextPickup=point(risk,spacing)
    connector.push(nextPickup)
    for(const lip of lips[risk]){
      let rise=0,prev=path.get(lip-30)!
      const slope=risk==='safe'?roll(lip,.105,.15):roll(lip,.155,.195)
      const first=lip===222?0:-.012
      for(const [j,g] of [first,.028-first,.103,slope].entries()){
        const s=lip-24+j*step
        const lane=path.get(s)!
        const lift=rise
        rise+=lane.a.y-lane.b.y+step*g
        const ramp=piece(s,risk,'jump',lift,rise)
        rampFaces(faces,lane,ramp,j===3)
        link(prev,ramp,j?'':'ramp')
        prev=ramp
      }
    }
    // Extend the inside shoulder on the last S to cover the straight
    // chord. Keep both routes on one deck, including at the two merges.
    const alley=inside(risk)
    const chord=(s:number)=>mix(arrival[risk],nextPickup.x-originX,Math.max(0,Math.min(1,(s-738)/168)))
    const cut=new Map<number,EndlessPiece>()
    if(risk!=='fast'||theme==='city'){
      const plan=risk==='fast'?undefined:landingPlan(risk,out[risk],lips[risk],s=>center(risk,s),s=>center('fast',s))
      for(const side of [-1,1] as const){
        let last:EndlessPiece|undefined
        for(const m of path.values())if(openSide(risk,m.station,side)){
          const lot=row(risk,m.station,side)
          const inner=theme==='city'&&side===alley&&m.station>=738&&m.station<894
          const size=(s:number)=>Math.max(
            inner?side*(chord(s)-center(risk,s))-12+5.25:0,
            lot?rowWidth([lot[0],lot[1],lot[2]+3.75+1.2*random(705+i*2+side)],s):0,
            plan&&s>=126&&s<=666?plan(side,s):0)
          let height=lot&&(risk==='fast'||m.station<126||m.station>=666)?cornice(lot,m.station):undefined
          // The existing inner wings also become short corner shops at
          // the fork, grass cut and each end of the cross streets.
          if(theme==='city'&&risk!=='fast'&&side!==out[risk]&&m.station>=126&&m.station<666){
            const s=m.station
            if(risk==='safe')height=cornice(s<138?[126,138]:[186,894],s)
            else if(s<306||s>=318)height=cornice(s<330?[126,330]:[456,894],s)
          }
          const wing=plaza(m,side,size(m.station),size(m.endStation),height)
          if(inner){
            wing.alley=side
            cut.set(m.station,wing)
          }
          if(last&&last.endStation===m.station)link(last,wing)
          last=wing
        }
      }
    }
    let shortcut:V[]|undefined
    if(theme==='city'){
      const onWing=(s:number,inset:number)=>{
        const m=cut.get(s)!
        return streetPoint(m,0,alley*(inset-m.widthA/2))
      }
      shortcut=connector.map(p=>{
        const s=pickup.z-p.z
        if(s<=738||s>=906)return p
        const offset=originX+chord(s)-p.x
        return Math.abs(offset)<=12?streetPoint(path.get(s)!,0,offset):onWing(s,alley*offset-12)
      })
      // Low island beyond the main traffic line. Align the curb to the
      // local grade and retain a full car width on either side of it.
      const a=onWing(804,3.4),b=onWing(816,3.4),middle=onWing(810,3.4)
      const dx=b.x-a.x,span=Math.hypot(dx,12)
      block(root+risk+'/island','island','wall',middle,v(1.1,.24,10),
        Math.atan2(dx,12),Math.atan2(b.y-a.y,span))
    }
    const distance=via.slice(1).reduce((d,p,j)=>d+Math.hypot(p.x-via[j].x,p.z-via[j].z,p.y-via[j].y),0)
    const name=names[risk][(index+i)%4],title=destinations[risk][Math.floor(random(44+i)*4)]
    return {id:risk,name,title,risk,distance:Math.round(distance),seconds:[40,33,45][i],via,
      destination:via.at(-1)!,connector,shortcut,nextPickup,multiplier:[1,1.5,1.75][i]}
  })
  let turf:EndlessPiece|undefined
  for(let s=330;s<402;s+=step){
    const next=piece(s,'stunt','grass')
    if(turf)link(turf,next)
    turf=next
  }
  block('waiting/'+index,'waiting','wall',v(curb.x,curb.y+.25,curb.z),v(1.3,.86,1.75))
  const crossings=crossStreets(root,pieces,solids,asphalt,link,streetPoint,block)
  const road=(points:V[],surface:EndlessPiece['surface']):Solid=>({id:root+surface,family:'ribbon',kind:'road',
    surface,p:v(0,0,0),size:v(1,1,1),q:orientation(0,0),points})
  solids.unshift(road(asphalt,surface),road(grass,'grass'))
  solids.push({id:root+'ramp-face',kind:'road',family:'ramp-face',p:v(0,0,0),size:v(1,1,1),q:orientation(0,0),points:faces})
  return {index,pickup,curb,heading:0,drop:options[0].destination,routes:options,rideSeconds:48,nextSeconds:15,
    base:index%4===3?1200:900,title:quarters[index%quarters.length],solids,pieces,connections,crossings,theme}
}

const recent=new Map<string,EndlessStage>()
function cache(key:string,value:EndlessStage){
 if(recent.size===6&&!recent.has(key))recent.delete(recent.keys().next().value!)
 recent.set(key,value)
 return value
}
// Build only a known successor. Publish the cache entry atomically, never
// a partially constructed road. All non-streaming callers can still use stage.
export function* warmStage(index:number,x:number,theme:DistrictTheme='city',seed=42){
 const key=theme+'/'+index+'/'+x+'/'+seed
 if(recent.has(key))return
 const leg=yield* plateauSteps(index,x,theme,seed)
 if(!recent.has(key))cache(key,prepareBrief(leg))
}
export function stage(index:number,originX=0,theme:DistrictTheme='city',plateauSeed?:number):EndlessStage{
  const key=theme+'/'+index+'/'+originX+'/'+(plateauSeed??'classic')
  const found=recent.get(key)
  if(found)return found
  const value=plateauSeed===undefined?urbanize(build(index,originX,theme)):prepareBrief(buildPlateau(index,originX,theme,plateauSeed))
  // The apron may have become a street entrance. Do not draw a curb or
  // advertise a solid wall in front of the newly connected drivable deck.
  const fronts=new Set(value.solids.filter(o=>o.family==='facade').map(o=>o.id))
  for(const m of value.pieces)if(m.plaza&&(m.leftWall||m.rightWall)&&!fronts.has(m.id+'/facade')){
    m.access=true
    m.leftWall=m.rightWall=false
  }
  return cache(key,value)
}
