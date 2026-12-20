import type {V} from '../contracts'

export type Zone='market'|'canal'|'harbor'
export type Risk='safe'|'fast'|'stunt'
export type Piece='junction'|'straight'|'grade'|'launch'|'receiver'
export type Socket={id:string;p:V;heading:number;width:number}
export type StreetModule={
  id:string; kind:Piece; zone:Zone; risk:Risk; a:V; b:V; width:number; ports:Socket[]
}
export type Form={kind:Piece;zone:Zone;risk?:Risk;width:number;length:number;rise?:number}
export type Connection={from:string;to:string}
export type District={pieces:StreetModule[];connections:Connection[]}
const half=Math.PI/2
const normal=(h:number)=>Math.atan2(Math.sin(h),Math.cos(h))
const along=(p:V,h:number,d:number,rise=0)=>({x:p.x+Math.sin(h)*d,y:p.y+rise,z:p.z-Math.cos(h)*d})
const distance=(a:V,b:V)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

/** A and B are centreline deck endpoints, in metres. Port headings always
 * face out. Place a new piece's A against an existing open socket. */
export function moduleAt(id:string,a:V,heading:number,form:Form):StreetModule{
  const {kind,length,width,rise=0,zone,risk='safe'}=form
  if(!id||!(length>0&&width>0)||![heading,rise,length,width,a.x,a.y,a.z].every(Number.isFinite))throw Error('Invalid road piece '+id)
  if(kind==='junction'&&rise!==0)throw Error('Junction must be level')
  const b=along(a,heading,length,rise)
  const ports:Socket[]=[]
  const add=(name:string,p:V,h:number,w:number)=>ports.push({id:id+'/'+name,p,heading:normal(h),width:w})
  add('entry',a,heading+Math.PI,width)
  add('exit',b,heading,width)
  if(kind==='junction'){
    const mid=along(a,heading,length*.5)
    add('left',along(mid,heading-half,width*.5),heading-half,length)
    add('right',along(mid,heading+half,width*.5),heading+half,length)
  }
  return {id,kind,zone,risk,a,b,width,ports}
}

export function matches(a:Socket,b:Socket){
  return distance(a.p,b.p)<1e-5&&Math.abs(a.width-b.width)<1e-5&&Math.cos(a.heading-b.heading)<-.999999
}

/** Supports extending along any open edge. The caller supplies the stable
 * parent-based address. No random state, camera position or elapsed time. */
export function extendStreet(at:Socket,key:string,form:Form){
  const next=moduleAt(key,at.p,at.heading,form)
  if(!matches(at,next.ports[0]))throw Error('Connector mismatch: '+at.id+' / '+key)
  return next
}
export function assemble(pieces:StreetModule[]):District{
  const connections:Connection[]=[]
  const ports=pieces.flatMap(p=>p.ports)
  const used=new Set<string>()
  if(new Set(pieces.map(p=>p.id)).size!==pieces.length)throw Error('Duplicate module address')
  for(const [i,a] of ports.entries())for(let j=i+1;j<ports.length;j++){
    const b=ports[j]
    if(!matches(a,b))continue
    if(used.has(a.id)||used.has(b.id))throw Error('Ambiguous port '+a.id)
    used.add(a.id);used.add(b.id)
    connections.push({from:a.id,to:b.id})
  }
  return {pieces,connections}
}

// Physical Lowerworks bake. Streets are identified by grid coordinates, so
// inserting detail on one patch cannot renumber other pieces or their sockets.
export const rows=[[23,12],[-24,12],[-58,8],[-84,8],[-118,4],[-165,4]]
export const columns=[-23,23,71.5,92.5,141,187]
export function lowerworks():District{
  const grid:StreetModule[][]=[]
  const pieces:StreetModule[]=[]
  for(let row=0;row<5;row++){
    grid[row]=[]
    const [south,y]=rows[row],[north,exit]=rows[row+1]
    const zone:Zone=row===0?'market':row===4?'harbor':'canal'
    for(let col=0;col<5;col++){
      const id='lowerworks/'+row+'/'+col
      const left=columns[col],right=columns[col+1]
      let piece:StreetModule
      if(row%2){
        if(col%2)continue
        piece=extendStreet(grid[row-1][col].ports[1],id,{
          kind:'grade',width:right-left,length:south-north,rise:exit-y,zone,risk:col===2?'fast':'safe'
        })
      }else if(col%2){
        piece=extendStreet(grid[row][col-1].ports[3],id,{
          kind:'straight',width:south-north,length:right-left,zone,risk:row===2?'fast':'safe'
        })
      }else{
        piece=moduleAt(id,{x:(left+right)/2,y,z:south},0,{
          kind:'junction',width:right-left,length:south-north,zone
        })
      }
      grid[row][col]=piece
      pieces.push(piece)
    }
  }
  return assemble(pieces)
}
