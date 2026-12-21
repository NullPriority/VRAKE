// Width, jaw, nose, brow, eye tilt and chin offset in sculpt space.
export const roster=[
 ['Nori',0xcc8155,0x371e23,0x8f4731,0xf35b1a,0xffc047,0x163644,1,.94,1,.78,1.5,2,0],
 ['Kei',0xa85d3e,0x24191b,0x56342b,0x106577,0xf8d235,0x152332,1.19,1.23,1.12,1.28,-2,-2,1],
 ['Mina',0xf2b27f,0x482226,0x81412d,0xffefd5,0xc62b2b,0x482039,1.07,1,1.03,1,-1,1,2],
 ['Sato',0xe2a16b,0x1c1629,0x654458,0x74298d,0xffb33b,0x18253b,.95,.97,.88,.7,3,-4,3],
 ['Vera',0xcc845e,0xabb9c6,0xfff1de,0x293b53,0xe92d1d,0x131f32,.99,1.08,1.16,1.15,2,-4,4],
 ['Oz',0xc47945,0x432324,0x8f462f,0x284952,0xffdfaa,0x352d37,1.18,1.33,1.28,1.3,-3,0,5],
 ['Kit',0xeb996a,0x1820a4,0x2e84ff,0x211f38,0x4a8fff,0x0c0e26,.94,.89,.89,.89,4,2,6],
 ['Dex',0x884324,0x201926,0x453040,0x1d8193,0xfc6017,0x172734,.94,.93,1.25,.87,-2,-6,7],
 ['Inez',0xba6849,0x23122b,0x603052,0x531842,0xffb354,0x230e2a,.98,1,1.04,1.02,4,-4,8],
 ['Bo',0xdb9561,0x413127,0x795548,0x139999,0xffbe4c,0x203747,1.13,1.22,.94,1,-3,0,9],
 ['Sasha',0xf5b58a,0xc69042,0xffdf8c,0xfab81f,0xfff3d9,0x202031,.93,.99,1.05,.82,2,-2,10],
 ['Rafi',0xbb7150,0x291738,0x653659,0x592283,0xf18746,0x1c1d38,.95,.94,1,.91,-1,-4,11]
] as const
export function identity(i:number){
 const [name,skin,hair,glint,coat,trim,ink,width,jaw,nose,brow,tilt,chin,id]=roster[i]
 const femme=[0,2,4,6,8,10].includes(i)
 const scale=[1.03,1.04,1.05,1.05,1.02,1.04,1.02,1,1.02,1.03,1,1.01][i]
 const shoulder=[.178,.213,.186,.171,.185,.216,.166,.188,.178,.205,.174,.182][i]
 return {name,skin,hair,glint,coat,trim,ink,width,jaw,nose,brow,tilt,chin,id,femme,scale,shoulder}
}
export type Identity=ReturnType<typeof identity>
