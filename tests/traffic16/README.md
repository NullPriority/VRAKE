# Plateau driving comparisons

Run `node --import tsx tools/plateau-comparison.ts` to regenerate the five input tapes and their reports in `scratch/r16tapes/comparison`. Each trial starts with the same controller profile, AWD, city seed 42, stock setup and passenger. Both branches reach Fern Terrace. Time starts after the four-second boarding sequence and ends on the tick the fare is banked. The pilot supplies normalized inputs at 120 Hz. Each recording is solved again without the pilot and checked for exact agreement on control tape, trace, ledger and result.

| Drive | Delivery tick | Driving time | Points | Speed tip | Peak mph | Near misses |
|---|---:|---:|---:|---:|---:|---:|
| Yellow, early braking | 8,294 | 65.117 s | 2,167 | 235 | 72.44 | 1 |
| Yellow, later braking | 7,057 | 54.808 s | 2,538 | 730 | 72.69 | 0 |
| Blue, outside contour | 5,422 | 41.183 s | 2,278 | 247 | 72.82 | 0 |
| Blue, committed launch | 4,667 | 34.892 s | 3,091 | 554 | 74.33 | 0 |
| Blue, cautious launch | 5,795 | 44.292 s | 2,059 | 95 | 72.84 | 0 |

On Yellow, only the planner's cornering and braking targets changed. Both used the same route, 33 m/s speed target ceiling and lookahead. The quicker driver saved 1,237 ticks, or 10.308 seconds. This measures the full course and includes the effect of encountering traffic at different times.

On Blue the standard pace settings stayed fixed. Taking Gullwing Gap at 71.4 mph saved 6.292 seconds relative to the outside contour. Reducing the target speed to 11 m/s from 216 m through 378 m down the valley gave a 24.1 mph launch, missed the gap bonus and lost 3.108 seconds relative to that contour. The two inside traces each covered about 782 m horizontally, giving a 9.400-second swing on the same road. Part of that difference comes directly from slowing for the approach.

All five runs had zero damage and zero incidents, finished with a precision stop and used no boost, rescue, reset or pose override. These are automated driving trials on one seed. They cannot establish the expected time for a human player.
