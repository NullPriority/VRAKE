import type {Solid,V} from '../contracts'
import type {EndlessPiece,streetPoint} from './endless'
import type {Flank,JumpStreet} from './landing'

export type Crossing={
  id:string; branch:JumpStreet; side:Flank; start:number; end:number
  /** Traversed from the fast edge to the inside of the landing plaza. */
  via:V[]; pieces:EndlessPiece[]
}
type Wall=(id:string,family:string,kind:'wall',p:V,size:V,h:number,g:number)=>void

/** Reuse both existing edges cut for cut. This gives the full junction
 * depth to either turn, including a diagonal at speed. The top and toe
 * close against the adjacent buildings and stop cars entering the lots. */
export function crossStreets(root:string,pieces:EndlessPiece[],solids:Solid[],deck:V[],
  link:(a:EndlessPiece,b:EndlessPiece)=>void,point:typeof streetPoint,wall:Wall):Crossing[]{
  const opened=new Set<string>()
  function connect(branch:JumpStreet,start:number,end:number):Crossing{
    const id=root+'cross/'+branch
    const fast=pieces.filter(m=>m.branch==='fast'&&!m.plaza&&!m.crossing&&m.station>=start&&m.station<end)
    const other=pieces.find(m=>m.branch===branch&&m.station===start&&!m.plaza)!
    const side:Flank=other.a.x>fast[0].a.x?1:-1
    const wings=pieces.filter(m=>m.branch===branch&&m.plaza===-side&&m.station>=start&&m.station<end)
    const spans:EndlessPiece[]=[],via:V[]=[]
    for(const [i,lane] of fast.entries()){
      const wing=wings[i],{station,endStation,zone,surface}=lane
      opened.add(lane.id+'/edge/'+side)
      opened.add(wing.id+'/facade')
      lane[side<0?'leftWall':'rightWall']=false
      wing[side<0?'rightWall':'leftWall']=false
      function cut(f:0|1){
        const p=point(lane,f,side*(f?lane.widthB:lane.widthA)/2)
        const q=point(wing,f,-side*(f?wing.widthB:wing.widthA)/2)
        const width=side*(q.x-p.x),bank=Math.atan((q.y-p.y)/(q.x-p.x))
        const mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2,z:p.z}
        if(f?endStation===end:station===start){
          wall(id+'/return/'+f,'cross-wall','wall',{...mid,y:mid.y+1.25,z:mid.z+(f?-.43:.43)},
            {x:1,y:4.5,z:Math.hypot(width,q.y-p.y)+.45},Math.PI/2,bank)
        }
        return {mid,width,bank,l:side<0?q:p,r:side<0?p:q}
      }
      const {mid:a,width:widthA,bank:bankA,l,r}=cut(0)
      const {mid:b,width:widthB,bank:bankB,l:left,r:right}=cut(1)
      const name=id+'/'+station
      const m:EndlessPiece={id:name,a,b,width:(widthA+widthB)/2,widthA,widthB,station,endStation,
        kind:'grade',zone,risk:'fast',branch:'fast',surface,crossing:branch,shortcut:false,
        bankA,bankB,h:Math.atan2(b.x-a.x,a.z-b.z),leftWall:false,rightWall:false,
        ports:[{id:name+'/entry',p:a,heading:Math.PI,width:widthA},{id:name+'/exit',p:b,heading:0,width:widthB}]}
      const middle=(start+end)/2
      if(station<=middle&&middle<endStation){
        const f=(middle-station)/(endStation-station)
        for(const k of [-side,0,side])via.push(point(m,f,k*(widthA+(widthB-widthA)*f)/2))
      }
      if(i)link(spans[i-1],m)
      deck.push(l,a,b,l,b,left,a,r,right,a,right,b)
      pieces.push(m)
      spans.push(m)
    }
    return {id,branch,side,start,end,via,pieces:spans}
  }
  const result=[connect('safe',138,186),connect('stunt',402,456)]
  for(let i=solids.length-1;i>=0;i--)if(opened.has(solids[i].id))solids.splice(i,1)
  return result
}
