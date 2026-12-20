import { type P, type UV, tau, rect, rounded } from '../art/vehicles/forge'
import { Coach, Skin, sides, ivory, marine, type Face, type Coat } from './coachwork'
import {cargo,tram,rally,surf,touring} from './livery'

/** Flush lenses and digits follow the local sweep of the nose after forming. */
function stripe(b:Coach,c:Coat,at:Face,x:number,y:number,w:number,h:number,d:number,n=1){
 b.skin(c,n,1,(u,v)=>at(x+(u-.5)*w,y+(v-.5)*h,d))
}
function registration(b:Coach,at:Face,front:boolean){
 const y=front?.279:b.coupe?.435:.47,d=front?.103:.052
 b.round('graphite',at,0,y,.405,.158,d-.004,.021,.059)
 b.round(ivory,at,0,y,.364,.121,d-.001,.016,.008)
 stripe(b,marine,at,-.142,y,.04,.106,d)
 const plate={hatch:'3808',shuttle:'7081',pickup:'4920',coupe:'8795',wagon:'2339'}
 const digits=plate[b.family]
 for(let i=0;i<4;i++){
  const x=(front?-1:1)*(-.071+i*.061),mask=[63,6,91,79,102,109,125,7,127,111][Number(digits[i])]
  for(let j=0;j<7;j++)if(mask&(1<<j)){
   const flat=!j||j===3||j===6
   const dx=(j===1||j===2?1:-1)*(front?-1:1)
   stripe(b,'graphite',at,flat?x:x+.017*dx,y+(flat?1-j/3:[0,.5,-.5,0,-.5,.5][j])*.039,flat?.043:.011,flat?.011:.04,d+.001)
  }
 }
}

// Stamped trim wraps around sloped noses. Triangulating a wide flat
// polygon and then rolling its ends would bury the middle in the grille.
function mask(b:Coach,at:Face,y:number,height:number,color:Coat){
 const edge=b.w-.158
 const row=(u:number,v:number,d:number)=>{
  const r=2*v-1
  return at((2*u-1)*(edge-.059*r**4),y+r*height/2,d)
 }
 b.skin(color,18,5,(u,v)=>row(u,v,.021))
 for(const i of [0,1]){
  b.skin(color,1,5,(u,v)=>row(i,v,.021-u*.133))
  b.skin('steel',18,1,(u,v)=>row(u,i,.021-v*.086))
 }
}

