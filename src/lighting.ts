import * as T from 'three/webgpu'
/** A small analytic studio for reproducible reflection cards with no downloaded HDR. */
export function lightBox(renderer:T.WebGPURenderer,studio=false){
 const room=new T.Scene()
 room.background=studio?new T.Color(.036,.04,.046):new T.Color(.18,.2,.22)
 function card(x:number,y:number,z:number,w:number,h:number,power:number){
  const lamp=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicNodeMaterial({color:new T.Color(power,power*.986,power*.95),side:T.DoubleSide}))
  lamp.position.set(x,y,z);lamp.lookAt(0,0,0);room.add(lamp)
 }
 if(studio){
  card(-2,5,0,2,14,5);card(3,5,0,3,12,3.2)
  card(-6,2.7,0,14,.76,9);card(6,1.8,0,14,.65,7)
  card(-6,.15,-4,1.4,4,1.85);card(0,2,-7,9,1.6,2.8);card(0,4,7,16,1.2,6)
  card(3,.8,-6,1,5,2.8);card(-5,1.3,4,.9,4,3.7)
 }else{
  card(0,5,0,6,14,2.4);card(-6,2,0,12,1.1,4.5);card(6,1.5,0,14,.7,6);card(0,3,-7,9,2,2);card(0,4,7,16,1.4,3.7)
 }
 const pmrem=new T.PMREMGenerator(renderer)
 const map=pmrem.fromScene(room,0,.1,25,{size:256}).texture
 pmrem.dispose()
 room.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
 return map
}
export function contactPatch(){
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=512
 const ctx=canvas.getContext('2d')!
 ctx.filter='blur(12px)'
 ctx.fillStyle='rgba(12,13,18,.82)'
 ctx.fillRect(49,68,158,375)
 for(const x of [41,215])for(const y of [121,391])ctx.fillRect(x-17,y-30,34,60)
 ctx.filter='blur(4px)'
 for(const x of [53,203])for(const y of [123,389])ctx.fillRect(x-13,y-18,26,36)
 const patch=new T.Mesh(new T.PlaneGeometry(2.65,5.2),new T.MeshBasicNodeMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}))
 patch.rotation.x=-Math.PI/2
 patch.position.y=.008
 return patch
}
