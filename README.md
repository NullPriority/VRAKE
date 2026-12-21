# VRAKE

An original single-player driving game set in Tidebreak City. [Play VRAKE](https://nullpriority.com/VRAKE/) in a recent WebGPU browser. The demo is unranked. Runs save on this device. You can choose to share a verified ghost.

## Sharing a drive

Open the leaderboard, choose your mode and select **Share my best**. Enter a public nickname of 1–16 characters with the physical keyboard, mouse or on-screen controller keyboard. Use the D-pad to move, A / Cross to select and B / Circle to cancel. Your last nickname is saved on this device. The server verifies recorded inputs before showing the name on the board. Only standard builds on seed 42 are eligible.

## Frame diagnostics

Press F3 during a drive for a live flame chart. The top plot covers the last 120 frames. Compare the last and worst frames underneath. The two rows of blocks show CPU phases and their parent groups. Gray is elapsed time outside the measured render callback. It may include browser work, GPU waits or display pacing. Physics runs separately and its reported cost is the sum of solved steps received since the prior frame. Press F3 again to hide the chart and clear its history.

For a repeatable measurement, serve a build with Vite preview on port 8875, then run `node tools/trace23.mjs 8875 before 2550 gap`. Repeat with the new build, changing the tag to `after`. Run `node tools/flame23.mjs before after` and open `scratch/r23/flame.html` to zoom into the sampled Chrome main-thread stacks. The raw .cpuprofile files also open in Chrome DevTools. For readable function names use `npx vite build --minify=false`. Use the same resolution and avoid other workloads while profiling.

## Curb strikes

The suspension on Plateau streets has a second spring stage at each corner. A hard strike against a steep curb compresses it, then the return damper settles the body. Slow crossings and normal weight transfer use the usual springs.

## RWD and the red chute

Mara and rear-wheel drive are the starting combination. Squeeze RT or R2 as you turn in to start a power slide. Feather the trigger while countersteering to trim the angle. On a keyboard, hold W for full power and Shift + W for 45%. X or Space locks the rear wheels only. Tap it to rotate, then ease off power and countersteer as you release. A long pull keeps the rear sliding. If the rear is already stepping out in RWD, a quick tap lets you use more steering lock in the opposite direction. Countersteer, release the lever and ease back onto the gas. The car still rotates if you stay on the lever or keep steering into the turn. For a tight switchback, try entering around 35 mph. Tap the handbrake for about a fifth of a second, hold the turn, ease to partial power and catch the rear as the exit comes into view. Open Pause → Controls to change keyboard or controller bindings. Assigning an occupied button swaps actions. Menu navigation stays on the standard controls. AWD remains selectable in Streets & car.

[Watch a brake-free drift exit](https://nullpriority.com/VRAKE/?watch=power&driver=8) · [Watch the new red service chute](https://nullpriority.com/VRAKE/?watch=service&driver=8) · [Drive seed 74 in RWD](https://nullpriority.com/VRAKE/?mode=fare&layout=plateau&seed=74&class=rwd&driver=8)

## Plateau shifts

[Jump the creek bridge](https://nullpriority.com/VRAKE/?watch=gap&driver=8) or [ride both shortcut bridges](https://nullpriority.com/VRAKE/?watch=foundry&driver=8). The flush islands and breakaway trees separate the fork into three streets. Look for the amber edge and brick on the inside of a bend. These aprons let you straighten the turn and rejoin before the next intersection. Their positions, lengths and depth vary with the street. Loose surfaces leave more room to slide on the outside.

The creek layout uses a separate Plateau board. Classic and Descent keep their existing personal records.

[Play Plateau](https://nullpriority.com/VRAKE/?mode=fare&layout=plateau&theme=city&sandbox=0&seed=42) · [Try seed 74](https://nullpriority.com/VRAKE/?mode=fare&layout=plateau&theme=city&sandbox=0&seed=74) · [Watch Mara complete two fares](https://nullpriority.com/VRAKE/?watch=tour)

The default shift starts with 90 seconds. The first five deliveries add 40 seconds each. From fare six the award drops by two seconds per delivery until it reaches 20. Door sequences pause the timer. Each passenger has a common drop-off plaza. Read the entire leg on the map while the passenger boards. The colored lines show the main roads. Read the roadside openings and landing markers to find the cuts. The overview shows faint hints, and the close map reveals each cut after entry. Judge the turns, length and payout before committing. After the fork, the local map zooms back in. D-pad up and down or + and − adjust map scale.

| Color | What to look for |
|---|---|
| Blue | Coastal sweep, alternate lanes and optional jumps. [Carry speed over Gullwing Gap](https://nullpriority.com/VRAKE/?watch=gap) or [see a hesitant approach](https://nullpriority.com/VRAKE/?watch=hesitate). |
| Red | Traffic, steep grades and switchbacks on some legs. [Try the plunge](https://nullpriority.com/VRAKE/?watch=plunge). A service lane can cut out two turns. |
| Yellow | Banked corners, linked hairpins or a short slalom. [Watch Corkscrew](https://nullpriority.com/VRAKE/?watch=hairpins) or [the sprint](https://nullpriority.com/VRAKE/?watch=sprint). |

Each district assembles its routes from the city seed and leg number. The easiest road to recognize may cost the most time. Seed 74 gives Yellow the shortest main road, while Red offers a difficult shortcut. [Station Cut](https://nullpriority.com/VRAKE/?watch=transfer) shows a mid-leg change of route. Switch the layout in **Streets & car** to **Classic** to drive the older independent destinations.

Press the **right stick** or **C** while looking around to hold a view relative to the car. Click again to return to chase. F2 opens Options with Graphics and Audio tabs. Preview the master, engine, turbo, tires, wind, crashes, passengers and game cues separately.

Mara is the default driver. Pickups cut between the driver and the rider before sweeping back behind the car. [Watch both shortcuts](https://nullpriority.com/VRAKE/?watch=foundry), [a handbrake exit](https://nullpriority.com/VRAKE/?watch=drift) or [a 360° stop](https://nullpriority.com/VRAKE/?watch=spin).

On Plateau, a controlled landing within 3° of the receiving road refills the boost. Keep the car aligned and the impact manageable. Brake before the turn, use the handbrake to rotate, then release it and apply power as the tires hook up. A perfect catch can briefly outrun your entry speed.

## City shortcuts and the custom shop

For a first tour, [watch Velvet clear Red and land on Yellow](https://nullpriority.com/VRAKE/?watch=crossover&look=poolside). This two-fare input recording runs 112 seconds. The jump is 29 seconds in. The car exits a long Blue curve onto an uphill spur to the right. Angle across the lower road and match the bank at the far end. The fare destination changes on supported touchdown.

| Recorded drive | What to try |
|---|---|
| [Sunset Parking](https://nullpriority.com/VRAKE/?watch=garage&look=night-bus) | Take the outer Blue line before the first jump. Break through the parking grille, leave across the roof, then take the garden cut, stepped streets and landslide bypass. |
| [Spillway and Crown Circle](https://nullpriority.com/VRAKE/?watch=spillway) | Use Yellow's outside edge, carry momentum across the dry channel and skim the center island. |
| [Moving transporter](https://nullpriority.com/VRAKE/?watch=carrier) | Catch the lowered tail of a moving hauler on Blue. |
| [Market](https://nullpriority.com/VRAKE/?watch=chaos) | Drive the space between the storefronts and sidewalk carts. A string of small impacts builds the property tip. |

In **Garage**, drag to orbit. Select a look, then choose fenders, wheels, bumpers, hood, rear wing, finish and graphics. Paint exposes six channels, each with 50 swatches and RGB adjustments. Setup gives three steps each for ride height, anti-roll response and tire size. Save three local builds. Apply keeps a configuration through reload. Cancel returns to the original. The shared board uses mechanical stock settings with unrestricted paint and bodywork. Tuned ghosts stay in separate device boards.

The initial air-control response is gentle. A ramp that catches one side starts a rotation. Hold the same direction to carry it farther, release for momentum or countersteer to slow the roll. A full flat takeoff roll still needs a long jump and sustained input.

## Start a shift

Choose one of eight drivers on the title screen, then open **Streets & car** for Harbor Heights, Copper Gulch or Frostline. Asphalt, loose dirt and snow change braking and cornering. Try [a free city drive](https://nullpriority.com/VRAKE/?mode=fare&theme=city&sandbox=1), [dirt](https://nullpriority.com/VRAKE/?mode=fare&theme=dirt&sandbox=1) or [snow](https://nullpriority.com/VRAKE/?mode=fare&theme=snow&sandbox=1).

**Leaderboard** orders fares by banked points and descents by finish time. Switch between all drives, your own runs and shared runs. Select a row to race it or choose **Race leader**. The cyan diamond tracks the noncolliding ghost on the road and map. Press G to change its visibility. **Air Cam** synchronizes up to six recordings on one timeline and favors higher-scoring fares or faster finishes. The driver list distinguishes scripted demo drives from personal and shared records. The clock and scores follow saved driving, with no live player tracking.

Use ↑ ↓ to select an individual or return to the group, ← → to scrub five seconds, Enter to pause and R to change playback speed. A controller uses the D-pad, confirm, back and menu buttons. The timeline and buttons support touch. For vibration, choose Controls → Vibration. Hardware and browser support vary.

**Sharing** is optional. Finish a timed run or pause after a delivery and cash out. Open the board and choose **Share my best** twice. Starting seed 42 has a separate shared top ten for each mode, district and drivetrain. The server checks up to ten minutes of normalized controls in the pinned solver and rebuilds the trajectory, score and time. During verification the controls wait in a queue. After processing, only qualifying trajectories, driver aliases, results and short-lived receipts are retained. There is no account or player identity check. Imported replays, sandbox and practice drives do not set leaderboard records. Custom seeds stay local. Server verification checks the result of the controls and cannot distinguish automation from a human.

## Phone controls

[Open the mobile playtest](https://nullpriority.com/VRAKE/?mobile=1). Turn the phone sideways for the widest view. Start a drive, tap **Enable tilt**, allow motion access if asked, then hold the phone in your normal grip and tap **Center & Drive**. The clock waits while you set up. Pause → Steering lets you change sensitivity, recenter or switch to touch. Motion samples stay in the tab. The recording contains the same normalized driving actions as a keyboard or controller.

| Button | Gesture |
| --- | --- |
| Gas | Hold to accelerate. Slide your thumb down to brake. Keep holding down at rest to reverse in Fare or Yard. |
| Handbrake | Hold to start a slide, then release to drive out. Hold when tipped and slow to rock the car upright. |
| Boost | Tap when the ring is full and your wheels are on the road. |

Tilt left or right on the ground. Center the phone at takeoff, then tilt to roll and tip the top toward or away from you for pitch. Slide sideways on Gas for air yaw. Tap the minimap to cycle zoom. If motion is unavailable, choose **Touch** and drag anywhere on the left to steer or control the car in the air. You can also drag directly from Handbrake while drifting. Touch mode and sensitivity are saved locally.

Controls appear automatically on touch-first devices. The URL flag `?mobile=1` forces the phone layout, and `?mobile=0` forces desktop. Motion access needs a secure browser context and some browsers require a deliberate tap to request permission. See [MDN's DeviceOrientationEvent guide](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static). The phone renderer caps resolution and shadow buffers. Browser emulation verifies the input path and layout. Physical-device performance and sensor feel still need field checks.

**Classic routes** · [Drive Classic](https://nullpriority.com/VRAKE/?mode=fare&layout=classic) · [Watch a complete three-fare shift](https://nullpriority.com/VRAKE/?watch=fare)

| Route replay | First destination | Driving line | Fare factor |
| --- | --- | --- | ---: |
| [Red](https://nullpriority.com/VRAKE/?watch=red) | Exchange Hall | The shortest line. Thread between oncoming traffic, crates and overtakes. | 1.5× |
| [Blue](https://nullpriority.com/VRAKE/?watch=blue) | Sunset Baths | Sweep into two jumps. Try the sideways takeoff and barrel roll or stay level. | 1× |
| [Yellow](https://nullpriority.com/VRAKE/?watch=yellow) | Breakwater Fort | Catch the banking after a jump, drift through the bends or save Boost for the grass. | 1.75× |

[Compare 12 directional hits](https://nullpriority.com/VRAKE/?workshop&hits) · [Watch the ramp crash at ⅓ speed](https://nullpriority.com/VRAKE/?watch=crash&slow=1) · [Drive the ramp](https://nullpriority.com/VRAKE/?mode=yard&ramp=1) · [RWD 180](https://nullpriority.com/VRAKE/?watch=turn) · [AWD 180](https://nullpriority.com/VRAKE/?watch=awd)

Use Streets & car to choose rear-wheel drive or all-wheel drive and set a traffic seed. The default is AWD and seed 42. A seed repeats the traffic plan. Cars can change their line in response to the player, so repeating a run also requires the same inputs. For a handbrake turn, reach about 34 mph, release the throttle, hold full steering with the handbrake for roughly 0.8 seconds, release the brake, countersteer briefly and drive out.

Pause to inspect 19 body sections. The strongest contacts can cave in the shell, damage suspension mounts or tear off a wheel. Every third drop-off repairs up to two sections to full health, prioritizing failed mounts and then the worst damage. When tipped at low speed, hold T or D-pad down to rock the car upright. Damage stays with you. Total axle loss or extreme structural damage ends the run.

**Jump and land.** Release steering on takeoff, then roll with a fresh input. Tap a bumper to turn the nose a few degrees or hold to spin. For the sideways line, flick the handbrake on the approach, release it before the lip and yaw the car back into its direction of travel. Match pitch and bank, then touch down on at least three tires. A clean alignment gives a burst of speed, a brief camera pullback and half a Boost charge. A rough landing costs momentum. The first clean landing with each passenger also adds up to 1.25 seconds. The camera swings back behind you when you release the right stick.

Choose **Watch descent** on the title screen to play the recorded driver through the live simulation. Direct links open the [downhill race](https://nullpriority.com/VRAKE/?watch=descent) or [wheel loss from the side](https://nullpriority.com/VRAKE/?watch=wheel&camera=side). A browser may require a click to activate sound. The scripts supply inputs only. Esc pauses, R starts a new manual drive, and replays never replace the personal best.

**Daily Descent** follows the 1,477 m Needle Point rallycross stage through ten bends and a 102 m drop. The mph speedometer, pace notes, tire indicators and drift meter show how the car is responding. Watch for a merging pickup, a shuttle, an uphill hatchback and pinch points marked by drums, concrete or tire stacks. The left line at Launch Deck is a jump. The right line stays on the road. A finish saves your personal ghost for the next attempt. A wreck ends the run.

**Slide through a corner.** Brake before turning. Briefly pull the handbrake on entry or use a weight-transfer flick, then release, countersteer and feed in throttle. At Needle Point, slow down for the tight 174° right, briefly steer left to load the right tires, then turn hard right. Catch the rear as it slides. A clean recovery with sufficient angle, distance and support can earn 0.45 seconds of additional forward thrust. Watch the charge meter. Dirt and gravel give way sooner than asphalt, and one tire on the berm can change the line. Drifting in Fare builds tips under its own rules.

**Fare Frenzy** keeps generating downhill districts while you stay on time. You begin in the first orange pickup box. Let Nori get into the back seat before accelerating. The map previews three streets. Commit by steering into one at the split. In Classic, a connector can still change your destination after the opening split. Look for a cross street on the map. Your fare reflects distance traveled on each road. Classic has a drop-off per route. Plateau converges on a common stop and links onward via a new downhill connector.

Start with **90 seconds**. Every delivery adds **40 seconds**. The clock runs between riders and pauses for door animations. Ease off the throttle below 14 mph inside the zone. A centered stop earns extra points. A missed jump can put you on the lower road or bounce you off a building. You can continue with damage until the clock runs out or the car is wrecked. Your bank stays intact.

The passenger’s speed tip starts with 45 seconds in Harbor Heights, 50 on dirt and 55 on snow. Plateau adds tip time for longer roads and tight switchbacks once the player commits. This leaves shift time unchanged. A clean landing can restore up to 1.25 seconds of tip time. You can still deliver after the speed tip reaches zero. Try the [market run](https://nullpriority.com/VRAKE/?watch=chaos) to see light street furniture scatter. Each fixture can pay once. Property tips cap at a quarter of the base fare.

**Score** · The route multiplies the base fare. The speed bonus adds twice the adjusted fare times the fraction of time remaining. Tips reward drift angle and distance, a well-timed handbrake release, exit speed and clean passes within 1.35 m of moving cars. Stable landings cash out airtime, sideways launches, rolls, spins and flips. You bank the total at the drop. Daily Descent adds 15 points per second left at the finish to the skill score. Best times still determine the personal ghost.

**Boost** is the single ability on both main courses. Press once on the ground. A controlled drift exit or clean landing adds half a charge. Driving at speed recharges it gradually and delivery refills it. On Yellow, press just as your tires reach the grass. Without thrust soft turf slows you down enough to make the longer paved line faster.

Try [Lowerworks practice](https://nullpriority.com/VRAKE/?mode=fare&practice=1) for a separate 90-second shift. The [street kit](https://nullpriority.com/VRAKE/?kit) lets you rotate, separate, select and rejoin a small demonstration district. Endless pickups are spaced 936 m down-valley with 120 m of elevation loss per district. Every eight districts the solver shifts its origin to keep wheel contact precise.

## Drive

| Action | Keyboard | Xbox | PlayStation |
| --- | --- | --- | --- |
| Steer on road, roll in air | A / D or arrows | Left stick X | Left stick X |
| Orbit camera | Left mouse drag | Right stick | Right stick |
| Throttle / brake | W / S | RT / LT | R2 / L2 |
| Handbrake | X or Space | X | Square |
| Air pitch | Release then press W / S | Left stick | Left stick |
| Air yaw | Q / E | LB / RB | L1 / R1 |
| Map zoom | + / − | Tap D-pad up / down | Tap D-pad up / down |
| Boost | 1 | A | Cross |
| Clamp and Trim in Yard or Lowerworks only | 2 and 3 | B and Y | Circle and Triangle |
| Lowerworks practice recovery | Hold T | Hold D-pad down | Hold D-pad down |
| Pause, controls, restart | Escape, R | Menu | Options |
| Options | F2 or menu | Menu → Options | Options → Options |
| Lock or reset camera | C | RS click | R3 |

Press and release a controller button with your game tab focused. The first press selects the device. In **Controls**, confirm the slot and check live input, calibrate neutral and deadzones, or map a nonstandard device. Xbox and PlayStation mappings have synthetic tests. Physical hardware and Bluetooth behavior still need manual checks. Release the triggers and sticks before returning to driving. From neutral a fresh trigger squeeze can take over from the keyboard. In the yard and taxi, hold brake near rest to engage reverse. Recovery requires qualifying as stuck, forfeits the active fare, and costs eight seconds. It keeps the damage and leaves detached wheels in the world.

Use G to cycle personal ghost visibility. P exports the last result or a paused input recording. L loads a local .vrake file from the menu. Dropping it on the game also works. Replay drives a new simulation with the recorded actions. Imported records do not set your personal best. Sandbox has no shift deadline. Input export is limited to ten minutes.

The graphics workbench opens on Tidebreak Daylight. It pauses practice. Use the six tabs, save up to ten local presets, or transfer settings as JSON. Reset a group, revert the last change, or restore the built-in default. Graphics settings never enter the simulation.

## Run locally

Use Node 24 and npm. The application is mounted at the case-sensitive path /VRAKE/.

```sh
npm ci
npm run dev
```

Open [the game](http://127.0.0.1:5173/VRAKE/), [the yard](http://127.0.0.1:5173/VRAKE/?mode=yard), [the modeling studio](http://127.0.0.1:5173/VRAKE/?workshop&view=port), or [the solved impact timeline](http://127.0.0.1:5173/VRAKE/?workshop&impact&view=impact). The studio crush slider is a visual test. The impact timeline runs the Worker into an offset pole and retains every tick. Toggle carrier bounds and wheel contacts or scrub to compare points in the run. The ground datum is the projected axle midpoint, with +X right, +Y up and −Z forward.

For the yard roll, drive straight at full throttle. Keep steering centered through takeoff, then hold D and tap TRIM. Release D after roughly 1.54 seconds and brake after landing. Steering held over takeoff needs to return to neutral before it can roll. Try [the offset crash lane](http://127.0.0.1:5173/VRAKE/?mode=yard&lane=12) for damage or [the head-on lane](http://127.0.0.1:5173/VRAKE/?mode=yard&lane=24) for a wreck. R rebuilds the entire attempt. The yard side view is available with &camera=side.

## Verify and build

```sh
npm test
npm run verify
npm run build
npm run preview
```

Verification drives both courses with feedback-controlled actions, encodes the inputs, creates new WASM worlds, then compares complete physics snapshots and mode state from tick zero. It writes practice inputs and telemetry under docs/work/evidence/integration. Serve dist over HTTPS, or use localhost for testing. The Rapier compatibility distribution embeds WASM in the dedicated browser Worker. Jolt is used only for the independent comparison fixture. Three.js WebGPURenderer, TSL materials, GPU effects, Web Audio, keyboard, Gamepad and UI run on the main thread.

The Strake uses a 1,250 kg physical assembly with four translating, permanently shortening suspension carriers. Severe local crush releases an 18 kg wheel from its 100 kg carrier, leaves 82 kg on the car, removes the tire's support and sends a freely colliding body into the same world. Explore the [wheel-loss timeline](https://nullpriority.com/VRAKE/?workshop&impact&view=impact&loss). The model handles bounded corner deformation and wheel loss. It does not simulate arbitrary body tearing. Both modes use 120 fixed ticks per second and two physics substeps. Ghost sharing compares unranked drives.

## Reproduce the film

With Chrome, Node 24, FFmpeg on PATH and a local production preview running, open a second terminal. The film recorder taps only the game tab and its own Web Audio graph. Set CPU_ENCODE=1 if NVENC is unavailable. The default video is 1920 × 1080, timestamped into a 60 fps stream with repeated frames when the browser supplies fewer samples.

```sh
npm run verify
node --import tsx tools/dispatch.ts
node --import tsx tools/wheel.ts docs/work/evidence/integration
node --import tsx tools/crash.ts
node --import tsx tools/forks.ts scratch/forks
node tools/package-replays.mjs
node --import tsx tests/endless/field-pilot.ts
node --import tsx tools/ghosts.ts
node tools/film.mjs docs/work/evidence/integration/descent.vrake scratch/race
```

The driver in tests/world/drive.ts steers from observed heading, lane position and upcoming bends. Twelve cars move in opposing convoys on Descent. Fare traffic follows seeded destinations with limited lane changes. Lowerworks retains three actors on its circuit. Five traffic families share geometry across color variants.

`node --import tsx tools/turns.ts` regenerates the handbrake demonstrations. The recording tools leave simulation authority in the game. The replay viewer accepts `?slow=1` for the ramp impact. The [impact lab](https://nullpriority.com/VRAKE/?workshop&hits) solves a fresh 1,450 kg test carriage strike for each selection and centers only the damaged vehicle in the studio. Drag the camera or use Before, After, Play and the timeline to compare results.

The browser mixes seventeen ElevenLabs sound effects against speed, engine load, turbo pressure, slip, road surface and impacts. Four riders have 25 recorded responses each. Use the Audio button to mute, or choose Controls → Riders for text only. Code is [MIT licensed](LICENSE). See [art and sound attribution](ART.md), [Barlow OFL](public/Barlow-OFL.txt) and [third-party notices](public/THIRD-PARTY.txt).

## Coastal links and cast

Try [Ocean Drive](https://nullpriority.com/VRAKE/?watch=ocean), [Gullwing Gap](https://nullpriority.com/VRAKE/?watch=gap) or [the three-stop repair run](https://nullpriority.com/VRAKE/?watch=repair). The approach and exit share the same lane openings, beveled sidewalks and tapered dividers. Try [Kit with Poppy](https://nullpriority.com/VRAKE/?mode=fare&seed=48&driver=0) to hear another pairing. Each seed sets the first passenger in a twelve-person rotation.