export function fascias(b:Coach){
 const {accent,color}=b.recipe
 const {z,w,bus,pickup,hatch,coupe,wagon}=b
 for(const end of sides){
  const at=b.endFace(end),front=end<0
  const width=w-.024
  // Bumper guard has turned ends and a slim contrasting rubber insert.
  const rim=(h:number,inset:number)=>rect(0,z-.089,2*(width-inset),.38-inset*2,.153).map(([x,y]):P=>[x,h,end*y])
  const stations=[rim(.172,.029),rim(.213,0),rim(.327,0),rim(.368,.019)]
  const upper=coupe?color:hatch||wagon?'aluminum':'trim'
  for(let i=0;i<3;i++)b.band(i===1?'graphite':upper,stations[i],stations[i+1])
  b.cap('graphite',stations[0]);b.cap(upper,stations[3])
  const trim=hatch?'aluminum':accent
  for(const s of sides)stripe(b,trim,at,s*(.111+w*.4075),.29,w*.815-.222,.026,.103,7)
  registration(b,at,front)
  if(front){
   // Deep, full-width lamp and intake mask. The chamfer remains visible
   // behind both ends of the glass strips at an oblique approach.
   if(!bus)mask(b,at,coupe?.665:.632,coupe?.217:hatch?.342:.397,wagon?'trim':'graphite')
   const grilleH=pickup?.645:bus?.584:coupe?.491:.596
   const grilleW=coupe?1.244:wagon?.589:hatch?.685:bus?.893:.79
   const grilleD=coupe?.075:.042
   b.round('black',at,0,grilleH,grilleW,bus?.205:pickup?.298:coupe?.127:.19,grilleD,.062,.082)
   stripe(b,'black',at,0,grilleH,grilleW-.046,bus?.175:pickup?.261:coupe?.104:.171,grilleD+.001,10)
   const bars=coupe?2:bus?3:4
   for(let i=0;i<bars;i++){
    const y=grilleH+(i-(bars-1)*.5)*(pickup?.059:bus?.048:.039)
    stripe(b,trim,at,0,y,grilleW-.075,.017,grilleD+.002,10)
   }
   if(!bus){
    const y=coupe?.667:grilleH
    b.plaque('aluminum',at,[[-.104,y+.046],[0,y+.025],[.104,y+.046],[0,y-.064]],.077,.024)
    b.cap(accent,[[-.079,y+.034],[0,y+.011],[.079,y+.034],[0,y-.036]].map(([u,v])=>at(u,v,.078)))
   }
  }else{
   if(!bus&&!pickup)mask(b,at,.668,coupe?.218:.293,'graphite')
   b.round('graphite',at,0,.678,pickup?.424:.248,.059,.037,.013)
   stripe(b,'aluminum',at,0,.688,pickup?.363:.21,.022,.039,4)
   if(pickup){
    for(let j=-2;j<=2;j++)b.round(color,at,j*.183,.777,.156,.041,.02,.018,.023)
    for(const s of sides)b.round('graphite',at,s*.497,.629,.014,.484,.021,.006,.025)
   }
   if(bus)for(let i=0;i<4;i++)stripe(b,marine,at,0,.768+i*.045,.91,.022,.013,8)
   if(!bus)for(const s of (coupe||pickup?sides:[1])){
    b.round('aluminum',at,s*.496,.185,.17,.082,.079,.034,.089)
    b.round('black',at,s*.496,.185,.136,.058,.081,.033)
   }
  }
  for(const s of sides){
   const x=(w-.332)*s
   if(hatch){
    b.disc('aluminum',at,x,.63,.154,.046,.046)
    b.disc('lens',at,x,.63,.137,.054)
    b.disc(front?'white':'ruby',at,x,.63,.111,.067,.018)
    b.disc(front?'cream':0x94151d,at,x,.63,.072,.074)
    b.round('amber',at,x,.426,.18,.054,.03,.024,.071)
   }else if(bus){
    b.round(ivory,at,x,.59,.364,.376,.04,.094,.131)
    for(const i of sides){
     b.disc('graphite',at,x+.012*s,.58+.087*i,.087,.054,.031)
     b.disc(i<0?'amber':front?'white':'ruby',at,x+.012*s,.58+.087*i,.059,.069)
    }
   }else if(pickup){
    b.round('aluminum',at,x,.646,.282,.345,.05,.067,.12)
    b.round('lens',at,x,.646,.253,.317,.057,.036)
    for(const i of sides)b.round(front?'white':'ruby',at,x,.686+.065*i,.195,.093,.068,.023)
    stripe(b,'amber',at,x,.545,.183,.042,.072)
   }else if(wagon){
    if(front){
     for(const dx of [-.137,.088]){
      b.disc('aluminum',at,x+dx*s,.658,.11,.036,.055)
      b.disc('black',at,x+dx*s,.658,.094,.047)
      b.disc(dx<0?'cream':'white',at,x+dx*s,.658,.079,.061,.024)
     }
     b.round('amber',at,x,.476,.232,.048,.043,.023)
    }else{
     b.round('lens',at,x-.084*s,.668,.482,.243,.046,.048,.036)
     for(let j=0;j<4;j++)b.round(j===3?'amber':'ruby',at,x+(.081-.111*j)*s,.668,.081,.155,.058,.013)
    }
   }else{
    const y=front?.66:.677
    const contour=rounded([[.187*s,y-.046],[.691*s,y-.078],[.738*s,y+.073],[.263*s,y+.073]],.022,1)
    b.plaque('lens',at,contour,.047,.073)
    if(front){
     for(const i of sides)stripe(b,'white',at,x-.106*s,y+.025*i,.398,.021,.052,4)
     stripe(b,'amber',at,.694*s,y,.026,.088,.049)
    }else for(let i=0;i<3;i++)b.skin('ruby',2,1,(u,v)=>at(s*(.262+i*.147+u*.092+v*.059),y+v*.104-.049,.052))
   }
   b.round(front?'amber':'ruby',at,s*.61,.258,.135,.032,.105,.012)
  }
 }
 if(bus)tram(b)
 if(hatch)rally(b)
 if(pickup)cargo(b)
 if(coupe)touring(b)
 if(wagon)surf(b)
}

/** One draw per axle. The two wheels are tessellated around their common local spin axis. */
export function axleSkin(b:Coach){
 const tire=new Skin('running gear')
 const {radius:r}=b.recipe
 const t=b.bus?.118:b.coupe?.114:.105,x=b.w-t-.013
 for(const side of sides){
  const radial=(d:number,a:number,phi:number):P=>[side*(x+d*t),r*a*Math.cos(phi),r*a*Math.sin(phi)]
  const band=(finish:Coat,layers:UV[],segments=24)=>{
   tire.skin(finish,segments,layers.length-1,(u,v)=>{
    const [d,a]=layers[Math.round(v*(layers.length-1))]
    return radial(d,a,tau*u)
   })
  }
  band('rubber',[[-.94,.71],[-1,.912],[-.731,1],[.709,1],[.914,.964],[1,.898],[.935,.712]])
  band('tread',[[.978,.821],[.986,.847]])
  band('black',[[-.94,.71],[.945,.719],[.608,.617],[.591,.001]],20)
  band('aluminum',[[.942,.735],[1,.703],[.941,.644]],20)
  const count=b.pickup?6:b.bus?8:b.coupe?7:5
  const rim=b.pickup?'steel':b.bus?ivory:b.hatch?ivory:b.wagon?'aluminum':0xf19a37
  if(!b.bus)band('steel',[[.601,.539],[.608,.346]],18)
  for(let j=0;j<count;j++){
   const a=j*tau/count
   const spoke=(d:number,dr:number)=>[
    radial(.881+d,.192,a-.239+dr),radial(.941+d,.648,a-.135+dr),
    radial(.941+d,.648,a+.076+dr),radial(.881+d,.192,a+.196+dr)]
   const outer=spoke(.037,b.coupe?.214:0)
   tire.cap(rim,outer)
   if(!b.bus)tire.band('trim',spoke(-.111,b.coupe?.214:0),outer)
  }
  band('aluminum',[[.721,.289],[1,.245],[1,.011]],14)
  if(!b.bus)for(let i=0;i<5;i++){
   tire.cap('graphite',Array.from({length:6},(_,j)=>radial(1.012,.168+.04*Math.sin(j*tau/6),i*tau/5+.207*Math.cos(j*tau/6))))
  }
  band('graphite',[[1.02,.107],[1.02,.001]],10)
 }
 return tire
}
