import {Builder,TAU,arc,type P,type Binding} from '../model/builder'

type Point=[number,number]
type Cut=[number,number,number]
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const bone=1,cream=0xffefd3,brass=0xe2ac58,nickel=0xc7d6d5
const side=[-1,1]
function shade(color:number,value:number){
 return [16,8,0].reduce((sum,shift)=>sum+(Math.min(255,Math.round(((color>>shift)&255)*value))<<shift),0)
}
/** Front panels are sampled against the same ruled surface as the shirt.
 * Pattern units are millimeters on a 36 cm shoulder block. The passenger
 * and driving rigs use different spine lengths and shoulder attachment. */
export function tailor(b:Builder,id:number,coat:number,trim:number,ink:number,width:number,feminine:boolean,skin:number,driver=false){
 const start=b.pos.length,offset=b.offset
 b.joint(bone,[0,0,0])
 const dark=shade(coat,.52),lit=shade(coat,1.22),metal=[2,3,6,7,9,12,13,14,15,17].includes(id)?nickel:brass
 const trimLow=shade(trim,.62)
 const dress=[1,8,10,11,16].includes(id),work=[2,5,9].includes(id)
 const leather=id===6||id===4,hood=[0,7,15,17].includes(id)
 const rib=[1,8,9,14].includes(id),bow=id===11||id===18
 const pale=id===2||id===5||id===11||id===18
 const undershirt=id===1?0x154453:id===9?0x17584e:rib?ink:dress||pale||id===12||id===15?cream:ink
 const sw=width/180,waist=feminine?134:id===5||id===17?170:151
 const depth=feminine?124:132
 const a:[number,number,number,number][]=[
 [-75,146,106,0],[-48,157,110,0],[-28,156,113,0],[-20,161,118,0],[0,163,121,0],
 [17,151,111,0],[33,157,116,0],[49,waist+8,112,0],[74,waist,108,0],[86,waist+6,112,0],
 [110,waist+2,108,0],[125,waist+7,112,0],[154,waist+6,112,0],[198,161,118,-2],
 [233,169,depth,-4],[269,174,depth+9,-9],[296,175,depth+7,-10],[321,172,depth,-5],
 [342,172,119,0],[362,179,114,0],[378,185,105,2],[391,181,96,4],[404,170,89,6],
 [412,152,82,6],[421,121,78,5],[432,97,72,4],[442,81,66,3],[451,69,60,2],[456,52,54,2]]
 function section(y:number){
  let i=1
  while(i<a.length-1&&a[i][0]<y)i++
  const prev=a[i-1],n=a[i],f=clamp((y-prev[0])/(n[0]-prev[0]))
  return [mix(prev[1],n[1],f),mix(prev[2],n[2],f),mix(prev[3],n[3],f)]
 }
 function drape(u:number,y:number){
  const crease=Math.sin(y*.135+u*5+id)*Math.sin(y*.044+u*3)
  return (2.2+3.8*clamp((195-y)/140)+4*clamp((Math.abs(u)-.53)*2))*crease
 }
 function front(x:number,y:number,h=0):P{
  const [w,d,z]=section(y),u=Math.min(.999,Math.max(-.999,x/w))
  return [x*sw,y,z-(d+drape(u,y))*Math.sqrt(1-u*u)-h]
 }
 function weight(x:number,y:number):Binding{
  if(y<110)return [0,1,clamp((y+25)/135)]
  const sx=clamp((Math.abs(x)-127)/70)*clamp((y-269)/94)
  return [bone,driver?(x<0?6:11):(x<0?7:13),.43*sx]
 }
 const shell=work&&id!==13||id===11?undershirt:coat
 b.finish(leather?.59:.79,0,leather?.16:0)
 b.grid(shell,44,a.length-1,(u,v)=>{
  const [y,w,d,z]=a[Math.round(v*(a.length-1))],ang=u*TAU,x=Math.sin(ang)
  return [w*x*sw,y,z-(d+drape(x,y))*Math.cos(ang)]
 },(u,v)=>.85+.08*Math.sin(TAU*u*7+id)+.085*Math.cos(v*53+u*12)+.08*v,
 (u,v)=>{const [y,w]=a[Math.round(v*(a.length-1))];return weight(w*Math.sin(u*TAU),y)},true)
 // Reverse panel order on the left, retaining the same facing normals.
 function panel(color:number,rows:Cut[],h:number,n=9){
  const pattern=rows.map(([y,l,r])=>[y,Math.min(l,r),Math.max(l,r)])
  const row=(t:number)=>pattern[Math.round(t*(pattern.length-1))]
  b.grid(color,n,rows.length-1,(u,t)=>{
   const [y,l,r]=row(t)
   return front(mix(l,r,u),y,h+Math.sin(Math.PI*u)*1.35)
  },(u,t)=>.76+.17*Math.sin(Math.PI*u)+.095*t,(u,t)=>{
   const [y,l,r]=row(t);return weight(mix(l,r,u),y)
  })
 }
 function pipe(c:number,path:Point[],h:number,r=1.65){
  b.tube(c,path.map(([x,y])=>front(x,y,h)),r,5)
 }
 function sewn(c:number,A:Point,B:Point,h:number){
  const n=Math.ceil(Math.hypot(A[0]-B[0],A[1]-B[1])/10)
  const at=(t:number):Point=>[mix(A[0],B[0],t/n),mix(A[1],B[1],t/n)]
  for(let j=0;j<n;j++)pipe(c,[at(j),at(j+.57)],h,.73)
 }
 function snap(x:number,y:number,h:number,r=5){
  b.finish(.37,.55,.13)
  b.ball(ink,front(x,y,h),[r+1,r+1,2],8,4)
  b.ball(metal,front(x,y,h+1.7),[r,r,2.7],8,4)
  b.finish(.76)
 }
 const sweater=id===14||id===9,vest=id===15||id===17,tee=id===12||id===7||id===3||vest
 const buttonDown=id===13||id===18||id===2||id===11||id===5||id===10
 const collarColor=id===2?0x982a37:id===12?0x162443:hood?dark:bow?cream:rib?undershirt:id===4?0xad1820:work?shade(shell,.76):ink
 // The front dips below the collarbones. The back stands up at the nape.
 const stand=[66,74,54,60,72,58,56,67,79,70,50,54,55,64,78,70,63,59,52][id]
 const collar=(u:number,t:number,extra=0):P=>{
  const angle=u*TAU,cs=Math.cos(angle),sn=Math.sin(angle),k=(cs+1)*.5
  const fold=2.1*Math.sin(13*t+sn*3)+1.4*Math.sin(7*angle+id)
  const radius=mix(108,driver?73:66,t)+fold+extra+(hood?12*Math.sin(Math.PI*t):0)
  const tailor=([0,6,7,13,16].includes(id)?17:hood?12:4)*(1-cs)*.5
  return [radius*sn,426-18*k*k+t*(stand+tailor)+sn*(id===4?10:4),3-(radius+8)*cs-9*k*(1-t)]
 }
 if(sweater){
  b.grid(collarColor,40,8,collar,(u,t)=>.77+.10*Math.sin(13*t+Math.sin(u*TAU)*3)+.1*t,undefined,true)
  b.grid(shade(collarColor,.52),40,3,(u,v)=>{
   const [x,y,z]=collar(u,1)
   return [x*(1-.25*v),y+3*Math.sin(Math.PI*v)-7*v,z*(1-.25*v)]
  },(_,t)=>1-.61*t,undefined,true)
  for(let j=0;j<23;j++){
   const u=(j-11)/39
   b.tube(shade(undershirt,1.35),arc(8,t=>collar(u,t,1)),.96,4)
  }
 }
 const opening:Cut[]=[[122,-4,4],[192,-14,14],[245,-25,25],[269,-32,32],[296,-41,41],[321,-49,49],[342,-54,54],[362,-61,61],[378,-66,66],[391,-68,68],[409,-59,59],[425,-49,49],[434,-42,42]]
 if(!work&&!tee&&!buttonDown)panel(undershirt,opening,5)
 if(id===1)for(let j=0;j<5;j++){
  const y=301+j*19,w=35+j*5
  panel(id===1?cream:id===12?trim:id===15?coat:ink,[[y,-w,w],[y+6,-w-1,w+1]],9)
 }
 // Rolled notch lapels, folded over the shirt and faced in satin.
 if(dress||leather){
  for(const k of side){
   const facing=id===10?shade(coat,1.08):id===11?0x451838:id===1?dark:id===4?lit:ink
   const cut:Cut[]=[[145,0,3],[207,8,35],[245,14,62],[269,23,80],[296,31,95],[321,39,110],[342,47,123],[353,51,128],[362,54,97],[366,56,84],[368,56,111],[378,58,121],[391,60,113],[404,59,96],[413,55,81],[425,48,57]]
   const mirrored=cut.map(([y,l,r])=>[y,k*l,k*r] as Cut)
   panel(facing,mirrored,11)
   pipe(id===11||id===16?trim:shade(facing,1.42),mirrored.map(([y,,x])=>[x,y]),13,1.7)
   pipe(shade(facing,.56),mirrored.map(([y,x])=>[x,y]),13,2.2)
   sewn(shade(facing,1.67),[k*62,275],[k*113,349],14)
   if(id===1||id===8||id===16)for(let j=0;j<3;j++)snap(k*36,117+j*35,9,7)
   if(id===6)for(let j=0;j<4;j++)snap(k*(77+j*8),292+j*14,16,4)
  }
 }else if(!work&&!tee&&!buttonDown){
  for(const k of side){
   const tape=opening.map(([y,,w])=>[y,k*(w-2),k*(w+8)] as Cut)
   panel(dark,tape,10,3)
   pipe(trim,tape.map(([y,,x])=>[x,y]),13,2.25)
   const path:Point[]=[[k*48,427],[k*73,414],[k*95,406],[k*119,393],[k*139,374],[k*152,348]]
   pipe(ink,path,7,4)
   pipe(id===17?cream:trim,path,11,2)
   sewn(cream,[k*77,411],[k*125,385],12)
  }
 }
 if(work){
  const bib=id===5?0xeab975:id===2?0x8e2632:id===13?0x13223b:0x233743
  panel(bib,[[29,-132,132],[76,-138,138],[168,-138,138],[225,-129,129],[269,-119,119],[304,-109,109],[316,-109,109],[322,-104,104]],8,24)
  for(const k of side){
   const strap:Cut[]=[[282,70,92],[310,68,93],[336,66,94],[362,65,93],[388,64,91],[407,62,86],[422,60,82],[432,59,75]]
   panel(id===9?ink:dark,strap.map(([y,l,r])=>[y,k*l,k*r]),14,6)
   pipe(trim,strap.map(([y,l])=>[k*l,y]),16,1.3)
   sewn(cream,[k*88,321],[k*83,412],17)
   panel(metal,[[321,64*k,96*k],[327,64*k,96*k]],19,5)
   panel(metal,[[344,63*k,96*k],[350,63*k,96*k]],19,5)
   for(const x of [64,95])pipe(metal,[[x*k,326],[x*k,345]],19,2)
   snap(k*81,301,20,7)
  }
  pipe(trim,[[-100,318],[-50,318],[0,318],[50,318],[100,318]],11,3)
  panel(shade(bib,.8),[[120,-94,94],[193,-97,97],[203,-100,100]],15)
  sewn(cream,[-93,196],[93,196],19)
 }
 // A cut opening is its own neckline: the front edge is drawn over the
 // clavicles while the rear half turns up under the hair. No cylinder.
 if(!sweater&&id!==4){
  const drop=[362,374,410,377,385,377,347,390,367,377,355,429,404,337,440,324,300,342,428][id]
  const spread=[66,55,64,76,70,67,61,52,64,64,65,57,72,53,65,98,63,83,54][id]
  const plunge=dress||buttonDown||id===0||id===6
  const neckline=(u:number,t:number,margin=0):P=>{
   const d=u*2-1,k=Math.abs(d)
   const base=drop+(426-drop)*(plunge?k:1-Math.sqrt(Math.max(0,1-k*k)))
   const y=mix(base,475-9*k*k,t)
   const x=d*(mix(spread,61,t)-28*clamp((y-450)/20))
   const h=19-10*t+4*Math.cos(k*2.2)-margin
   const p=front(x,y,h)
   // soften the hollow at the throat and raise the clavicle arch
   p[2]-=5*Math.exp(-(((y-400+Math.abs(x)*.12)/9)**2))-8*Math.exp(-((x/16)**2))*Math.exp(-(((y-403)/21)**2))
   const n=clamp((y-406)/75)
   const blend=n*n*(3-2*n)
   p[2]=mix(p[2],-57+19*k*k,blend)-10*Math.sin(n*Math.PI)
   p[2]+=33*clamp((y-452)/20)**2
   return p
  }
  b.finish(.59)
  b.grid(skin,36,22,(u,t)=>neckline(u,t), (u,t)=>{
   const k=Math.abs(2*u-1)
   return .88-.072*t-.12*k+.063*Math.sin(6*t+3*k)
  })
  b.finish(.76)
  const edge=arc(28,u=>neckline(u,0,-1))
  const binding=id===12?cream:vest||tee?trim:id===13?coat:id===16?ink:buttonDown?cream:dark
  b.tube(binding,edge,vest?6:tee?4:2.7,7)
  if(tee)b.tube(shade(coat,.58),edge.map(([x,y,z])=>[x,y-6,z-3]),1.6,5)
  if(id===13){
   // Light undershirt inside the open work shirt.
   panel(0xfff1d7,[[331,-3,3],[348,-15,15],[370,-31,31],[394,-41,41],[408,-47,47]],29,12)
   pipe(0xe8d8be,[[-46,413],[-32,409],[0,403],[32,409],[46,413]],31,3)
   for(const k of side){
    const p:Cut[]=[[182,58,109],[201,47,127],[283,46,128],[297,51,125]]
    panel(shade(coat,.73),p.map(([y,l,r])=>[y,k*l,k*r]),15)
    panel(coat,[[265,k*44,k*129],[304,k*43,k*131]],19)
    sewn(0xaa916d,[k*50,272],[k*124,272],23)
    snap(k*85,274,24,4)
   }
   b.ball(0xbf7535,front(97,342,15),[36,18,6],18,6)
   b.ball(0xedbc65,front(97,342,21),[31,14,4],18,6)
   pipe(ink,[[79,339],[87,347],[97,337],[110,346]],26,2)
   pipe(0xe24630,[[-83,287],[-86,339]],18,4)
  }
  if(vest){
   for(const k of side){
    const edge:Point[]=[[k*131,276],[k*131,302],[k*136,343],[k*148,371],[k*147,393],[k*133,405],[k*107,419],[k*84,431]]
    pipe(trim,edge,10,4)
    pipe(shade(coat,.63),edge.map(([x,y])=>[x-k*6,y]),9,2)
   }
  }
  if(buttonDown||id===16||id===1){
   const color=id===13?coat:id===16?0xaf316a:id===5?0xaa4235:id===1?dark:cream
   for(const k of side){
    const rim=(u:number,t:number):P=>{
     const x=mix(26+57*u,74+44*u,1-t)
     const y=mix(id===13?351+54*u:369+44*u,451+7*u,t)
     const z=mix(-143+50*u,-104+63*u,t)-8*Math.sin(Math.PI*u)
     return [k*x,y,z]
    }
    b.grid(color,12,8,rim,(u,t)=>.75+.18*Math.sin(Math.PI*u)+.12*t)
    b.tube(shade(color,.61),arc(10,u=>rim(u,0)),1.55,5)
    b.tube(shade(color,.72),arc(10,t=>rim(0,t)),1.55,5)
    if(id===13||id===2)b.ball(metal,rim(.14,.13),[5,5,3],8,5)
   }
  }
  if(id===13||id===5||id===2||id===11){
   pipe(shade(shell,.8),[[0,120],[0,180],[0,225],[0,269],[0,296],[0,320]],11,4)
   for(let j=0;j<4;j++)snap(0,275-44*j,17,5)
  }
  if(id===15||id===16||id===7||id===8){
   const chain=arc(32,u=>{
    const x=(2*u-1)*68,y=339+90*Math.abs(2*u-1)**1.28
    const p=front(x,y,32)
    return p
   })
   b.tube(id===15?ink:metal,chain,1.6,6)
   if(id===15)b.tube(cream,[[0,340,-151],[4,332,-156],[14,323,-165],[13,317,-169],[8,313,-173],[-14,312,-172]],[2,3,7,7,5,1],8)
   else{
    b.ball(metal,[0,331,-161],[12,15,6])
    b.ball(id===16?0xcb1a6b:trim,[0,331,-166],[8,11,4])
   }
  }
 }
 // Gussets, pocket welts and tonal topstitching.
 for(const k of side){
  pipe(dark,[[k*85,127],[k*102,197],[k*123,259],[k*130,285],[k*144,318]],6,1.9)
  if(!work&&!tee){
   panel(dark,[[225,k*65,k*139],[238,k*64,k*141],[243,k*69,k*137]],7)
   sewn(lit,[k*69,238],[k*135,238],11)
   if(id===0||id===4){
    panel(trim,[[274,k*58,k*140],[282,k*59,k*144]],9)
    panel(cream,[[286,k*58,k*142],[289,k*58,k*142]],9)
   }
  }
 }
 if(!work&&!dress&&!tee&&!buttonDown){
  const zip:Point[]=[[0,35],[0,76],[0,122],[0,180],[0,236],[0,269],[0,296],[0,322],[0,355],[0,381]]
  pipe(dark,zip,12,4);pipe(metal,zip,15,1.5)
  for(let j=0;j<21;j++)pipe(metal,[[j%2?4:-4,188+9*j],[0,188+9*j]],16,1.1)
  b.oval(metal,[[331,4,2,-143],[351,5,3,-136],[354,4,2,-134]],8)
 }
 if(bow){
  for(const k of side){
   const bowColor=id===11?coat:trim
   b.grid(bowColor,10,8,(u,t)=>[k*(5+45*u),389+(t-.5)*(19+33*u)-6*u,-130-12*u-6*Math.sin(Math.PI*t*3)*u],(_,v)=>.8+.2*Math.sin(v*9))
  }
  b.ball(ink,[0,389,-133],[12,13,8],10,5)
  b.ball(metal,[0,389,-140],[5,5,4],8,4)
 }
 if(id===4){
  const scarf=0xd62e28
  for(let j=0;j<3;j++){
   b.grid(j===2?shade(scarf,1.14):scarf,36,4,(u,v)=>{
    const a=u*TAU,h=Math.cos(a)
    const d=103-9*j+10*Math.sin(v*Math.PI)
    return [Math.sin(a)*d,402+j*17+v*21+11*Math.sin(a+.7*j)-16*h,-h*(d+16)]
   },(_,v)=>.58+.48*Math.sin(Math.PI*v*.9),undefined,true)
  }
  b.tube(scarf,[[-61,422,-105],[-96,372,-108],[-90,332,-133],[-115,276,-146]],[17,24,17,6],12)
 }
 if(id===14){
  const h=440
  // A brooch with an inset cabochon and a tiny reflected highlight.
  const z=-111
  b.ball(ink,[0,h,z],[19,25,9],12,7)
  b.ball(metal,[0,h,z-6],[17,22,9],12,7)
  b.ball(trim,[0,h,z-10],[13,18,10],12,7)
  b.ball(cream,[4,h+6,z-19],[3,5,1.5],8,5)
 }
 if(id===6||id===12){
  const rubber=0x181321
  b.tube(rubber,arc(19,u=>[115*Math.cos(u*Math.PI),406+18*Math.sin(u*Math.PI),123*Math.sin(u*Math.PI)-77]),9,8)
  for(const k of side){
   const cup=(color:number,r:number,z:number,d:number)=>{
    b.grid(color,24,5,(u,v)=>{
     const a=TAU*u,w=r*(.88+.12*Math.sin(v*Math.PI))
     return [k*(103+w*Math.sin(a)),393+w*1.11*Math.cos(a),z-d*v+k*w*.28*Math.sin(a)]
    },(_,v)=>.66+.32*Math.sin(Math.PI*v),undefined,true)
   }
   cup(rubber,48,-77,30);cup(trim,46,-107,7);cup(ink,43,-114,14)
   b.ball(rubber,[k*103,393,-126],[40,45,8],20,9)
   for(let j=-1;j<=1;j++)b.tube(trim,[[k*103+9*j,383+4*Math.abs(j),-136],[k*103+9*j,406-4*Math.abs(j),-136]],2,6)
  }
 }
 if(id===3||id===7||id===14||id===17){
  const web=id===7?0xff9343:0x1d2333
  const path:Cut[]=[[-16,108,145],[73,83,120],[141,39,85],[203,-5,40],[243,-42,5],[278,-70,-23],[299,-84,-40],[324,-102,-61],[343,-113,-73],[376,-128,-90],[397,-129,-95],[410,-116,-84],[421,-103,-73]]
  panel(web,path,driver?25:22)
  for(const edge of [1,2])pipe(0x596374,path.map(r=>[r[edge],r[0]]),driver?28:25,1.8)
  panel(metal,[[232,-45,13],[240,-46,15]],32)
  if(id===3){
   const shadow=0x18202c
   b.oval(shadow,[[120,68,18,-178],[125,78,29,-178],[203,78,29,-178],[210,69,24,-178]],16,.28)
   for(const [k,col] of [metal,shadow,0x326889,0x142338].entries())b.ball(col,[0,166,-211-7*k],[41-6*k,41-6*k,10],18,6)
   b.ball(cream,[41,192,-207],[21,9,4],8,4)
  }
 }
 if(id===8||id===16){
  for(let j=0;j<7;j++){
   const a=j*TAU/7
   b.ball(j%2?trim:0xbf264f,[96+10*Math.cos(a),344+10*Math.sin(a),-117],[11,6,7],9,5,a)
  }
  b.ball(metal,[96,344,-127],[7,7,5])
 }
 if(id===14||sportBadge(id)){
  // Enamel triple chevron, pressed edge, reverse underlay.
  const x=driver?96:-103
  for(const [k,c] of [ink,trim,ink].entries()){
   const w=27-3*k
   panel(c,[[302+k*3,x-w*.6,x+w*.6],[315,x-w,x+w],[342-k*3,x-w,x+w]],13+3*k,8)
  }
  for(const j of [-1,0,1])pipe(trim,[[x-4+j*9,316],[x+3+j*9,330]],23,2.3)
 }
 // Return to the host builder's units, preserving authored joint weights.
 for(let i=start;i<b.pos.length;i+=3){
  if(driver){b.pos[i+1]=668+b.pos[i+1]*.795;b.pos[i+2]-=36}
  else for(let k=0;k<3;k++)b.pos[i+k]=offset[k]+b.pos[i+k]*.001
 }
 b.joint(bone,offset)
 b.finish()
}
function sportBadge(i:number){return i===0||i===4||i===7}
