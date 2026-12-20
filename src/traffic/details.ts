import { type P, type UV, tau, rect } from '../art/vehicles/forge'
import { Coach, Skin, sides, ivory, marine, copper } from './coachwork'

export function fascias(b:Coach){
 const {deck,color}=b.recipe
 const {z,w,bus,pickup,hatch}=b
 for(const end of sides){
  const at=b.endFace(end),front=end<0
  const width=w-.024
  // Bumper guard has turned ends and a slim contrasting rubber insert.
  const rim=(h:number,inset:number)=>rect(0,z-.089,2*(width-inset),.38-inset*2,.153).map(([x,y]):P=>[x,h,end*y])
  const stations=[rim(.192,.029),rim(.235,0),rim(.319,0),rim(.355,.019)]
  for(let i=0;i<3;i++)b.band(i===1?'graphite':hatch?'aluminum':'trim',stations[i],stations[i+1])
  b.cap('graphite',stations[0]);b.cap(hatch?'aluminum':'trim',stations[3])
  const trim=bus?marine:hatch?'aluminum':copper
  b.round(trim,at,0,.285,w*1.49,.035,.102,.014)
  const plateY=front?.275:.477
  b.round('graphite',at,0,plateY,.403,.144,front?.102:.047,.021,.055)
  b.round('cream',at,0,plateY,.364,.117,front?.103:.049,.021)
  for(let j=0;j<6;j++)b.round('graphite',at,-.119+j*.046,plateY,.019+(j%3)*.006,.054,front?.104:.052,.004,.005)
  if(front){
   const grilleH=pickup?.645:bus?.584:.554
   b.round('graphite',at,0,grilleH,hatch?.724:.893,bus?.205:pickup?.284:.148,.032,.064,.049)
   for(let i=0;i<(pickup?4:3);i++){
    const y=grilleH+(i-(pickup?1.5:1))*(pickup?.059:bus?.048:.034)
    b.round(trim,at,0,y,hatch?.663:.813,.017,.05,.007,.022)
   }
   b.disc('steel',at,0,grilleH,.066,.06)
   b.disc('graphite',at,0,grilleH,.05,.073)
  }else{
   b.round('graphite',at,0,.678,pickup?.424:.248,.059,.024,.013)
   b.round('aluminum',at,0,.688,pickup?.363:.21,.022,.04,.007,.023)
   if(pickup){
    for(let j=-2;j<=2;j++)b.round(color,at,j*.183,.759,.156,.04,.014,.018)
    for(const s of sides)b.round('graphite',at,s*.497,.629,.014,.484,.021,.006,.025)
   }
   if(bus)for(let i=0;i<4;i++)b.round(marine,at,0,.768+i*.045,.91,.022,.039,.009,.041)
   if(!bus)b.round('graphite',at,.491,.182,.19,.082,.067,.034,.073)
  }
  for(const s of sides){
   const x=(w-.321)*s
   if(hatch){
    b.disc('graphite',at,x,.628,.141,.025,.133)
    b.disc('aluminum',at,x,.628,.124,.043,.027)
    b.disc(front?'white':'ruby',at,x,.628,.104,.061,.021)
    b.disc(front?'cream':'ruby',at,x,.628,.075,.069)
    b.round('amber',at,x,.435,.17,.056,.03,.024,.056)
   }else if(bus){
    b.round(ivory,at,x,.59,.364,.376,.04,.094,.131)
    for(const i of [-1,1]){
     b.disc('graphite',at,x+.012*s,.58+.087*i,.087,.054,.031)
     b.disc(i<0?'amber':front?'white':'ruby',at,x+.012*s,.58+.087*i,.059,.069)
    }
   }else{
    b.round('graphite',at,x,.646,.263,.359,.047,.067,.097)
    b.round('aluminum',at,x,.646,.224,.297,.057,.036)
    for(const i of [-1,1])b.round(front?'white':'ruby',at,x,.685+.065*i,.195,.093,.068,.023)
    b.round('amber',at,x,.543,.183,.044,.072,.009)
   }
   b.round(front?'amber':'ruby',at,s*.61,.259,.135,.032,.101,.012)
  }
 }
 if(bus){
  // Porcelain split nose, route numeral and railings recall the harbor tram.
  for(const s of sides){
   const at=b.endFace(s)
   b.plaque(ivory,at,[[-.688,.925],[.688,.925],[0,.701]],.019,.024)
   b.disc(marine,at,0,.868,.071,.038,.025)
   b.disc('aluminum',at,0,.868,.047,.047)
   const sign=(u:number,v:number,d:number):P=>[s*u,b.y-.131+v,s*(2.242+d)]
   b.round(marine,sign,0,0,.721,.212,.043,.053,.137)
   b.round('cream',sign,0,.057,.105,.021,.057,.005,.021)
   b.tube('cream',[sign(.047,.056,.058),sign(-.027,-.072,.058)],.014,5)
   for(const side of sides)for(let j=0;j<2;j++)b.round('cream',sign,.192*side,.046*j-.023,.158,.012,.057,.004)
   const flank=b.flank(s)
   for(let i=0;i<5;i++)b.round(marine,flank,2.241,.47+i*.066,.251,.032,.021,.008,.034)
  }
 }else if(hatch){
  for(const s of sides){
   b.skin(ivory,1,8,(u,v)=>{
    const [x,y,z]=b.hoodPoint(.5+s*(.042+.096*u),v*8/20)
    return [x,y+.004,z]
   })
   b.slab(color,[s*.127,b.y-.007,.294],[.122,.008,1.216])
  }
  b.slab(marine,[0,b.y-.047,1.044],[1.229,.054,.126])
  b.slab('ruby',[0,b.y-.048,1.109],[.46,.021,.009])
 }else{
  for(const s of sides){
   b.slab(color,[s*.368,deck+.014,-1.265],[.051,.019,.596])
   const at=(u:number,v:number,d:number):P=>[s*.337+u,1.376+v,.424+d]
   b.disc('graphite',at,0,0,.083,.014,.05)
   b.disc('amber',at,0,0,.067,.029)
  }
 }
}

