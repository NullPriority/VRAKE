import type {V,Solid,Surface} from '../contracts'
export type Road='safe'|'fast'|'stunt'
/** World-space geometry. For decks, points are triangles, three V per face.
 * Decorative surfaces are visual only. Guides follow the intended drive incl gaps. */
export type Deck={points:V[];surface?:Surface;color?:number;visualOnly?:boolean;role?:'paving'|'grass'|'concrete'|'curb'|'paint'|'roof'|'dirt'|'snow'|'wall'}
export type Feature={
 id:string; name:string; from:Road; to?:Road; points:number
 guide:V[]; decks:Deck[]; solids?:Solid[]
 /** Radii around guide for facade openings & scoring. */
 width:number; clear?:{p:V;r:number}[]
 launch?:V; landing?:V
 kind?:'transfer'|'jump'|'cut'|'median'|'bank'|'roof'|'roundabout'|'channel'|'stairs'|'split'|'slide'|'driveway'
 /** Decorative world oriented boxes */
 boxes?:{p:V;size:V;color:number;yaw?:number;pitch?:number;roll?:number;roof?:boolean}[]
}
