import type * as T from 'three/webgpu'
import type {Streets} from '../../world/streets'
import {Batch,generator} from './kit'
import {District,finish} from '../../scenery/mesh'
import {landscape} from '../../scenery/headlands'
import {dockCrane,marina,seaPlane} from '../../scenery/marina'
import {neighborhoods} from '../../scenery/neighborhoods'

export const crane=dockCrane
export {sampleBlock} from '../../scenery/quarter'
export {sampleLandmark} from '../../scenery/landmarks'

export function scenery(t:Streets,root:T.Group,material:T.MeshStandardNodeMaterial){
 const r=generator(465816), coating=finish()
 const harbor=new District(), land=new District(), cranes=new Batch()
 const relief=landscape(t,root,land,generator(384791))
 marina(harbor,cranes,t,r)
 seaPlane(root,t,harbor,land,coating,relief)
 harbor.add(root,coating,'Pilots and islands')
 land.add(root,coating,'Old town hillside')
 root.add(cranes.mesh('Dock cranes',material,false))
 neighborhoods(t,root,coating,r)
}