/** One draw per axle. The two wheels are tessellated around their common local spin axis. */
export function axleSkin(b:Coach){
 const tire=new Skin('running gear')
 const {radius:r}=b.recipe
 const x=b.w-.124,t=b.bus?.118:.097
 for(const side of sides){
  const radial=(d:number,a:number,phi:number):P=>[side*(x+d*t),r*a*Math.cos(phi),r*a*Math.sin(phi)]
  const band=(finish:'rubber'|'graphite'|'aluminum'|'steel',layers:UV[])=>{
   tire.grid(finish,24,layers.length-1,(u,v)=>{
    const [d,a]=layers[Math.round(v*(layers.length-1))]
    return radial(d,a,tau*u)
   })
  }
  band('rubber',[[-.931,.606],[-1,.917],[-.723,1],[.721,1],[.932,.967],[1,.914],[.943,.688]])
  band('graphite',[[.984,.799],[1,.813],[.992,.829]])
  band('graphite',[[-.936,.61],[.943,.691],[.974,.559],[.662,.508],[.66,.008]])
  band('aluminum',[[.944,.714],[1,.683],[.963,.619]])
  const count=b.pickup?6:b.bus?9:4
  const rim=b.pickup?'steel':b.bus?ivory:marine
  const rad=b.hatch?.202:b.bus?.11:.132
  for(let j=0;j<count;j++){
   const a=j*tau/count
   tire.skin(rim,2,2,(u,v)=>radial(.747+.191*v-.047*Math.abs(2*u-1),.197+.429*v,a+rad*(u*2-1)*(1.46-v*.55)))
  }
  band('aluminum',[[.702,.317],[.958,.274],[1,.204],[1,.006]])
  if(b.bus)band('steel',[[.808,.442],[.954,.373],[.972,.346],[.95,.281]])
  tire.grid('trim',12,1,(u,v)=>radial(1.021,.002+.167*v,tau*u))
 }
 return tire
}
