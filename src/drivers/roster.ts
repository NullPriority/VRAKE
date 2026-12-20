export const DRIVERS=[
 {id:'poppy',name:'Poppy Fuse',signature:'The confetti cannon',bio:'A wedding DJ who times every takeoff to the beat drop.',accent:'#ff857a'},
 {id:'gus',name:'Gus Gasket',signature:'The kettle whistle',bio:'Boils eggs on the engine. Lands just in time for soft yolks.',accent:'#ffc24f'},
 {id:'dot',name:'Dot Orbit',signature:'The moon walk',bio:'Retired planetarium guide. Still points out the stars mid-roll.',accent:'#77ecfa'},
 {id:'kip',name:'Kip Fin',signature:'The flying fish',bio:'Calls every ramp a wave. Keeps a tide chart on the dashboard.',accent:'#92ea83'},
 {id:'velvet',name:'Velvet Volt',signature:'The curtain call',bio:'A stage magician who makes the road disappear for three seconds.',accent:'#e8a7ff'},
 {id:'brick',name:'Brick Bell',signature:'The uppercut',bio:'Ex-heavyweight. Shadowboxes his reflection at red lights.',accent:'#ff965f'},
 {id:'pip',name:'Pip Frost',signature:'The triple scoop',bio:'Former ice cream vendor. Rates each landing by waffle cone survival.',accent:'#74f4ce'},
 {id:'remo',name:'Remo Red',signature:'The dive bomb',bio:'Stunt pilot turned cabbie. Insists on announcing cruising altitude.',accent:'#ff7564'},
 {id:'mara',name:'Mara',signature:'The double dare',bio:'Races the number 17 taxi. Two curls of her fingers mean hurry up and buckle in.',accent:'#ff8239'},
] as const

// Keep identities stable for existing replays and scoreboards.
export const DEFAULT_DRIVER=DRIVERS.findIndex(d=>d.id==='mara')

// skin, warm shadow, hair, hair sheen, jacket, trim, iris
export const suits=[
 [0x9d5040,0x692933,0xdb2049,0xff7349,0x227f91,0xffd33d,0x63cabc],
 [0xf19864,0xb94c35,0x502725,0x9c4933,0x24405e,0xf9a821,0x78b9cd],
 [0x854331,0x582128,0xd6e4fb,0xffffff,0x353269,0x30dae4,0xfaa424],
 [0xc96f39,0x8b3324,0x153b4d,0x27b388,0x0f807c,0xd6fc50,0x4acf8e],
 [0xffbc90,0xcf6047,0x2d184e,0xa348a8,0x681758,0xff5790,0x993e8a],
 [0x894735,0x5a2b2e,0x211525,0x653940,0xcc3922,0xffbd29,0xefa345],
 [0xf7ac76,0xc96649,0xf3d08b,0xfff2ba,0x2bada9,0xff628a,0x369ebc],
 [0xbe6240,0x7d3529,0x312135,0x724042,0xa11e23,0xffebbe,0x6cbe99]
]
