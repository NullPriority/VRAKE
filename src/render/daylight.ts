import {Vector3} from 'three/webgpu'
import {uniform} from 'three/tsl'

/** Shared optical references for the sky, water and environment. Neither uniform is sampled by the simulation. */
export const sunDirection=uniform(new Vector3().setFromSphericalCoords(1,(90-15)*Math.PI/180,151*Math.PI/180))
export const atmosphereTime=uniform(0)
