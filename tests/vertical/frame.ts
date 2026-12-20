import * as T from 'three/webgpu'
import {stage} from '../../src/world/endless'
import {streets} from '../../src/urban/render'
import {surfaces} from '../../src/art/world/modules/surfacing'

const renderer=new T.WebGPURenderer({antialias:true})
await renderer.init()
renderer.setSize(1536,864)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
document.body.style.margin='0'
document.body.append(renderer.domElement)
const scene=new T.Scene(),root=new T.Group()
scene.background=new T.Color(0x89bfd5)
const sun=new T.DirectionalLight(0xffdfba,3.6)
sun.position.set(-82,107,-227)
sun.target.position.set(-123,75,-213)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-56,right:56,top:43,bottom:-43,near:.1,far:130})
sun.shadow.normalBias=.031
scene.add(root,sun,sun.target,new T.HemisphereLight(0xd5e9ff,0xffc59c,1.48))
const s=stage(0)
streets(s,root,surfaces())
const camera=new T.PerspectiveCamera(52,16/9,.075,1000)
const screenshots:Record<string,number[][]>={
 gate:[[-102,77.1,-165],[-116,78.4,-186]],
 portal:[[-110,76.2,-175],[-118,78.7,-187]],
 cabin:[[-123.5,77.05,-205],[-129,77,-216]],
 bay:[[-122.3,77.1,-201],[-128.7,76.3,-201]],
 ceiling:[[-130,76,-216],[-135,78.5,-227]],
 stairs:[[-171,58,-424],[-187,46,-463]],
 switchback:[[-157,109,-322],[-212,61,-367]],
 roofAccess:[[-84,83,-140],[-106,75,-174]],
 slide:[[-185,54,-490],[-212,41,-517]],
 edge:[[-177,48,-546],[-215,37,-535]],
 bank:[[-186,25,-582],[-211,15,-599]],
 valet:[ [159,1.7,-635],[159,-3.6,-666] ],
 deck:[[-157,79,-258],[-168,73,-274]],
}
Object.assign(window,{inspectDeck:(name:string)=>{
 const [eye,target]=screenshots[name]
 camera.position.fromArray(eye);camera.lookAt(new T.Vector3().fromArray(target));renderer.render(scene,camera)
}})
