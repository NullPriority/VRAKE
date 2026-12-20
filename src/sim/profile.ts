import { HZ } from '../contracts'
export const profile={
  id:'strake-rail-v3', engine:'rapier3d-deterministic-compat@0.21.0', ranked:false,
  hz:HZ, substeps:2, iterations:6, pgs:1,
  massKg:{cell:850,corner:100,total:1250},
  // This allocation is included in the original 100 kg carrier, never added on top.
  wheel:{reservedKg:18,width:.225,bevel:.025,maxSeparationNs:78,releaseWorkFraction:.2},
  rail:{stiffness:1_450_000, damping:17_500, travel:.395, yield:.032, flow:90,
    failed:.29, intrusion:.36},
  spring:{k:53000,c:4750,bumpStop:290000,radius:.375,rideLength:.335,extension:.393,maxBump:.215},
  severityMethodId:'point-normal-closing-v1',severityMetric:'point_normal_closing',
  heavyThresholdMmps:11000,
  episode:{quiet:650,minimum:1800,rise:400,quietTicks:12,absentTicks:2},
  props:{breakMmps:3000,crateImpulseKg:10,signImpulseKg:5,capNs:240},
  tools:{kick:42,clamp:72,trim:96},
  air:{maxWork:44000,maxImpulse:16000},
} as const
export const dt=1/(HZ*profile.substeps)
