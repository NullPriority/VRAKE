import { HZ } from '../contracts'
export const profile={
  id:'strake-rail-v13', engine:'rapier3d-deterministic-compat@0.21.0', ranked:false,
  masonry:{minimum:1.65,rest: .46,cap:9.5,quietTicks:27},
  trafficCrash:{linearDelta:.14,angularDelta:.12,angularDamping:.48,friction:.86},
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
  tools:{kick:42,clamp:72,trim:68},
  air:{maxWork:17500,maxImpulse:10400,roll:2980,trimRoll:5100,rollRate:3.72,trimRate:4.45},
  course:{
    maxWork:44000,maxImpulse:28500,flipRate:5.65,flipTorque:24600,yawRate:4.4,yawTorque:17600,
    landingTicks:54,landingN:8800,dragTicks:48,rechargeTicks:18*HZ,skillCredit:.5
  },
  precision:{
    flushDegrees:3,flushImpact:20,flushExtraN:2600,
    driftSweetTicks:20,driftMinArc:.45,driftRetain:.67,driftExtraN:13500,
    exitN:1800,exitTarget:1.09,bonusCeiling:43
  },
  suspension:{k:25600,extension:.45475,bumpDamping:2140,reboundDamping:3070,progressive:250000},
  rally:{
    enter:12,exit:7,chargeTicks:48,settleTicks:12,boostTicks:54,boostN:4800,
    surfaces:{
      asphalt:{grip:1.31,relaxation:1,drag:0},
      gravel:{grip:1.05,relaxation:1.17,drag:130},
      grass:{grip:.82,relaxation:1.38,drag:205},
      dirt:{grip:.93,relaxation:1.24,drag:170},
      snow:{grip:.77,relaxation:1.43,drag:117},
      rumble:{grip:1.12,relaxation:1.06,drag:100},
      paint:{grip:.87,relaxation:1.09,drag:10},
    }
  },
} as const
export const dt=1/(HZ*profile.substeps)
