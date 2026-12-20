/** Authoritative traffic box dimensions in metres. Safe in the simulation Worker. */
export const trafficFamilies=['pickup','shuttle','hatch','coupe','wagon'] as const
export type TrafficFamily=typeof trafficFamilies[number]

export const trafficCatalog={
 pickup: {model:'Breakwater pickup',size:{x:1.86,y:1.56,z:4.10}},
 shuttle:{model:'Pier 7 shuttle',   size:{x:2.05,y:2.15,z:5.20}},
 hatch:  {model:'Seaglass hatch',  size:{x:1.74,y:1.45,z:3.80}},
 coupe:  {model:'Sundial coupe',   size:{x:1.89,y:1.31,z:4.42}},
 wagon:  {model:'Jetty wagon',     size:{x:1.84,y:1.54,z:4.66}},
} as const satisfies Record<TrafficFamily,{model:string;size:{x:number;y:number;z:number}}>
