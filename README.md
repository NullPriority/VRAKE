# VRAKE

An original single-player driving game set in Tidebreak City. [Play VRAKE](https://nullpriority.com/VRAKE/) on desktop in a recent WebGPU browser. All results are unranked and local.

**Daily Descent** follows one authored 1.5 km course. Drive through the gates, watch for traffic, and decide whether to take the marked jump. A finish saves your personal ghost for the next attempt. A wreck ends the run.

**Fare Frenzy** is a 90-second taxi practice shift. Stop in the starting ring for Nori, then follow the drop-off guidance downhill. Stop in the destination ring for 0.4 seconds. Each delivery banks the fare and refills all three tools. The left launch line offers an aerial route with breakable props. Land on the wheels to keep the stunt bonus. A wreck keeps only your banked points.

## Drive

| Action | Keyboard | Xbox | PlayStation |
| --- | --- | --- | --- |
| Steer or yaw | A / D | Left stick | Left stick |
| Throttle / brake | W / S | RT / LT | R2 / L2 |
| Handbrake | Space | X | Square |
| Air pitch | Release then press W / S | Left stick | Left stick |
| Barrel roll | Q / E | LB / RB | L1 / R1 |
| KICK, forward thrust | 1 | A | Cross |
| CLAMP, hold road contact | 2 | B | Circle |
| TRIM, stronger air control | 3 | Y | Triangle |
| Fare recovery when stuck | Hold T | Hold D-pad down | Hold D-pad down |
| Pause, controls, restart | Escape, R | Menu | Options |
| Graphics | F2 or menu | Menu → Graphics | Options → Graphics |

Press and release a controller button to select it. The first press activates the controller. Standard Xbox and PlayStation mappings are supported in code. Physical device coverage varies. Release the triggers and sticks before returning to driving. In the yard and taxi, hold brake near rest to engage reverse. Recovery requires qualifying as stuck, forfeits the active fare, and costs eight seconds. It keeps the damage.

Use G to cycle personal ghost visibility. P exports the last result or a paused input recording. L loads a local .vrake file from the menu. Dropping it on the game also works. Replay drives a new simulation with the recorded actions. Imported records do not set your personal best.

The graphics workbench opens on Tidebreak Daylight. It pauses practice. Use the six tabs, save up to ten local presets, or transfer settings as JSON. Reset a group, revert the last change, or restore the built-in default. Graphics settings never enter the simulation.

## Run locally

Use Node 24 and npm. The application is mounted at the case-sensitive path /VRAKE/.

```sh
npm ci
npm run dev
```

Open [the game](http://127.0.0.1:5173/VRAKE/), [the yard](http://127.0.0.1:5173/VRAKE/?mode=yard), [the modeling studio](http://127.0.0.1:5173/VRAKE/?workshop&view=port), or [the solved impact timeline](http://127.0.0.1:5173/VRAKE/?workshop&impact&view=impact). The studio crush slider is a visual test. The impact timeline runs the Worker into an offset pole and retains every tick. Toggle carrier bounds and wheel contacts or scrub to compare points in the run. The ground datum is the projected axle midpoint, with +X right, +Y up and −Z forward.

For the yard roll, drive straight at full throttle. As the wheels leave the ramp use E and TRIM, hold E for roughly 1.37 seconds, release and brake after landing. Try [the offset crash lane](http://127.0.0.1:5173/VRAKE/?mode=yard&lane=12) for damage or [the head-on lane](http://127.0.0.1:5173/VRAKE/?mode=yard&lane=24) for a wreck. R rebuilds the entire attempt.

## Verify and build

```sh
npm test
npm run verify
npm run build
npm run preview
```

Verification drives both courses with feedback-controlled actions, encodes the inputs, creates new WASM worlds, then compares complete physics snapshots and mode state from tick zero. It writes practice inputs and telemetry under docs/work/evidence/integration. Serve dist over HTTPS, or use localhost for testing. The Rapier compatibility distribution embeds WASM in the dedicated browser Worker. Jolt is used only for the independent comparison fixture. Three.js WebGPURenderer, TSL materials, GPU effects, Web Audio, keyboard, Gamepad and UI run on the main thread.

The Strake uses a 1,250 kg physical assembly with four translating, permanently shortening suspension carriers. The model is a bounded approximation. Failed wheels lose support. No arbitrary tearing is simulated. Both modes use 120 fixed ticks per second and two physics substeps. Verification here covers unranked practice, with no accounts or public leaderboard.

Code is [MIT licensed](LICENSE). See [art attribution](ART.md) and [third-party notices](public/THIRD-PARTY.txt).
