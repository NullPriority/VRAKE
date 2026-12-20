import type * as T from 'three/webgpu'
import type {Streets} from '../../world/streets'
import {Batch,generator} from './kit'
import {District,finish} from '../../scenery/mesh'
import {mountains,uplands} from '../../scenery/headlands'
import {dockCrane,marina,seaPlane} from '../../scenery/marina'
import {neighborhoods} from '../../scenery/neighborhoods'

export const crane=dockCrane

export function scenery(t:Streets,root:T.Group,material:T.MeshStandardNodeMaterial){
 const r=generator(465816), coating=finish()
 const harbor=new District(), land=new District(), cranes=new Batch()
 mountains(harbor,t,r)
 marina(harbor,cranes,t.mode==='fare',r)
 uplands(t,land,r)
 seaPlane(root)
 harbor.add(root,coating,'Pilots and islands')
 land.add(root,coating,'Old town hillside')
 root.add(cranes.mesh('Dock cranes',material,false))
 neighborhoods(t,root,coating,r)
}
