import type {DistrictTheme} from '../contracts'
/** Display poses, reconstructed independently for a public finish. */
export type Sample=[tick:number,x:number,y:number,z:number,qx:number,qy:number,qz:number,qw:number,score:number,stage:number,stageX:number,nextX?:number]
export interface RunLine {
 plateau?:boolean
 tune?:import('../garage/build').Tune
 id:string;name:string;driver:number;mode:'descent'|'fare';theme:DistrictTheme;seed:number;drive:'awd'|'rwd'
 ticks:number;score:number;deliveries:number;poses:Sample[];source:'local'|'verified'|'demo';created:number
}
