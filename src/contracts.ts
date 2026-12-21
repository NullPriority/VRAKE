/** Shared metric, right-handed world. Datum at axle midpoint projected on ground. -Z forward. */
export type V = {x:number;y:number;z:number}
export type Quat = V & {w:number}
export type POSE = {p:V;q:Quat}
export type DetachedWheel = POSE & {index:number;v:V;omega:V;epoch:number;tick:number}
export const HZ = 120
export type Mode = 'yard'|'descent'|'fare'
/** Normalized [-1,1] signed axes, positive right / nose up / roll right, pedals [0,1]. Tools are edges. */
export interface Actions { steer:number; throttle:number; brake:number; pitch:number; roll:number; handbrake:boolean; kick:boolean; clamp:boolean; trim:boolean; recover:boolean }
export const neutral = ():Actions=>({steer:0,throttle:0,brake:0,pitch:0,roll:0,handbrake:false,kick:false,clamp:false,trim:false,recover:false})
export type Tool = 'kick'|'clamp'|'trim'
/** Full size OBB centered at p. Props have family. Traffic updated explicitly each tick. */
export type Surface='asphalt'|'gravel'|'grass'|'dirt'|'snow'|'rumble'|'paint'
export type DistrictTheme='city'|'dirt'|'snow'
export type Solid = POSE & {id:string; size:V; kind:'road'|'wall'|'prop'|'traffic'; family?:string;surface?:Surface;points?:V[];velocity?:V}
export type SetupOptions={plateau?:boolean;tune?:import('./garage/build').Tune;drivetrain:'awd'|'rwd';seed:number;showcase?:boolean;theme?:DistrictTheme;sandbox?:boolean;driver?:number;guidance?:'street'|'full'}
export type Track = {mode:Mode;spawn:POSE; solids:Solid[];endless?:boolean;cinematic?:boolean}&Partial<SetupOptions>
export type Wheel = {center:V; steer:number; spin:number; contact:boolean; failed:boolean; load:number;contactPoint?:V;lateralSlip?:number;slipSpeed?:number;locked?:boolean;surface?:Surface}
export type Dent = {section:number;p:V;n:V;shear:V;depth:number;radius:number}
export type Rebound = {tick:number;id:string;normal:V;incoming:number;outgoing:number;before:number;after:number}
export type Impact = {part?:string;normal?:V;relative?:V;breakaway?:boolean;id:string; speed:number; impulse:number; point:V; direct:boolean}
/** wheel centers in car local space; FL FR RL RR. damage corners normalized in same order. speed in m/s, angular velocity world rad/s */
export type Drift = {perfect?:boolean;slip:number;active:boolean;chain:number;boost:number;charge:number;cooldown:number}
export type Car = POSE & Partial<SetupOptions> & {spinStop?:{phase:'turn'|'release'|'catch'|'stopped';degrees:number;entry:number;tick:number};carrier?:POSE;v:V;omega:V;speed:number;airborne:boolean;roof:boolean;wheels:Wheel[]; damage:number[]; severity:number; wreck:boolean; tools:Record<Tool,boolean>; reverse:boolean; impacts:Impact[]; broken:string[];blocked?:{id:string; normal:V}; rebound?:Rebound;hull?:boolean;rails?:{center:V;rest:number;compression:number}[];detached?:DetachedWheel[];flowBoost?:{kind:'landing'|'drift'|'boost';strength:number};boostCharge?:number;drift?:Drift; sections?:number[]; dents?:Dent[]; repaired?:number[]; repairTick?:number; recovery?:number;landing?:{grade:string;tick:number;angle:number};airAim?:{pitch:number;bank:number}}
export interface Physics {
 repair?():void
 primeStatic?(s:Solid):void
 stream?(removeIds:string[],add:Solid[]):void
 snapshot?():Uint8Array
 traffic?():Solid[]
 step(a:Actions, traffic:Solid[]):Car
 read():Car
 recover(pose:POSE):void
 refill():void
 dispose():void
}
export type CreatePhysics = (track:Track)=>Promise<Physics>
export type Objective = {p:V;label:string;type:'pickup'|'drop'|'gate'|'finish'}
export type RouteOption={brief?:import('./plateau/brief').Brief;destination?:V;nextPickup?:V;connector?:V[];shortcut?:V[];title?:string;multiplier?:number;id:string;name:string;distance:number;seconds:number;via:V[];risk:'safe'|'fast'|'stunt'}
export type Service={phase:'boarding'|'alighting';rider:number;name:string;bay:number;start:number;duration:number;elapsed:number;side:-1|1;curb:V;door:V;seat:V;path:V[]}
export type HUD = {
  plateauSeed?:number;theme?:DistrictTheme;sandbox?:boolean
  crossroad?:{name:string;side:number;distance:number;active:boolean;risk:string}
  prev?:{index:number;x:number;id:string}
  diversion?:{label:string;distance:number;active:boolean;side:number;points:number}
  stopHint?:string;roadReturn?:number;connector?:V[];shortcut?:V[];cut?:boolean
  locked?:boolean;stageX?:number;nextX?:number;credit?:{tick:number;label:string;points:number};landingCredit?:{tick:number;seconds:number}
  status:'driving'|'finished'|'wrecked'|'timeout';tick:number;limit:number;message:string;targets:Objective[]
  score:number;pending:number;progress:number;dwell:number;fareTicks:number;recovery:number;passenger?:string;guide?:V
  variety?:number;base?:number;bonus?:number;tips?:number;qualified?:boolean;routes?:RouteOption[];fareTotal?:number;choice?:string
  deliveries?:number;routeHint?:string;service?:Service;riders?:{rider:number;bay:number;name:string;curb:V}[];rider?:number
  riderSide?:-1|1;stage?:number;shiftTicks?:number;shiftAward?:number;smashed?:readonly string[];legTicks?:number;legTotal?:number;mistakes?:number;endless?:boolean
}
export interface Rules {
 before?(c:Car,a:Actions,traffic?:Solid[]):{neutral:boolean;hold?:boolean;braking?:boolean;recover?:POSE}
 traffic(tick:number):Solid[]
 advance(c:Car,a:Actions,traffic?:Solid[]):{hud:HUD;refill?:boolean;recover?:POSE}
 initial():HUD
}
export type Snapshot = {leader?:V;leaderName?:string;leaderScore?:number;mode:Mode; car:Car; hud:HUD; traffic:Solid[]}
export type RequestFrame = {type:'start'; mode:Mode; lane?:number;endless?:boolean;options?:SetupOptions}|{type:'step'; a:Actions; count:number; sequence?:Actions[]}
export type ReplyFrame = {type:'frame'; frame:Snapshot;cost:number[];history?:Snapshot[]}|{type:'error'; message:string}
