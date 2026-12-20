import type {V} from '../../contracts'
import {point,v} from '../../world/streets'
import {Batch,palette,ivory,iron,teal,navy,red,lemon,white,amber,concrete,sea} from './kit'

export function tree(b:Batch,p:V,r:()=>number,size=1){
  const {piece:x}=b.local(p)
  x(0,1.77*size,0,.35*size,3.6*size,.33*size,0x604239,0,0,.14,'barrel')
  for(let j=0;j<6;j++){
    const angle=Math.PI*j/3
    x(Math.sin(angle)*size,(3.3+r()*1.8)*size,Math.cos(angle)*size,2.7*size,2.65*size,2.4*size,
      [0x326453,0x608547,0x668841,0x93a63d,0x42714b,0x699434][j],angle,0,r(),'geo')
  }
}

// A shop row faces local -Z. Facades have cast cornices, screens, awnings and hanging planters.
export function shop(b:Batch,p:V,h:number,r:()=>number,width=10) {
  const {piece:x}=b.local(p,h)
  const floors=2+Math.floor(r()*4),height=floors*3.1
  const plaster=palette[Math.floor(r()*palette.length)]
  const cloth=[red,teal,0xc34134,0xe59026,0x31526b][Math.floor(r()*5)]
  const tile=r()<.7?0xc65432:0x33626b
  x(0,-2,0,width,4,11,0x716967)
  x(0,height/2,0,width,height,11,plaster)
  x(0,height+.13,0,width+.7,.38,11.85,tile)
  x(0,height+.48,0,width*.91,.45,10.5,tile)
  x(0,height+.92,0,width*.74,.56,8.6,tile)
  // Gable roof and setbacks let players see the port between shop rows.
  for(const side of [-1,1]){
    x(0,height+1.33,side*2.82,width+.41,.28,6.07,tile,0,-side*.37)
    x(0,height+.32,side*5.69,width+.62,.14,.45,0x7b493a)
    x(side*width*.48,height*.5,4.8,.24,height,1.47,ivory)
    x(side*width*.505,height*.5,4.4,.13,height,.13,iron)
    for(let i=0;i<floors;i++){
      x(side*width*.507,i*3.1+.26,0,.2,.25,11,ivory)
      for(let j=-1;j<=1;j++){
        const y=i*3.1+1.57
        x(side*width*.508,y,j*3.1,.19,1.88,1.77,0x315066)
        x(side*width*.523,y-.9,j*3.1,.38,.19,2.05,cloth)
        x(side*width*.522,y,j*3.1,.05,1.8,.11,ivory)
      }
    }
  }
  if(r()<.4){
    x(-2,height+2.1,0,1.6,2.2,1.6,iron,0,0,0,'barrel')
    x(-2,height+3.1,0,1.8,.23,1.8,concrete,0,0,0,'barrel')
  }
  x(0,1.44,5.51,width-.87,2.84,.12,0x263c48)
  for(let j=-2;j<=2;j++)x(j*width*.18,1.44,5.6,.125,2.86,.14,0x99644b)
  for(let i=1;i<floors;i++){
    x(0,i*3.1+.3,5.65,width,.2,.56,ivory)
    for(let j=-1;j<=1;j++){
      const xx=j*width*.3,yy=i*3.1+1.58
      x(xx,yy,5.56,width*.2,1.85,.17,r()>.9?0xffd07d:0x36596c)
      x(xx,yy,5.66,.085,1.85,.06,ivory)
      x(xx,yy+.95,5.73,width*.24,.17,.51,cloth)
    }
  }
  for(let i=0;i<11;i++){
    const tint=i%2===0||cloth===teal?cloth:ivory
    const center=(i-5)*width/11
    x(center,3.02,6.06,width/11,.115,1.47,tint,0,-.3)
    x(center,2.64,6.75,width/11,.32,.13,tint)
  }
  for(const side of [-1,1]){
    x(side*width*.42,2.12,6.54,.47,.85,.49,0xffad43,0,0,0,'lamp')
    x(side*width*.42,2.57,6.54,.34,.15,.34,navy)
  }
  if(r()>.33){
    x(-2.5,3.73,5.9,3.6,.54,.66,0x69452f)
    for(let k=0;k<6;k++)x(k*.55-4,4+r()*.2,6.1,.92,.86,.97,k%2?0xb54875:0x5a843f,0,r(),0,'geo')
    x(-2.56,4.47,6.23,4.2,.11,.11,iron)
    for(let j=0;j<9;j++)x(-4.54+j*.49,4.12,6.23,.07,.73,.07,iron)
    for(let j=0;j<5;j++)x(-4.43+.53*j,3.73-j*.09,6.26,.24,.72,.32,0xe76cac,0,.08,j*.04,'cone')
  }
}

