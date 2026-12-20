/** All length inputs in meters, Y-up. Pivots in the ground datum frame. */
export const strake = {
 id:'strake-s4', revision:'strake-s4-r05', schema:1, nominal:{length:4.50,width:1.82,height:1.46},
 wheelbase:2.70,track:1.56, tireRadius:.375, tireWidth:.225,
 socketY:.71, taxiStation:.17, taxiMountX:.345,
 wheels:['fl','fr','rl','rr'] as const,
}
export const side=(i:number)=>i%2===0?-1:1
export const end=(i:number)=>i<2?-1:1
export const center=(i:number):[number,number,number]=>[side(i)*strake.track/2,strake.tireRadius,end(i)*strake.wheelbase/2]
