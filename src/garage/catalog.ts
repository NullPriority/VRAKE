import {stock,normalizeBuild,type Paint,type Build} from './build'

export type Channel=keyof Paint
export const channels:Record<Channel,string>={main:'Body',hood:'Hood',accent:'Contrast',stripe:'Stripe',trim:'Trim',rim:'Rims'}
export const swatches=[
 '#294d60','#ffdfb4','#ff670b','#434047','#92897e','#fdfcf2','#b9c7cb','#687582','#262e37','#0c1118',
 '#751a23','#c31d24','#ff3235','#ff7f69','#ff9752','#db943c','#ffbd23','#ffe144','#eff96a','#a7f542',
 '#285035','#008451','#12c780','#52edb4','#95ffde','#008584','#009fb7','#4af8ff','#81d3ea','#e1f5ff',
 '#191f41','#193487','#1855c1','#388aff','#7465ff','#552f90','#ac55ff','#ff4dba','#fb819c','#f9c8da',
 '#481d29','#873986','#951654','#ed1761','#d04c24','#974b34','#6b4835','#b99868','#a1a576','#e0cc91'
]
export const blueprints:{name:string;note:string;build:Build}[]=[]
function recipe(name:string,note:string,colors:string,parts:number[]){
 const [main,hood,accent,stripe,trim,rim]=colors.split(' ').map(v=>'#'+v)
 const [bumper,scoop,arches,spoiler,wheels,finish,livery]=parts
 const build=normalizeBuild({bumper,hood:scoop,arches,spoiler,wheels,finish,livery,paint:{main,hood,accent,stripe,trim,rim}})
 blueprints.push({name,note,build})
}
blueprints.push({name:'Tidebreak',note:'Original · 04',build:stock})
recipe('Day shift','Taxi · Slalom','ffbd23 ffbd23 171e22 fdfcf2 262e37 fdfcf2',[1,4,1,1,4,0,3])
recipe('Pit lane','Race · Le Mans','c31d24 751a23 fcebd9 fdfcf2 181c20 b99868',[3,2,2,3,1,2,2])
recipe('Poolside','Cruise · Mesh','11adb7 11adb7 dffbed ff7f69 26505a e1f5ff',[0,0,1,1,2,0,4])
recipe('Night bus','Street · Twin fin','191f41 161934 873986 4af8ff 12101f 4af8ff',[3,3,2,5,3,2,4])
recipe('Timberline','Gravel · Satin','285035 434047 e0cc91 ff9752 262e37 e0cc91',[2,4,3,2,4,1,3])
recipe('Afterburn','Drag · Shaker','ff670b 262e37 181c20 ffdfb4 262e37 b9c7cb',[1,1,2,4,1,0,2])
recipe('Sakura','Tour · Comet','f9c8da fb819c 481d29 ed1761 481d29 fdfcf2',[1,2,1,2,2,2,4])
recipe('Monarch','Clean · Polish','551c56 551c56 412442 dbaa52 1e1121 e0cc91',[0,0,1,1,2,3,1])
recipe('Cold front','Ice · Rally disc','fdfcf2 e1f5ff 1855c1 009fb7 193487 193487',[2,3,3,2,4,0,3])
recipe('Outrun','Sprint · Satin','a7f542 101721 101721 12c780 0c1118 262e37',[3,4,2,4,3,1,3])
recipe('Carbon','Stealth · Satin','1f2226 191c20 34383b 121516 0c1118 687582',[3,4,2,3,1,1,1])
export const tuneRows=[
 ['height','Ride height',['−40 mm','Factory','+40 mm'],'Lower for a planted stance. Raise the body to clear uneven streets.'],
 ['roll','Body roll',['Firm','Factory','Soft'],'Firm resists lean in tight corners. Soft lets the body settle into a bank.'],
 ['tires','Tire size',['205 / 710','225 / 750','245 / 790'],'Width / diameter in mm. Smaller tires respond faster. Larger tires add grip.']
] as const