export function crane(b:Batch,p:V,h:number){
  const {at,piece:x}=b.local(p,h)
  x(0,1,0,9,2,9,iron)
  x(0,14,0,2.4,26,2.4,amber)
  for(let i=0;i<6;i++)x(0,4+i*4,0,2.6,.7,2.6,navy)
  x(0,23,0,3,3,32,red,0,.17)
  x(0,21,-11,4,5,5,navy)
  x(0,23,5,3.2,3.2,4.4,0xe7ac43)
  x(0,23,5,3.3,1.55,4.55,iron)
  x(0,31,0,1.93,8,2,red)
  for(const z of [-14,15])b.beam(at(0,35,0),at(0,23+z*.17,z),.18,navy)
  b.beam(at(0,25,14),at(0,10,14),.15,iron)
  x(0,9,14,5,2.53,2.6,teal)
}

export function harbor(b:Batch,center:V,r:()=>number){
  const {at,piece:x}=b.local(center)
  x(0,-1.5,0,7100,3,7100,sea)
  for(let i=0;i<750;i++){
    const X=r()*1480-740,Z=r()*1640-820
    x(X,.026,Z,r()*11+.8,.029,.18+r()*.6,r()<.2?0xa8d7cb:0x57b0b2)
  }
  for(let i=0;i<44;i++){
    const angle=i*2.4
    const radial=465+r()*240, dz=Math.cos(angle)*(radial+330)
    const xx=Math.sin(angle)*radial,yy=52+r()*138
    x(xx,0,dz,170,yy*1.76,202,0x587b8a,angle,0,0,'geo')
    x(xx,yy*.08,dz,150,yy*1.8,190,0x658d76,angle,0,.18,'cone')
    x(xx,yy*.39,dz,76,yy*.87,90,0x8eaa83,angle,0,0,'geo')
  }
  for(let i=0;i<22;i++){
    const p=at(((i%2?1:-1)*(159+r()*240)),0,r()*850-330)
    const {piece:y}=b.local(p,r()*4)
    y(0,1.4,0,8,4,28,navy)
    y(0,3.7,0,8.1,1,27.5,red)
    y(0,5,-6,6,5,10,white)
    y(0,7,-6,6.24,1.66,10.2,iron)
    y(0,9,-6,2,5,1.55,ivory)
    for(let j=0;j<3;j++)y(0,4.9,2.5+j*3.3,7,2.6,3,[red,teal,amber][j])
  }
  for(let i=0;i<9;i++){
    const p=at(35+Math.sin(i*2)*230,0,163+i*49)
    x(p.x-center.x,1,center.z-p.z,25,2,39,concrete)
    crane(b,point(p,0,0,0,2),i*3)
  }
  // Small low-poly cumulus banks wrap the harbor. Their varying height and
  // brightness leave the water horizon visible and avoid an opaque sky shell.
  for(let i=0;i<34;i++){
    const h=i*2.4,radius=260+r()*220
    const xx=Math.sin(h)*radius,zz=Math.cos(h)*(radius+180)
    const base=174+r()*60
    for(let j=0;j<5;j++){
      const scale=(1-Math.abs(j-2)*.32)*(1+r())
      x(xx+20*(j-2),base+scale*8,zz+r()*22,53*scale,28*scale,43*scale,0xfff9ef,r(),0,0,'geo')
    }
    x(xx,base-3,zz,149,19,72,0xe0e9ec,0,0,0,'geo')
  }
  for(let i=0;i<38;i++){
    const base=at(r()*390-192,r()*26+20,r()*490-200)
    for(let j=0;j<4;j++){
      const p=point(base,.6,j*2.13,j*1.72,j*.31)
      for(const side of [-1,1]){
        b.piece(point(p,0,side*.5),1.16,.084,.33,white,.2,0,side*.37)
        b.piece(point(p,0,side*1.17,0,.13),.43,.079,.19,navy,.2,0,-side*.24)
      }
    }
  }
}
