import type {Group,Object3D} from 'three/webgpu'
import type {Car,Snapshot} from './contracts'
export interface Sedan {
 root:Group
 debris?:Group
 door?(side:-1|1,fraction:number):void
 revision:string
 parts:Record<string,Object3D>
 apply(car:Car):void
 probe(amount:number):void
 taxi(active:boolean):void
 dispose():void
}
export interface Environment {root:Group; apply(frame:Snapshot):void; dispose():void}
